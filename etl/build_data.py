"""Turn KPDN PriceCatcher open data into the small JSON files the site reads.

    python etl/build_data.py                    # download, then write site/data
    python etl/build_data.py --source some/dir  # use parquet files already on disk
"""
import argparse, datetime as dt, json, re, sys, tempfile, urllib.error, urllib.request
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://storage.data.gov.my/pricecatcher"
# A store counts only if its premise type looks like a shop, not a wet market or eatery.
SKIP_TYPES = re.compile(r"BASAH|BORONG|RESTORAN|MAKAN|TANI|MEDAN|KATERER", re.I)
# Hand-typed prices contain slips (RM1.59 for RM15.90). Outside this range of the
# item's national median, a price is treated as a slip and left out.
LOW, HIGH = 0.4, 2.5


def months(today):
    last = today.replace(day=1) - dt.timedelta(days=1)
    return [f"{last:%Y-%m}", f"{today:%Y-%m}"]


def fetch(source, today, workdir):
    """Return (item file, premise file, [price files]). One missing month is normal."""
    def get(name, optional=False):
        if not source.startswith("http"):
            path = Path(source) / name
            if path.exists():
                return path
            if optional:
                return None
            raise SystemExit(f"Missing {path}")
        path = Path(workdir) / name
        try:
            with urllib.request.urlopen(f"{source}/{name}", timeout=120) as r:
                path.write_bytes(r.read())
            return path
        except urllib.error.HTTPError as e:
            if optional and e.code in (403, 404):
                return None
            raise
    prices = [p for m in months(today) if (p := get(f"pricecatcher_{m}.parquet", True))]
    if not prices:
        raise SystemExit("No price file for this month or last month")
    return get("lookup_item.parquet"), get("lookup_premise.parquet"), prices


def match_chain(name, premise_type, chains):
    if SKIP_TYPES.search(premise_type or ""):
        return None
    name = re.sub(r"\s+", " ", (name or "").upper().replace("’", "'"))
    return next((c["id"] for c in chains if re.search(c["match"], name)), None)


