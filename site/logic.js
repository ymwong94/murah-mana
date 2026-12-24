// Price comparison rules. No page code here, so it can be tested on its own.

// English word -> how PriceCatcher writes it in Malay.
export const ENGLISH = {
  chicken: ['ayam'], egg: ['telur'], eggs: ['telur'], rice: ['beras'], sugar: ['gula'], oil: ['minyak'],
  fish: ['ikan'], beef: ['daging', 'lembu'], mutton: ['kambing'], lamb: ['kambing', 'bebiri'], prawn: ['udang'], prawns: ['udang'],
  shrimp: ['udang'], squid: ['sotong'], crab: ['ketam'], onion: ['bawang'], onions: ['bawang'], garlic: ['bawang putih'],
  ginger: ['halia'], potato: ['kentang'], potatoes: ['kentang'], cabbage: ['kubis', 'kobis'], spinach: ['bayam'],
  cucumber: ['timun'], carrot: ['lobak'], chilli: ['cili'], chili: ['cili'], eggplant: ['terung'], okra: ['bendi'],
  tomatoes: ['tomato'], mustard: ['sawi'], lettuce: ['salad'], milk: ['susu'], flour: ['tepung'], bread: ['roti'],
  butter: ['mentega'], margarine: ['marjerin'], salt: ['garam'], noodle: ['mi', 'mee', 'mi segera', 'bihun'],
  noodles: ['mi', 'mee', 'mi segera', 'bihun'], sauce: ['sos', 'kicap'], soy: ['kicap', 'soya'], sardine: ['sardin'],
  sardines: ['sardin'], anchovy: ['bilis'], anchovies: ['bilis'], coffee: ['kopi'], tea: ['teh'], biscuit: ['biskut'],
  biscuits: ['biskut'], coconut: ['kelapa', 'santan'], diaper: ['lampin'], diapers: ['lampin'], shampoo: ['syampu'],
  soap: ['sabun'], toothpaste: ['ubat gigi'], detergent: ['pencuci', 'sabun'], tissue: ['tisu'], baby: ['bayi'],
  apple: ['epal'], orange: ['oren', 'limau'], lime: ['limau'], banana: ['pisang'], papaya: ['betik'], watermelon: ['tembikai'],
  pineapple: ['nanas'], mango: ['mangga'], guava: ['jambu'], tofu: ['tauhu'], beans: ['kacang'], bean: ['kacang'],
  mackerel: ['kembung', 'tenggiri'], fruit: ['buah'], vegetable: ['sayur'], vegetables: ['sayur'], meat: ['daging'],
  seafood: ['laut', 'ikan', 'udang', 'sotong', 'ketam'], cooking: ['masak'], pork: ['babi'], corn: ['jagung'], peanut: ['kacang'],
  turmeric: ['kunyit'], formula: ['rumusan'], toothbrush: ['berus gigi'], softener: ['pelembut'], lemongrass: ['serai'],
  white: ['putih'], red: ['merah'], green: ['hijau'], local: ['tempatan'], drink: ['minuman', 'minum'], drinks: ['minuman', 'minum'],
  spices: ['rempah'], curry: ['kari']
};

// Other Chinese words people type -> the ones used in our names.
export const CHINESE = {
  土豆: '马铃薯', 西红柿: '番茄', 胡萝卜: '红萝卜', 黄油: '牛油', 食用油: '食油', 大米: '米', 鸡肉: '鸡', 大蒜: '蒜头', 生姜: '姜', 尿布: '纸尿', 尿片: '纸尿',
  方便面: '快熟面', 泡面: '快熟面', 砂糖: '白糖', 牛奶: '奶', 豆浆: '豆奶', 奶酪: '芝士', 洗头水: '洗发水', 罗非鱼: '非洲鱼', 椰奶: '椰浆', 葱头: '葱'
};

const words = s => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const HAN = /\p{Script=Han}/u;
const squash = s => words(s).join('');

// item.text holds the item's words in every language. Each word typed must match. If whole words
// match, those are the answer; if not, words that start the same way ('chick') count.
export function search(items, query) {
  const asked = words(query);
  if (!asked.length) return items;
  const hit = whole => items.filter(it => {
    const have = words(it.text), line = ` ${have.join(' ')} `, solid = squash(it.text);
    return asked.every(w => {
      if (HAN.test(w)) return solid.includes(w) || (Object.hasOwn(CHINESE, w) && solid.includes(CHINESE[w]));
      if ((Object.hasOwn(ENGLISH, w) ? ENGLISH[w] : []).some(m => line.includes(` ${m} `))) return true;
      return have.some(h => whole ? h === w || h === `${w}s` || h === `${w}es` || `${h}s` === w : h.startsWith(w));
    });
  });
  const exact = hit(true);
  return exact.length ? exact : hit(false);
}

