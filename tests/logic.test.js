import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STATE, TEXT, pick, unitText } from '../site/text.js';
import { ticks } from '../site/chart.js';
import { closeness, judge, search, chainsFor, basketStores, bestPerChain, bestPair, unitPrice, encodeShare, decodeShare, mapsUrl, rm, tidy } from '../site/logic.js';

const stores = [['aeon', 'P'], ['aeon', 'H'], ['billion', 'P'], ['econsave', 'H']].map(([chain, district], id) => ({ id, chain, district }));
const data = { stores, prices: {
  1: [[0, 950, 0], [1, 900, 2], [2, 850, 1], [3, 1000, 0]],
  2: [[0, 3600, 0], [2, 4100, 0], [3, 3500, 0]],
  3: [[2, 420, 0]] } };
const all = () => true;
const items = ['AYAM BERSIH 1kg Chicken, cleaned 光鸡（标准）', 'TELUR AYAM GRED A 30 biji 30 pcs Chicken eggs, grade A 鸡蛋 A级 30粒',
  'MINYAK MASAK 5kg Cooking oil 食油', 'TERUNG BULAT 1kg Round eggplant 圆茄子', 'UBI KENTANG 1kg Potatoes 马铃薯',
  'SUSU SEGAR 1 liter 1 litre Fresh milk 鲜奶 1升', 'TEMBIKAI SUSU 1kg Honeydew melon 蜜瓜',
  'BERAS PULUT THAILAND (SUSU) 1kg Thai glutinous rice 糯米', 'KRIMER MANIS 500g Sweetened creamer KRIMER DAN SUSU TEPUNG'].map((text, id) => ({ id, text }));
const ids = q => search(items, q).map(i => i.id);

