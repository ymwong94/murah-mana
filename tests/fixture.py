"""Made-up parquet files in PriceCatcher's layout. For tests only, never published."""
import sys
from pathlib import Path
import duckdb

ITEMS = [(-1, None, None, None, None),
         (1, "AYAM BERSIH - STANDARD", "1kg", "BARANGAN SEGAR", "AYAM"),
         (2, "BERAS CAP UJIAN 5% HANCUR", "10kg", "BARANGAN KERING", "BERAS"),
         (3, "TELUR AYAM GRED A", "30 biji", "BARANGAN SEGAR", "TELUR"),
         (4, "SUSU PEKAT UJIAN <b>x</b>", "500g", "MINUMAN", "SUSU")]
PREMISES = [(-1, None, None, None, None, None),
            (10, "AEON BIG UJIAN", "Jalan 1", "Hypermarket", "Selangor", "Petaling"),
            (11, "AEON UJIAN", "Jalan 2", "Pasar Raya / Supermarket", "Selangor", "Petaling"),
            (12, "PASARAYA BILLION UJIAN", "Jalan 3", "Pasar Raya / Supermarket", "Selangor", "Hulu Langat"),
            (13, "ECONSAVE UJIAN", "Jalan 4", "Hypermarket", "Selangor", "Hulu Langat"),
            (14, "PASAR BILLION", "Jalan 5", "Pasar Basah", "Selangor", "Petaling"),
            (15, "KEDAI ALI", "Jalan 6", "Pasar Mini", "Selangor", "Petaling"),
            (16, "ECONSAVE UJIAN DUA", "Jalan 7", "Hypermarket", "Johor", "Muar")]
# (date, premise, item, price)
PRICES = {
    "2026-11": [("2026-11-01", 11, 2, 20.0), ("2026-11-28", 12, 2, 39.0)],
    "2026-12": [
        ("2026-12-01", 10, 1, 9.9), ("2026-12-03", 10, 1, 8.9), ("2026-12-03", 11, 1, 9.5),
        ("2026-12-02", 12, 1, 8.5), ("2026-12-03", 13, 1, 0.85), ("2026-12-02", 13, 1, 8.0),
        ("2026-12-03", 14, 1, 7.0), ("2026-12-03", 15, 1, 9.0), ("2026-12-03", 16, 1, 7.9),
        ("2026-12-03", 10, 2, 36.0), ("2026-12-03", 13, 2, 41.0), ("2026-12-03", 11, 3, 13.0),
        ("2026-12-03", 13, 3, 12.0), ("2026-12-03", 12, 4, 4.2), ("2026-12-03", 10, 4, 4.5)]}


def write(folder):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    db = duckdb.connect()
    db.execute("CREATE TABLE i(item_code INT, item TEXT, unit TEXT, item_group TEXT, item_category TEXT)")
    db.executemany("INSERT INTO i VALUES (?,?,?,?,?)", ITEMS)
    db.execute("CREATE TABLE p(premise_code INT, premise TEXT, address TEXT, premise_type TEXT, state TEXT, district TEXT)")
    db.executemany("INSERT INTO p VALUES (?,?,?,?,?,?)", PREMISES)
    db.execute(f"COPY i TO '{folder}/lookup_item.parquet'")
    db.execute(f"COPY p TO '{folder}/lookup_premise.parquet'")
    for month, rows in PRICES.items():
        db.execute("CREATE OR REPLACE TABLE x(date DATE, premise_code INT, item_code INT, price DOUBLE)")
        db.executemany("INSERT INTO x VALUES (?,?,?,?)", rows)
        db.execute(f"COPY x TO '{folder}/pricecatcher_{month}.parquet'")


if __name__ == "__main__":
    write(sys.argv[1])
