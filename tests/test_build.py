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
    ("TUNAS MANJA RAUB", "tmg"), ("SUPER BILLION MART", None)])
def test_chain_names(name, want):
    chains = json.loads((ROOT / "etl/chains.json").read_text())
    assert build_data.match_chain(name, "Hypermarket", chains) == want


def test_damaged_signs_are_repaired():
    assert build_data.clean("UDANG  (b\t% 61 EKOR)") == "UDANG (\u2265 61 EKOR)"
    assert build_data.clean("IKAN (b\t$ 4 EKOR)") == "IKAN (\u2264 4 EKOR)"


def test_klang_valley_joins_kl_putrajaya_and_nearby_selangor():
    assert build_data.areas_of("W.P. Kuala Lumpur", "Cheras") == ["W.P. Kuala Lumpur", "Klang Valley"]
    assert build_data.areas_of("Selangor", "Petaling") == ["Selangor", "Klang Valley"]
    assert build_data.areas_of("Selangor", "Sabak Bernam") == ["Selangor"]
    assert build_data.areas_of("Johor", "Muar") == ["Johor"]


def test_history_ends_at_todays_lowest_price(built):
    now = built[1]("state-selangor.json")["prices"]
    past = built[1]("history-selangor.json")
    assert set(past) == set(now)
    for item, (low, mid) in past.items():
        assert len(low) == len(mid) == build_data.STRETCHES
        assert low[-1] == min(sen for _, sen, _ in now[item])
    assert past["2"][0][-3] == 2000 and past["2"][0][-2] is None


def test_months_cross_the_year():
    assert build_data.months(dt.date(2026, 1, 31), 70) == ["2025-11", "2025-12", "2026-01"]
