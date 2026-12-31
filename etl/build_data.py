"""Turn KPDN PriceCatcher open data into the small JSON files the site reads.

    python etl/build_data.py                    # download, then write site/data
    python etl/build_data.py --source some/dir  # use parquet files already on disk
"""
import argparse, datetime as dt, json, re, sys, tempfile, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from statistics import median

import duckdb

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://storage.data.gov.my/pricecatcher"
# A store counts only if its premise type looks like a shop, not a wet market or eatery.
SKIP_TYPES = re.compile(r"BASAH|BORONG|RESTORAN|MAKAN|TANI|MEDAN|KATERER", re.I)
# Hand-typed prices contain slips (RM1.59 for RM15.90). Outside this range of the
# item's national median, a price is treated as a slip and left out.
LOW, HIGH = 0.4, 2.5
# Price history: this many stretches of `days` days, newest last. 27 x 14 days is a year.
STRETCHES = 27
# Areas people shop across, made from several states. None means the whole state.
# Listed in display order; the first area is the default for new visitors.
AREAS = {
    "Klang Valley": {"W.P. Kuala Lumpur": None, "W.P. Putrajaya": None,
                     "Selangor": {"Petaling", "Petaling Jaya", "Klang", "Gombak", "Hulu Langat", "Sepang"}},
    "Greater Penang": {"Pulau Pinang": None, "Kedah": {"Kulim", "Kuala Muda"}},
}


def months(today, back):
    """Every month from `back` days ago to today, oldest first."""
    day, out = today - dt.timedelta(days=back), []
    while (day.year, day.month) <= (today.year, today.month):
        out.append(f"{day:%Y-%m}")
        day = (day.replace(day=1) + dt.timedelta(days=32)).replace(day=1)
    return out


def fetch(source, today, back, workdir, cache_dir=None):
    """Return (item file, premise file, [price files]). A missing month is normal, but not the last two."""
    remote = bool(re.match(r"https?://", source))
    base = source.rstrip("/")
    if remote:
        Path(workdir).mkdir(parents=True, exist_ok=True)
    cache = Path(cache_dir) if remote and cache_dir else None
    if cache:
        cache.mkdir(parents=True, exist_ok=True)
    all_months = months(today, back)
    recent = set(all_months[-2:])

    def get(name, optional=False, cacheable=False):
        if not remote:
            path = Path(source) / name
            if path.exists():
                return path
            if optional:
                return None
            raise SystemExit(f"Missing {path}")
        if cache and cacheable:
            cached = cache / name
            if cached.exists() and cached.stat().st_size > 0:
                return cached
        path = Path(workdir) / name
        for attempt in range(3):
            try:
                with urllib.request.urlopen(f"{base}/{name}", timeout=120) as r:
                    data = r.read()
                if cache and cacheable:
                    tmp = cache / f".{name}.tmp"
                    tmp.write_bytes(data)
                    tmp.replace(cache / name)
                    return cache / name
                path.write_bytes(data)
                return path
            except urllib.error.HTTPError as e:
                if optional and e.code in (403, 404):
                    return None
                if attempt == 2 or e.code not in (408, 429, 500, 502, 503, 504):
                    raise
            except urllib.error.URLError:
                if attempt == 2:
                    raise
            time.sleep(0.5 * (2 ** attempt))
    with ThreadPoolExecutor(4) as pool:
        prices = list(pool.map(lambda m: get(f"pricecatcher_{m}.parquet", True, cacheable=m not in recent), all_months))
    if cache:
        keep = {f"pricecatcher_{m}.parquet" for m in all_months if m not in recent}
        for old in cache.glob("pricecatcher_*.parquet"):
            if old.name not in keep:
                old.unlink(missing_ok=True)
    if not any(prices[-2:]):
        raise SystemExit("No price file for this month or last month")
    return get("lookup_item.parquet"), get("lookup_premise.parquet"), [p for p in prices if p]


def areas_of(state, district):
    return [state] + [name for name, parts in AREAS.items()
                      if state in parts and (parts[state] is None or district in parts[state])]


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


