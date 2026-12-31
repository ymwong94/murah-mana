import datetime as dt, json, sys
from pathlib import Path
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "etl"), str(ROOT / "tests")]
import build_data, fixture


@pytest.fixture
def built(tmp_path):
    fixture.write(tmp_path / "src")
    report = build_data.build(str(tmp_path / "src"), tmp_path / "out", dt.date(2026, 12, 4))
    return report, lambda n: json.loads((tmp_path / "out" / n).read_text())


def prices(load, item):
    s = load("state-selangor.json")
    return {s["stores"][i][0]: (sen, ago) for i, sen, ago in s["prices"][str(item)]}


def test_latest_price_wins_and_age_is_kept(built):
    p = prices(built[1], 1)
    assert p[10] == (890, 0)
    assert p[12] == (850, 1)


def test_typing_slip_falls_back_to_last_good_price(built):
    assert prices(built[1], 1)[13] == (800, 1)
    assert built[0]["slips_dropped"] == 1


def test_wet_markets_and_unknown_shops_are_left_out(built):
    assert set(prices(built[1], 1)) == {10, 11, 12, 13}
    assert ("KEDAI ALI", "Pasar Mini") in built[0]["unmatched"]


def test_previous_month_fills_in_but_stale_prices_do_not(built):
    p = prices(built[1], 2)
    assert p[12] == (3900, 5)
    assert 11 not in p


def test_chains_and_states(built):
    meta = built[1]("meta.json")
    assert meta["updated"] == "2026-12-03"
    assert [s["name"] for s in meta["states"]] == ["Klang Valley", "Johor", "Selangor"]
    assert sum(c["stores"] for c in meta["chains"]) == 5
    assert {c["id"] for c in meta["chains"]} == {"aeon", "aeon-big", "billion", "econsave"}
    assert "Jaya Grocer" in built[0]["absent"]


@pytest.mark.parametrize("name,want", [
    ("AEON BIG SUBANG JAYA", "aeon-big"), ("AEON TAMAN MALURI", "aeon"), ("LOTUS’S KAJANG", "lotuss"),
    ("PASARAYA ECONSAVE BALAKONG", "econsave"), ("JAYA GROCER EMPIRE", "jaya-grocer"), ("KEDAI JAYA", None),
    ("COLD STORAGE ( KLCC )", "cold-storage"), ("NUR COLD STORAGE", None), ("99SPEEDMART JLN PERNIAGAAN", "speedmart"),
    ("TUNAS MANJA RAUB", "tmg"), ("HEROMARKET PUCHONG", "hero"), ("HERO MARKET SHAH ALAM", "hero"),
    ("EMART TABUAN JAYA", "emart"), ("PASARAYA PKT PASIR TUMBOH", "pkt"), ("BS FRESHMART RAUB", "bs-freshmart"),
    ("BS SUPERMART SDN BHD", "bs-supermart"), ("PASARAYA C-MART ALOR SETAR", "c-mart"), ("MERCATO TRX", "mercato"),
    ("H&L SIBURAN", "hl"), ("ST.ROSYAM MART JAKEL SQUARE", "st-rosyam"), ("SABASUN WAKAF TEMBESU", "sabasun"),
    ("FAMILY STORE RASAH JAYA", "family-store"), ("PASARAYA E FAMILY STORE ENTERPRISE", None),
    ("GMART TUARAN", "g-mart"), ("WORLDCOME GMART SDN BHD", None), ("SUPER BILLION MART", None)])
def test_chain_names(name, want):
    chains = json.loads((ROOT / "etl/chains.json").read_text())
    assert build_data.match_chain(name, "Hypermarket", chains) == want


def test_damaged_signs_are_repaired():
    assert build_data.clean("UDANG  (b\t% 61 EKOR)") == "UDANG (\u2265 61 EKOR)"
    assert build_data.clean("IKAN (b\t$ 4 EKOR)") == "IKAN (\u2264 4 EKOR)"


def test_shopping_areas_join_cross_border_districts():
    assert build_data.areas_of("W.P. Kuala Lumpur", "Cheras") == ["W.P. Kuala Lumpur", "Klang Valley"]
    assert build_data.areas_of("Selangor", "Petaling") == ["Selangor", "Klang Valley"]
    assert build_data.areas_of("Selangor", "Sabak Bernam") == ["Selangor"]
    assert build_data.areas_of("Pulau Pinang", "Timur Laut") == ["Pulau Pinang", "Greater Penang"]
    assert build_data.areas_of("Kedah", "Kulim") == ["Kedah", "Greater Penang"]
    assert build_data.areas_of("Kedah", "Kota Setar") == ["Kedah"]
    assert build_data.areas_of("Johor", "Muar") == ["Johor"]


