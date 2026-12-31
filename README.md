# Murah Mana

Compare grocery prices across Malaysian supermarkets. Pick a state and district, search in English,
Chinese or Malay, see the cheapest chain for each item, and build a basket to find the cheapest store for all of it.

Prices come from [PriceCatcher](https://data.gov.my/data-catalogue/pricecatcher), recorded in store by KPDN
and published as open data (CC BY 4.0). Only shops and products KPDN checks can appear.

## Run it

```bash
pip install -r requirements.txt
```
```bash
python etl/build_data.py --show-unmatched
```
```bash
python -m http.server -d site 8000
```

Then open http://localhost:8000. The first command after the install downloads about a year of prices (30 MB).

## Put it online

Push to GitHub, then choose Settings > Pages > Source: GitHub Actions. `.github/workflows/update.yml`
fetches new prices every morning and publishes the site.

## How it decides

- **Price per store:** the newest one from the last 14 days, with its date shown. Multi-unit and non-1 kg/L packs also show a normalized unit price (per kg, 100 g, L, 100 ml, piece or bag).
- **Price per chain:** its cheapest branch in the chosen area.
- **Shopping areas:** Klang Valley (KL, Putrajaya and nearby Selangor districts) and Greater Penang (Penang plus Kulim and Kuala Muda in Kedah). Change them in `AREAS` in `etl/build_data.py`.
- **Good price or not:** the last year is split into two-week stretches, each following the same rules as
  today's prices. Today's lowest price in the area is compared with the middle of the earlier lowest prices:
  7% under is "below usual", 10% over is "above usual", and matching or beating every stretch (and at least
  3% under usual) is "lowest". Stretches where far fewer stores were checked are skipped. Use **Deals only** to filter to below-usual and lowest prices.
- **Basket:** totals are for one branch. A store with more of your items always ranks above one with fewer. When splitting across two stops covers more items or saves meaningfully, the page shows which items to buy at each store, with Google Maps links and a **Share basket** link.
- **Offline:** a service worker caches the page and recently viewed area prices so they stay readable in low-signal mall basements.
- **Typing slips:** prices under 0.4 or over 2.5 times an item's national median are left out.
  That was 0.3% of rows in December 2026. A very deep discount could be dropped with them.

## Change it

- Add a supermarket: `etl/chains.json`. `--show-unmatched` lists shops that belong to no chain yet. Pass `--cache-dir .cache/pricecatcher` to reuse older monthly Parquet files locally.
- Product names in English and Chinese: `site/names.json`, by KPDN item code. A product with no entry shows
  in Malay, and the daily job prints a warning that names it.
- Page text, categories and states in each language: `site/text.js`.
- Extra search words: `ENGLISH` and `CHINESE` in `site/logic.js`.
- Tests: `python -m pytest` and `npm test`. They use made-up prices from `tests/fixture.py`.
