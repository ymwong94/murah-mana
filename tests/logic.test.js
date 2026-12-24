import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STATE, TEXT, pick, unitText } from '../site/text.js';
import { ticks } from '../site/chart.js';
import { closeness, judge, search, chainsFor, basketStores, bestPerChain, bestPair, rm, tidy } from '../site/logic.js';

const stores = [['aeon', 'P'], ['aeon', 'H'], ['billion', 'P'], ['econsave', 'H']].map(([chain, district], id) => ({ id, chain, district }));
const data = { stores, prices: {
  1: [[0, 950, 0], [1, 900, 2], [2, 850, 1], [3, 1000, 0]],
  2: [[0, 3600, 0], [2, 4100, 0], [3, 3500, 0]],
  3: [[2, 420, 0]] } };
const all = () => true;
const items = ['AYAM BERSIH 1kg Chicken, cleaned 光鸡（标准）', 'TELUR AYAM GRED A 30 biji Chicken eggs, grade A 鸡蛋 A级 30粒',
  'MINYAK MASAK 5kg Cooking oil 食油', 'TERUNG BULAT 1kg Round eggplant 圆茄子', 'UBI KENTANG 1kg Potatoes 马铃薯'].map((text, id) => ({ id, text }));
const ids = q => search(items, q).map(i => i.id);

test('search works in English, Chinese and Malay', () => {
  assert.deepEqual(ids('chicken'), [0, 1]);
  assert.deepEqual(ids('chick'), [0, 1]);
  assert.deepEqual(ids('ayam 1kg'), [0]);
  assert.deepEqual(ids('egg'), [1]);
  assert.deepEqual(ids('oil 5kg'), [2]);
  assert.deepEqual(ids('potato'), [4]);
  assert.deepEqual(ids('鸡蛋'), [1]);
  assert.deepEqual(ids('鸡蛋A级'), [1]);
  assert.deepEqual(ids('土豆'), [4]);
  assert.deepEqual(ids('nothing here'), []);
  assert.deepEqual(ids('constructor'), []);
  assert.equal(ids('  ').length, 5);
});
test('the thing itself comes before things that mention it', () => {
  const chicken = { groups: ['AYAM', 'Chicken', '鸡肉'], label: 'Whole legs' }, curry = { groups: ['REMPAH', 'Spices', '香料'], label: 'Adabi chicken curry powder' };
  for (const q of ['chicken', 'ayam', 'chicken 1kg', '鸡肉']) assert.ok(closeness(chicken, q) > closeness(curry, q), q);
  assert.equal(closeness({ groups: ['TELUR', 'Eggs'], label: 'x' }, 'egg'), 2);
  assert.equal(closeness(chicken, ''), 0);
});
test('every language has the same text', () => {
  for (const lang of ['zh', 'ms']) {
    assert.deepEqual(Object.keys(TEXT[lang]).sort(), Object.keys(TEXT.en).sort());
    for (const k in TEXT.en) assert.equal(typeof TEXT[lang][k], typeof TEXT.en[k], `${lang}.${k}`);
  }
});
test('every product name has English and Chinese', () => {
  for (const [id, n] of Object.entries(JSON.parse(fs.readFileSync(new URL('../site/names.json', import.meta.url))))) {
    assert.equal(n.length, 2, id);
    assert.ok(n[0] && !/\p{Script=Han}/u.test(n[0]), id);
    assert.match(n[1], /\p{Script=Han}/u, id);
  }
});
test('pack sizes', () => {
  assert.deepEqual(['30 biji', '1 batang', '1.5 liter', '+-450g', 'S80, M60', '100 beg'].map(u => unitText(u, 'en')), ['30 pcs', '1 pc', '1.5 litre', 'about 450 g', 'S80, M60', '100 bags']);
  assert.deepEqual(['30 biji', '1.5 liter', '+-450g'].map(u => unitText(u, 'zh')), ['30粒', '1.5升', '约450 g']);
  assert.equal(unitText('30 biji', 'ms'), '30 biji');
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
test('a price is judged against its own past', () => {
  const past = [1000, 1000, 1050, 980, 1000, 1020, 1000], kind = now => judge([null, ...past, now]).kind;
  assert.deepEqual([900, 960, 1000, 1100].map(kind), ['lowest', 'lowest', 'usual', 'high']);
  assert.equal(judge([700, ...past, 900]).kind, 'good');
  assert.equal(judge(Array(26).fill(250).concat(250)).kind, 'usual', 'a fixed price is never a bargain');
  assert.equal(judge(Array(26).fill(1000).concat(800)).months, 12);
  assert.equal(judge([1000, 1000, 900]), null);
  assert.equal(judge(undefined), null);
});
test('chart scale covers the prices', () => {
  for (const [a, b] of [[250, 250], [879, 1190], [1849, 5040], [5, 5], [20, 90000]]) {
    const t = ticks(a, b);
    assert.ok(t[0] <= a && t.at(-1) >= b && t.length <= 6, `${a} ${b} ${t}`);
  }
});
test('area names', () => {
  assert.deepEqual(['en', 'zh', 'ms'].map(l => pick(STATE, 'Klang Valley', l)), ['Klang Valley', '巴生谷', 'Lembah Klang']);
  assert.equal(pick(STATE, 'Johor', 'ms'), null);
});