def test_history_ends_at_todays_lowest_price(built):
    now = built[1]("state-selangor.json")["prices"]
    past = built[1]("history-selangor.json")
    assert set(past) == set(now)
    for item, (low, mid) in past.items():
        assert len(low) == len(mid) == build_data.STRETCHES
        assert low[-1] == min(sen for _, sen, _ in now[item])
    assert past["2"][0][-3] == 2000 and past["2"][0][-2] is None


def test_same_day_duplicate_picks_lowest_and_sparse_today_drops_past(tmp_path):
    import duckdb
    src = tmp_path / "http_local_dir"
    fixture.write(src)
    db = duckdb.connect()
    # Same-day duplicate on store 10 item 3 (11.50 vs 13.00), plus 4 stores in earlier stretches of item 3
    # and only 1 store in today's stretch if we inspect a single-store item 4.
    extra = [("2026-12-03", 10, 3, 13.0), ("2026-12-03", 10, 3, 11.5)]
    db.execute(f"CREATE TABLE x AS SELECT * FROM read_parquet('{src}/pricecatcher_2026-12.parquet')")
    db.executemany("INSERT INTO x VALUES (?,?,?,?)", extra)
    # Only 1 store (10) checked item 4 today instead of 4 stores checked in two earlier stretches.
    db.execute("DELETE FROM x WHERE item_code = 4 AND premise_code = 12")
    db.execute(f"COPY x TO '{src}/pricecatcher_2026-12.parquet'")
    nov = [(d, p, 4, 4.0) for d in ("2026-11-01", "2026-11-15") for p in (10, 11, 12, 13)]
    db.execute(f"CREATE TABLE y AS SELECT * FROM read_parquet('{src}/pricecatcher_2026-11.parquet')")
    db.executemany("INSERT INTO y VALUES (?,?,?,?)", nov)
    db.execute(f"COPY y TO '{src}/pricecatcher_2026-11.parquet'")

    build_data.build(str(src), tmp_path / "out", dt.date(2026, 12, 4))
    sel = json.loads((tmp_path / "out/state-selangor.json").read_text())
    hist = json.loads((tmp_path / "out/history-selangor.json").read_text())
    p3 = {sel["stores"][i][0]: sen for i, sen, _ in sel["prices"]["3"]}
    assert p3[10] == 1150 and hist["3"][0][-1] == 1150
    assert hist["4"][0][:-1] == [None] * (build_data.STRETCHES - 1) and hist["4"][0][-1] == 450


def test_fetch_caches_only_older_months_and_prunes_stale(tmp_path, monkeypatch):
    import io
    calls = []
    files = {"pricecatcher_2026-10.parquet": b"oct", "pricecatcher_2026-11.parquet": b"nov",
             "pricecatcher_2026-12.parquet": b"dec", "lookup_item.parquet": b"i", "lookup_premise.parquet": b"p"}

    def fake_urlopen(url, timeout=120):
        name = url.rsplit("/", 1)[-1]
        calls.append(name)
        return io.BytesIO(files[name])

    monkeypatch.setattr(build_data.urllib.request, "urlopen", fake_urlopen)
    cache = tmp_path / "cache"
    cache.mkdir()
    (cache / "pricecatcher_2020-01.parquet").write_bytes(b"stale")
    build_data.fetch("https://example.invalid/pricecatcher", dt.date(2026, 12, 4), 60, tmp_path / "w1", cache_dir=cache)
    assert sorted(p.name for p in cache.iterdir()) == ["pricecatcher_2026-10.parquet"]
    calls.clear()
    build_data.fetch("https://example.invalid/pricecatcher", dt.date(2026, 12, 4), 60, tmp_path / "w2", cache_dir=cache)
    assert "pricecatcher_2026-10.parquet" not in calls
    assert {"pricecatcher_2026-11.parquet", "pricecatcher_2026-12.parquet", "lookup_item.parquet", "lookup_premise.parquet"} == set(calls)


def test_invalid_days_rejected(tmp_path):
    with pytest.raises(SystemExit):
        build_data.build(str(tmp_path), tmp_path / "out", dt.date(2026, 12, 4), days=0)


def test_months_cross_the_year():
    assert build_data.months(dt.date(2026, 1, 31), 70) == ["2025-11", "2025-12", "2026-01"]