test('search works in English, Chinese and Malay', () => {
  assert.deepEqual(ids('chicken'), [0, 1]);
  assert.deepEqual(ids('chick'), [0, 1]);
  assert.deepEqual(ids('ayam 1kg'), [0]);
  assert.deepEqual(ids('ayam 1 kg'), [0]);
  assert.deepEqual(ids('egg'), [1]);
  assert.deepEqual(ids('egg 30 pcs'), [1]);
  assert.deepEqual(ids('eggs 30pcs'), [1]);
  assert.deepEqual(ids('oil 5kg'), [2]);
  assert.deepEqual(ids('potato'), [4]);
  assert.deepEqual(ids('potatoes'), [4]);
  assert.deepEqual(ids('milk 1L'), [5]);
  assert.deepEqual(ids('milk 1 litre'), [5]);
  assert.deepEqual(ids('milk'), [5, 8]);
  assert.deepEqual(ids('flour'), []);
  assert.deepEqual(ids('鸡蛋'), [1]);
  assert.deepEqual(ids('鸡蛋A级'), [1]);
  assert.deepEqual(ids('鸡蛋30粒'), [1]);
  assert.deepEqual(ids('土豆'), [4]);
  assert.deepEqual(ids('土豆1kg'), [4]);
  assert.deepEqual(ids('nothing here'), []);
  assert.deepEqual(ids('constructor'), []);
  assert.equal(ids('  ').length, items.length);
});
test('the thing itself comes before things that mention it', () => {
  const chicken = { groups: ['AYAM', 'Chicken', '鸡肉'], label: 'Whole legs', names: ['Whole legs', '光鸡'] },
    egg = { groups: ['TELUR', 'Eggs', '鸡蛋'], label: '鸡蛋 A级', names: ['Chicken eggs', '鸡蛋 A级'] },
    curry = { groups: ['REMPAH', 'Spices', '香料'], label: 'Adabi chicken curry powder' },
    fish = { groups: ['BAHAN LAUT', 'Seafood', '海鲜'], label: 'Black pomfret', ms: 'Ikan Bawal Hitam', names: ['Black pomfret', '黑鲳鱼'] },
    fishCurry = { groups: ['REMPAH', 'Spices', '香料'], label: 'Babas fish curry powder', ms: 'Serbuk Kari Ikan Babas', names: ['Babas fish curry powder', 'Babas 咖喱粉（鱼类）'] };
  for (const q of ['chicken', 'ayam', 'chicken 1kg', 'chicken 1 kg', '鸡肉', '鸡']) assert.ok(closeness(chicken, q) > closeness(curry, q), q);
  assert.ok(closeness(chicken, '鸡') > closeness(egg, '鸡'));
  for (const q of ['fish', '鱼']) assert.ok(closeness(fish, q) > closeness(fishCurry, q), q);
  assert.equal(closeness({ groups: ['SAPUAN'], label: 'Peanut butter' }, 'pea'), 0);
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
  assert.deepEqual(['30 biji', '1 batang', '1.5 liter', '+-450g', 'S80, M60', 'XXL44', '1 beg', '100 beg'].map(u => unitText(u, 'en')),
    ['30 pcs', '1 pc', '1.5 litre', 'about 450 g', 'S80, M60', 'XXL44', '1 bag', '100 bags']);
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
test('two stops take the cheaper price for each item and prefer same district on ties', () => {
  const p = bestPair(basketStores(data, [{ id: 1, qty: 1 }, { id: 2, qty: 1 }, { id: 3, qty: 1 }], all));
  assert.equal(p.found, 3);
  assert.equal(p.total, 850 + 3500 + 420);
  assert.deepEqual([p.a.store.chain, p.b.store.chain].sort(), ['billion', 'econsave']);
  assert.equal(p.splitA.reduce((t, x) => t + x.sen, 0) + p.splitB.reduce((t, x) => t + x.sen, 0), p.total);
  const tied = [
    { store: { id: 1, chain: 'a', district: 'Petaling' }, line: [100, 300], total: 400, found: 2 },
    { store: { id: 2, chain: 'b', district: 'Klang' }, line: [300, 100], total: 400, found: 2 },
    { store: { id: 3, chain: 'c', district: 'Petaling' }, line: [300, 100], total: 400, found: 2 }
  ];
  const near = bestPair(tied);
  assert.equal(near.sameDistrict, true);
  assert.deepEqual([near.a.store.id, near.b.store.id], [1, 3]);
});
test('unit prices normalize non-unit packs', () => {
  assert.deepEqual(unitPrice(2950, '5kg'), { sen: 590, unit: 'kg' });
  assert.deepEqual(unitPrice(1250, '500 g'), { sen: 2500, unit: 'kg' });
  assert.deepEqual(unitPrice(520, '5 X 79g'), { sen: 1316, unit: 'kg' });
  assert.deepEqual(unitPrice(450, '50 ml'), { sen: 900, unit: '100ml' });
  assert.deepEqual(unitPrice(450, '1.5 liter'), { sen: 300, unit: 'L' });
  assert.deepEqual(unitPrice(1200, '30 biji'), { sen: 40, unit: 'pc' });
  assert.deepEqual(unitPrice(1199, '100 beg'), { sen: 12, unit: 'bag' });
  assert.deepEqual(unitPrice(450, '+-450g'), { sen: 1000, unit: 'kg' });
  assert.equal(unitPrice(890, '1kg'), null);
  assert.equal(unitPrice(650, '1 liter'), null);
  assert.equal(unitPrice(250, '1 biji'), null);
  assert.equal(unitPrice(3500, 'S80, M60, L54, XL42'), null);
});
test('shareable basket URLs and maps links', () => {
  const q = encodeShare({ state: 'klang-valley', district: 'Petaling', basket: [{ id: 1, qty: 2 }, { id: 118, qty: 1 }] });
  assert.deepEqual(decodeShare(q), { state: 'klang-valley', district: 'Petaling', basket: [{ id: 1, qty: 2 }, { id: 118, qty: 1 }] });
  assert.deepEqual(decodeShare('?b=1:2,1:3,bad:x,0:1'), { state: '', district: '', basket: [{ id: 1, qty: 5 }] });
  assert.equal(decodeShare(''), null);
  const u = mapsUrl('AEON Subang', 'Jalan SS16, Subang', 'Petaling', 'Selangor');
  assert.ok(u.startsWith('https://www.google.com/maps/search/?api=1&query='));
  assert.match(decodeURIComponent(u), /AEON Subang, Jalan SS16, Subang, Petaling, Selangor, Malaysia$/);
});
test('text', () => {
  assert.equal(rm(123456), 'RM1,234.56');
  assert.equal(tidy('AEON BIG SUBANG JAYA'), 'AEON BIG Subang Jaya');
  assert.equal(tidy("LOTUS'S KAJANG (SELANGOR)"), "Lotus's Kajang (Selangor)");
  assert.equal(tidy('Wp Putrajaya'), 'WP Putrajaya');
  assert.equal(tidy('LOTUS’S IOI MALL (KL)'), 'Lotus’s IOI Mall (KL)');
  assert.equal(tidy('JAYA GROCER @ KLIA2'), 'Jaya Grocer @ KLIA2');
});
test('a price is judged against its own past', () => {
  const past = [1000, 1000, 1050, 980, 1000, 1020, 1000], kind = now => judge([null, ...past, now]).kind;
  assert.deepEqual([900, 960, 1000, 1100].map(kind), ['lowest', 'lowest', 'usual', 'high']);
  assert.equal(judge([700, ...past, 900]).kind, 'good');
  assert.equal(judge(Array(26).fill(250).concat(250)).kind, 'usual', 'a fixed price is never a bargain');
  assert.equal(judge(Array(26).fill(1000).concat(800)).months, 12);
  assert.equal(judge(Array(26).fill(1000).concat(800), 7).months, 6);
  assert.equal(judge([1000, 1000, ...Array(19).fill(null), 1000, 1000, 1000, 1000, 900]).kind, 'good', 'sparse history is not a year-long low');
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
  assert.deepEqual(['en', 'zh', 'ms'].map(l => pick(STATE, 'Greater Penang', l)), ['Greater Penang', '大槟城', 'Pulau Pinang Raya']);
  assert.ok(TEXT.en.areaHint('greater-penang') && TEXT.zh.areaHint('greater-penang') && TEXT.ms.areaHint('greater-penang'));
  assert.equal(pick(STATE, 'Johor', 'ms'), null);
});