def clean(text):
    # The source stores some \u2265 and \u2264 signs with a bit lost, as 'b<tab>%' and 'b<tab>$'.
    text = (text or "").replace("b\t%", "\u2265").replace("b\t$", "\u2264")
    return re.sub(r"\s+", " ", text).strip()


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def build(source, out, today, days=14):
    chains = json.loads((ROOT / "etl/chains.json").read_text())
    with tempfile.TemporaryDirectory() as tmp:
        item_f, premise_f, price_fs = fetch(source, today, tmp)
        db = duckdb.connect()
        db.execute("CREATE TABLE raw AS SELECT CAST(date AS DATE) date, CAST(premise_code AS BIGINT) p, "
                   "CAST(item_code AS BIGINT) i, CAST(price AS DOUBLE) price "
                   "FROM read_parquet(?) WHERE price > 0", [[str(f) for f in price_fs]])
        items = db.execute("SELECT CAST(item_code AS BIGINT), trim(item), trim(unit), trim(item_group), "
                           "trim(item_category) FROM read_parquet(?) WHERE item_code > 0", [str(item_f)]).fetchall()
        premises = db.execute("SELECT CAST(premise_code AS BIGINT), trim(premise), trim(address), trim(premise_type), "
                              "trim(state), trim(district) FROM read_parquet(?) WHERE premise_code > 0",
                              [str(premise_f)]).fetchall()

    latest = db.execute("SELECT max(date) FROM raw WHERE date <= ?", [today]).fetchone()[0]
    if latest is None:
        raise SystemExit("The price files hold no usable rows")
    start = latest - dt.timedelta(days=days - 1)
    db.execute("DELETE FROM raw WHERE date < ? OR date > ?", [start, latest])

    stores = {}
    for code, name, address, kind, state, district in premises:
        chain = match_chain(name, kind, chains)
        if chain and state:
            stores[code] = (chain, name, address or "", state, district or "")
    known = {row[0] for row in items}
    rows = db.execute("""
        WITH mid AS (SELECT i, median(price) m FROM raw GROUP BY i),
             ok AS (SELECT raw.* FROM raw JOIN mid USING (i) WHERE price BETWEEN m * ? AND m * ?)
        SELECT p, i, arg_max(price, date), max(date) FROM ok GROUP BY p, i ORDER BY i, p
    """, [LOW, HIGH]).fetchall()
    dropped = db.execute("SELECT count(*) FROM raw JOIN (SELECT i, median(price) m FROM raw GROUP BY i) USING (i) "
                         "WHERE price NOT BETWEEN m * ? AND m * ?", [LOW, HIGH]).fetchone()[0]

    states, used, chain_stores = {}, set(), {}
    for p, i, price, date in rows:
        if p not in stores or i not in known:
            continue
        chain, name, address, state, district = stores[p]
        s = states.setdefault(state, {"stores": [], "prices": {}, "_at": {}})
        if p not in s["_at"]:
            s["_at"][p] = len(s["stores"])
            s["stores"].append([p, chain, name, address, district])
            chain_stores[chain] = chain_stores.get(chain, 0) + 1
        s["prices"].setdefault(str(i), []).append([s["_at"][p], round(price * 100), (latest - date).days])
        used.add(i)
    if not states:
        raise SystemExit("No supermarket prices matched; check etl/chains.json")

    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()

    def write(name, value):
        (out / name).write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")))

    index = []
    for state in sorted(states):
        s = states[state]
        s.pop("_at")
        write(f"state-{slug(state)}.json", s)
        index.append({"name": state, "slug": slug(state), "stores": len(s["stores"]),
                      "districts": sorted({x[4] for x in s["stores"] if x[4]})})
    write("items.json", [[r[0], clean(r[1]), *r[2:]] for r in sorted(items, key=lambda r: r[1] or "") if r[0] in used])
    write("meta.json", {"updated": str(latest), "from": str(start), "days": days, "states": index,
                        "chains": [{"id": c["id"], "name": c["name"], "stores": chain_stores[c["id"]]}
                                   for c in chains if c["id"] in chain_stores]})

    active = {r[0] for r in rows}
    named = json.loads((ROOT / "site/names.json").read_text())
    return {"updated": str(latest), "items": len(used), "stores": sum(chain_stores.values()),
            "chains": chain_stores, "absent": [c["name"] for c in chains if c["id"] not in chain_stores],
            "slips_dropped": dropped,
            "untranslated": [(r[0], clean(r[1])) for r in items if r[0] in used and str(r[0]) not in named],
            "unmatched": sorted((n, k) for c, n, _, k, _, _ in premises if c in active and c not in stores
                                and re.search(r"HYPER|SUPERMARKET|PASAR ?RAYA|MINI", k or "", re.I))}


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--source", default=BASE)
    a.add_argument("--out", default=str(ROOT / "site/data"))
    a.add_argument("--days", type=int, default=14, help="how old a price may be")
    a.add_argument("--today", type=dt.date.fromisoformat,
                   default=dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).date())
    a.add_argument("--show-unmatched", action="store_true", help="list shops that belong to no known chain")
    o = a.parse_args()
    r = build(o.source, o.out, o.today, o.days)
    print(f"Prices to {r['updated']}: {r['items']} items, {r['stores']} stores, {r['slips_dropped']} far-off prices left out")
    for cid, n in sorted(r["chains"].items(), key=lambda x: -x[1]):
        print(f"  {cid:16} {n} stores")
    print("Not in the data:", ", ".join(r["absent"]) or "none")
    for code, name in r["untranslated"]:
        print(f"::warning::No English or Chinese name for {code} {name}. Add it to site/names.json")
    print(f"{len(r['unmatched'])} other shops belong to no listed chain")
    if o.show_unmatched:
        for name, kind in r["unmatched"]:
            print(f"  {name} [{kind}]")


if __name__ == "__main__":
    sys.exit(main())
