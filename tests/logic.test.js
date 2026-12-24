import test from 'node:test';
import assert from 'node:assert/strict';
import { search, chainsFor, basketStores, bestPerChain, bestPair, rm, tidy } from '../site/logic.js';

const stores = [['aeon', 'P'], ['aeon', 'H'], ['billion', 'P'], ['econsave', 'H']].map(([chain, district], id) => ({ id, chain, district }));
const data = { stores, prices: {
  1: [[0, 950, 0], [1, 900, 2], [2, 850, 1], [3, 1000, 0]],
  2: [[0, 3600, 0], [2, 4100, 0], [3, 3500, 0]],
  3: [[2, 420, 0]] } };
const all = () => true;
const items = [{ name: 'AYAM BERSIH - STANDARD', unit: '1kg', category: 'AYAM' }, { name: 'TELUR GRED A', unit: '30 biji', category: 'TELUR' },
  { name: 'MINYAK MASAK', unit: '5kg', category: 'MINYAK' }];
const names = q => search(items, q).map(i => i.name);

test('search works in English and Malay', () => {
  assert.deepEqual(names('chicken'), ['AYAM BERSIH - STANDARD']);
  assert.deepEqual(names('ayam 1kg'), ['AYAM BERSIH - STANDARD']);
  assert.deepEqual(names('eggs'), ['TELUR GRED A']);
  assert.deepEqual(names('oil 5kg'), ['MINYAK MASAK']);
  assert.deepEqual(names('nothing here'), []);
  assert.deepEqual(names('constructor'), []);
  assert.equal(names('  ').length, 3);
});
test('chains are ranked by their cheapest branch', () => {
  const r = chainsFor(data, 1, all);
  assert.deepEqual(r.map(x => [x.chain, x.best.sen]), [['billion', 850], ['aeon', 900], ['econsave', 1000]]);
  assert.equal(r[1].offers.length, 2);
  assert.deepEqual(chainsFor(data, 1, s => s.district === 'H').map(x => x.chain), ['aeon', 'econsave']);
  assert.deepEqual(chainsFor(data, 99, all), []);
});
test('a store missing an item never beats one that has everything', () => {
  const r = basketStores(data, [{ id: 1, qty: 2 }, { id: 2, qty: 1 }], all);
  assert.deepEqual(r.map(x => [x.found, x.total]), [[2, 5500], [2, 5500], [2, 5800], [1, 1800]]);
  assert.equal(bestPerChain(r).filter(x => x.store.chain === 'aeon').length, 1);
});
test('two stops take the cheaper price for each item', () => {
  const p = bestPair(basketStores(data, [{ id: 1, qty: 1 }, { id: 2, qty: 1 }, { id: 3, qty: 1 }], all));
  assert.equal(p.found, 3);
  assert.equal(p.total, 850 + 3500 + 420);
  assert.deepEqual([p.a.store.chain, p.b.store.chain].sort(), ['billion', 'econsave']);
});
test('text', () => {
  assert.equal(rm(123456), 'RM1,234.56');
  assert.equal(tidy('AEON BIG SUBANG JAYA'), 'AEON BIG Subang Jaya');
  assert.equal(tidy("LOTUS'S KAJANG (SELANGOR)"), "Lotus's Kajang (Selangor)");
});