// How closely an item fits what was typed: 2 its whole category, 1 its name starts that way, 0 it only mentions it.
export function closeness(item, query) {
  const asked = words(query).filter(w => !/^\d/.test(w)), q = asked.join(' ');
  if (!q) return 0;
  const forms = [q, `${q}s`, `${q}es`, ...(Object.hasOwn(ENGLISH, q) ? ENGLISH[q] : []), ...(Object.hasOwn(CHINESE, q) ? [CHINESE[q]] : [])];
  if (item.groups.some(g => forms.includes(words(g).join(' ')))) return 2;
  const label = words(item.label).join(' ');
  return forms.some(f => label.startsWith(f)) ? 1 : 0;
}

// stores: [{id, chain, district}], prices: {item: [[store index, sen, days ago]]}
export function chainsFor(data, item, allow) {
  const by = new Map();
  for (const [i, sen, ago] of data.prices[item] || []) {
    const store = data.stores[i];
    if (!allow(store)) continue;
    if (!by.has(store.chain)) by.set(store.chain, []);
    by.get(store.chain).push({ store, sen, ago });
  }
  return [...by].map(([chain, offers]) => {
    offers.sort((a, b) => a.sen - b.sen || a.ago - b.ago);
    return { chain, best: offers[0], offers };
  }).sort((a, b) => a.best.sen - b.best.sen || a.best.ago - b.best.ago);
}

// Basket: [{id, qty}]. A total is for one branch, because that is how people shop.
export function basketStores(data, basket, allow) {
  const at = new Map();
  basket.forEach(({ id, qty }, n) => {
    for (const [i, sen] of data.prices[id] || []) {
      if (!allow(data.stores[i])) continue;
      if (!at.has(i)) at.set(i, { store: data.stores[i], line: Array(basket.length).fill(null), total: 0, found: 0 });
      const s = at.get(i);
      s.line[n] = sen * qty;
      s.total += sen * qty;
      s.found++;
    }
  });
  return [...at.values()].sort((a, b) => b.found - a.found || a.total - b.total);
}

export function bestPerChain(ranked) {
  const seen = new Set();
  return ranked.filter(r => !seen.has(r.store.chain) && seen.add(r.store.chain));
}

// Cheapest way to cover the basket from two branches.
export function bestPair(ranked) {
  let best = null;
  for (let a = 0; a < ranked.length; a++) for (let b = a + 1; b < ranked.length; b++) {
    let total = 0, found = 0, fromA = 0;
    ranked[a].line.forEach((x, n) => {
      const y = ranked[b].line[n];
      if (x === null && y === null) return;
      const useA = y === null || (x !== null && x <= y);
      total += useA ? x : y;
      found++;
      if (useA) fromA++;
    });
    if (fromA && fromA < found && (!best || found > best.found || (found === best.found && total < best.total)))
      best = { a: ranked[a], b: ranked[b], total, found };
  }
  return best;
}

// Is today's lowest price good? lows: the lowest price in each two-week stretch, oldest first, today last.
export function judge(lows) {
  const now = lows?.at(-1), past = (lows || []).slice(0, -1).filter(x => x !== null).sort((a, b) => a - b);
  if (!now || past.length < 6) return null;
  const mid = past.length / 2, usual = Math.round((past[Math.floor(mid - 0.5)] + past[Math.floor(mid)]) / 2);
  const kind = now <= past[0] && now <= usual * 0.97 ? 'lowest' : now <= usual * 0.93 ? 'good' : now >= usual * 1.1 ? 'high' : 'usual';
  return { kind, now, usual, months: Math.round((lows.length - lows.findIndex(x => x !== null)) * 14 / 30.4) };
}

export const rm = sen => `RM${(sen / 100).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const KEEP = /^(AEON|BIG|NSK|TF|TMG|CKS|KL|KLIA|WP|USJ|SS\d*|PJ|MITC|UHT|II|III|IV|BHD|SDN|\(M\))$/;
export const tidy = s => (s || '').split(/\s+/).map(w => KEEP.test(w) || /\d/.test(w) && w.length < 4 ? w
  : w === w.toUpperCase() ? w.toLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : w).join(' ');