def price_history(db, stores, used):
    """{area: {item: [[lowest price], [middle price]]}} in sen, one number per stretch, oldest first.

    Each stretch follows the same rules as today's prices (newest price per store, far-off prices
    left out), so today's lowest price can be compared fairly with earlier ones.
    """
    db.execute("CREATE TABLE place (p BIGINT, area VARCHAR)")
    db.executemany("INSERT INTO place VALUES (?, ?)",
                   [(p, a) for p, (_, _, _, state, district) in stores.items() for a in areas_of(state, district)])
    rows = db.execute("""
        WITH mid AS (SELECT i, ago, median(price) m FROM past GROUP BY i, ago),
             now AS (SELECT p, i, ago, arg_max(price, (date, -price)) price FROM past JOIN mid USING (i, ago)
                     WHERE price BETWEEN m * ? AND m * ? GROUP BY p, i, ago)
        SELECT area, i, ago, min(price), median(price), count(*) FROM now JOIN place USING (p) GROUP BY area, i, ago
    """, [LOW, HIGH]).fetchall()
    found = {}
    for area, i, ago, low, mid, n in rows:
        if i in used:
            found.setdefault(area, {}).setdefault(i, {})[ago] = (round(low * 100), round(mid * 100), n)
    out = {}
    for area, items in found.items():
        for i, by in items.items():
            if 0 not in by:
                continue
            # With far fewer stores checked, the lowest price is higher by chance, so skip that stretch.
            enough = median(n for _, _, n in by.values()) / 2
            kept = [by.get(k) if k == 0 or (by[0][2] >= enough and k in by and by[k][2] >= enough) else None
                    for k in range(STRETCHES - 1, -1, -1)]
            out.setdefault(area, {})[str(i)] = [[x and x[0] for x in kept], [x and x[1] for x in kept]]
    return out


def build(source, out, today, days=14, cache_dir=None):
    if days < 1:
        raise SystemExit("--days must be at least 1")
    chains = json.loads((ROOT / "etl/chains.json").read_text())
    with tempfile.TemporaryDirectory() as tmp:
        item_f, premise_f, price_fs = fetch(source, today, days * STRETCHES + 31, tmp, cache_dir=cache_dir)
        db = duckdb.connect()
        db.execute("CREATE TABLE raw AS SELECT CAST(date AS DATE) date, CAST(premise_code AS BIGINT) p, "
                   "CAST(item_code AS BIGINT) i, CAST(price AS DOUBLE) price "
                   "FROM read_parquet(?) WHERE round(price * 100) > 0", [[str(f) for f in price_fs]])
        items = db.execute("SELECT CAST(item_code AS BIGINT), trim(item), trim(unit), trim(item_group), "
                           "trim(item_category) FROM read_parquet(?) WHERE item_code > 0", [str(item_f)]).fetchall()
        premises = db.execute("SELECT CAST(premise_code AS BIGINT), trim(premise), trim(address), trim(premise_type), "
                              "trim(state), trim(district) FROM read_parquet(?) WHERE premise_code > 0",
                              [str(premise_f)]).fetchall()

    latest = db.execute("SELECT max(date) FROM raw WHERE date <= ?", [today]).fetchone()[0]
    if latest is None:
        raise SystemExit("The price files hold no usable rows")
    start = latest - dt.timedelta(days=days - 1)
    db.execute("CREATE TABLE past AS SELECT *, (? - date) // ? AS ago FROM raw WHERE date <= ? AND date > ?",
               [latest, days, latest, latest - dt.timedelta(days=days * STRETCHES)])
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
        SELECT p, i, arg_max(price, (date, -price)), max(date) FROM ok GROUP BY p, i ORDER BY i, p
    """, [LOW, HIGH]).fetchall()
    dropped = db.execute("SELECT count(*) FROM raw JOIN (SELECT i, median(price) m FROM raw GROUP BY i) USING (i) "
                         "WHERE price NOT BETWEEN m * ? AND m * ?", [LOW, HIGH]).fetchone()[0]

    states, used, chain_stores, counted = {}, set(), {}, set()
    for p, i, price, date in rows:
        if p not in stores or i not in known:
            continue
        chain, name, address, state, district = stores[p]
        for area in areas_of(state, district):
            s = states.setdefault(area, {"stores": [], "prices": {}, "_at": {}})
            if p not in s["_at"]:
                s["_at"][p] = len(s["stores"])
                s["stores"].append([p, chain, name, address, district])
            s["prices"].setdefault(str(i), []).append([s["_at"][p], round(price * 100), (latest - date).days])
        if p not in counted:
            counted.add(p)
            chain_stores[chain] = chain_stores.get(chain, 0) + 1
        used.add(i)
    if not states:
        raise SystemExit("No supermarket prices matched; check etl/chains.json")

    history = price_history(db, stores, used)

    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()

    def write(name, value):
        (out / name).write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")))

    area_order = {name: idx for idx, name in enumerate(AREAS)}
    index = []
    for state in sorted(states, key=lambda n: (0, area_order[n]) if n in area_order else (1, n)):
        s = states[state]
        s.pop("_at")
        write(f"state-{slug(state)}.json", s)
        write(f"history-{slug(state)}.json", history.get(state, {}))
        index.append({"name": state, "slug": slug(state), "area": state in AREAS, "stores": len(s["stores"]),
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
    a.add_argument("--cache-dir", default=None, help="cache historical monthly parquet files in this folder")
    a.add_argument("--days", type=int, default=14, help="how old a price may be")
    a.add_argument("--today", type=dt.date.fromisoformat,
                   default=dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).date())
    a.add_argument("--show-unmatched", action="store_true", help="list shops that belong to no known chain")
    o = a.parse_args()
    r = build(o.source, o.out, o.today, o.days, cache_dir=o.cache_dir)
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
