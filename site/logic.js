// Price comparison rules. No page code here, so it can be tested on its own.

// English word -> how PriceCatcher writes it in Malay.
export const ENGLISH = {
  chicken: ['ayam'], egg: ['telur'], eggs: ['telur'], rice: ['beras'], sugar: ['gula'], oil: ['minyak'],
  fish: ['ikan'], beef: ['daging', 'lembu'], mutton: ['kambing'], lamb: ['kambing', 'bebiri'], prawn: ['udang'], prawns: ['udang'],
  shrimp: ['udang'], squid: ['sotong'], crab: ['ketam'], onion: ['bawang'], onions: ['bawang'], shallot: ['bawang kecil', 'bawang merah'], shallots: ['bawang kecil', 'bawang merah'], garlic: ['bawang putih'],
  ginger: ['halia'], potato: ['kentang'], potatoes: ['kentang'], cabbage: ['kubis', 'kobis'], spinach: ['bayam'],
  cucumber: ['timun'], carrot: ['lobak'], carrots: ['lobak'], chilli: ['cili'], chili: ['cili'], chilies: ['cili'], chillies: ['cili'], eggplant: ['terung'], okra: ['bendi'],
  tomatoes: ['tomato'], mustard: ['sawi'], lettuce: ['salad'], milk: ['susu'], flour: ['tepung'], bread: ['roti'],
  butter: ['mentega'], margarine: ['marjerin'], salt: ['garam'], noodle: ['mi', 'mee', 'mi segera', 'bihun'],
  noodles: ['mi', 'mee', 'mi segera', 'bihun'], sauce: ['sos', 'kicap'], soy: ['kicap', 'soya'], sardine: ['sardin'],
  sardines: ['sardin'], anchovy: ['bilis'], anchovies: ['bilis'], coffee: ['kopi'], tea: ['teh'], biscuit: ['biskut'],
  biscuits: ['biskut'], coconut: ['kelapa', 'santan'], diaper: ['lampin'], diapers: ['lampin'], nappy: ['lampin'], nappies: ['lampin'], shampoo: ['syampu'],
  soap: ['sabun'], toothpaste: ['ubat gigi'], detergent: ['pencuci', 'sabun'], tissue: ['tisu'], baby: ['bayi'],
  apple: ['epal'], orange: ['oren', 'limau'], lime: ['limau'], banana: ['pisang'], papaya: ['betik'], watermelon: ['tembikai'],
  pineapple: ['nanas'], mango: ['mangga'], guava: ['jambu'], tofu: ['tauhu'], beans: ['kacang'], bean: ['kacang'],
  mackerel: ['kembung', 'tenggiri'], fruit: ['buah'], vegetable: ['sayur'], vegetables: ['sayur'], meat: ['daging'],
  seafood: ['laut', 'ikan', 'udang', 'sotong', 'ketam'], cooking: ['masak'], pork: ['babi'], corn: ['jagung'], peanut: ['kacang'],
  turmeric: ['kunyit'], formula: ['rumusan'], toothbrush: ['berus gigi'], softener: ['pelembut'], lemongrass: ['serai'],
  white: ['putih'], red: ['merah'], green: ['hijau'], local: ['tempatan'], drink: ['minuman', 'minum'], drinks: ['minuman', 'minum'],
  spices: ['rempah'], curry: ['kari'],
  l: ['liter', 'litre'], litre: ['liter'], litres: ['liter'], liters: ['liter'], pc: ['pcs', 'biji', 'batang'], pcs: ['pc', 'biji', 'batang'], bag: ['bags', 'beg'], bags: ['bag', 'beg']
};

// Other Chinese words people type -> the ones used in our names.
export const CHINESE = {
  土豆: '马铃薯', 西红柿: '番茄', 胡萝卜: '红萝卜', 黄油: '牛油', 食用油: '食油', 大米: '米', 鸡肉: '鸡', 大蒜: '蒜头', 生姜: '姜', 尿布: '纸尿', 尿片: '纸尿',
  方便面: '快熟面', 泡面: '快熟面', 砂糖: '白糖', 牛奶: '奶', 豆浆: '豆奶', 奶酪: '芝士', 洗头水: '洗发水', 罗非鱼: '非洲鱼', 椰奶: '椰浆', 葱头: '葱'
};

const HAN = /\p{Script=Han}/u;
const UNITS = /^(kg|g|ml|l|pcs?|bags?|liters?|litres?|biji|batang|beg|粒|支|包|升)$/;
const words = s => (s || '').toLowerCase()
  .replace(/(?<=\p{Script=Han})(?!\p{Script=Han})|(?<!\p{Script=Han})(?=\p{Script=Han})/gu, ' ')
  .replace(/(\d)(?=(?:kg|g|ml|l|pcs?|bags?|liters?|litres?|biji|batang|beg)\b)/g, '$1 ')
  .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const squash = s => words(s).join('');

const sameWord = (h, w) => h === w || h === `${w}s` || h === `${w}es` || `${h}s` === w || `${h}es` === w
  || (w.endsWith('ies') && h === `${w.slice(0, -3)}y`) || (h.endsWith('ies') && w === `${h.slice(0, -3)}y`);

const hanAlias = w => {
  let out = Object.hasOwn(CHINESE, w) ? CHINESE[w] : w;
  for (const [k, v] of Object.entries(CHINESE)) if (out.includes(k)) out = out.replaceAll(k, v);
  return out;
};

const malayHit = (w, line) => {
  if (!Object.hasOwn(ENGLISH, w)) return false;
  if (w === 'milk' && / (tembikai|pulut) (\w+ )?susu /.test(line) && !/ susu (segar|uht|tepung|cair|pekat|penuh|rendah|isipadu) /.test(line)) return false;
  if (w === 'flour' && / susu tepung /.test(line) && !/ tepung (gandum|beras|jagung|ubi|serbaguna|naik) /.test(line)) return false;
  return ENGLISH[w].some(m => line.includes(` ${m} `));
};

// item.text holds the item's words in every language. Each word typed must match. If whole words
// match, those are the answer; if not, words that start the same way ('chick') count.
export function search(items, query) {
  const asked = words(query);
  if (!asked.length) return items;
  const prepared = items.map(it => {
    if (!it._s || it._s.src !== it.text) {
      const have = words(it.text);
      it._s = { src: it.text, have, line: ` ${have.join(' ')} `, solid: squash(it.text) };
    }
    return [it, it._s];
  });
  const hit = whole => prepared.filter(([, { have, line, solid }]) => asked.every(w => {
    if (HAN.test(w)) { const alt = hanAlias(w); return solid.includes(w) || (alt !== w && solid.includes(alt)); }
    if (malayHit(w, line)) return true;
    return have.some(h => whole ? sameWord(h, w) : h.startsWith(w));
  })).map(([it]) => it);
  const exact = hit(true);
  return exact.length ? exact : hit(false);
}

const GROUP_HAN = { 鸡: ['鸡肉', 'ayam'], 鱼: ['ikan'], 牛: ['牛肉', 'daging'], 虾: ['udang'], 菜: ['蔬菜', 'sayur'], 油: ['食油与油脂', 'minyak'] };
const stems = q => {
  const out = new Set([q, `${q}s`, `${q}es`]);
  if (q.endsWith('ies') && q.length > 3) out.add(`${q.slice(0, -3)}y`);
  if (q.endsWith('es') && q.length > 2) out.add(q.slice(0, -2));
  if (q.endsWith('s') && q.length > 1) out.add(q.slice(0, -1));
  for (const k of [...out]) {
    if (Object.hasOwn(ENGLISH, k)) ENGLISH[k].forEach(m => out.add(m));
    if (Object.hasOwn(CHINESE, k)) out.add(CHINESE[k]);
    if (Object.hasOwn(GROUP_HAN, k)) GROUP_HAN[k].forEach(m => out.add(m));
  }
  return [...out];
};

// How closely an item fits what was typed: 2 its whole category, 1 its name starts that way, 0 it only mentions it.
export function closeness(item, query) {
  const asked = words(query).filter(w => !/^\d/.test(w) && !UNITS.test(w)), q = asked.join(' ');
  if (!q) return 0;
  const forms = stems(q);
  if ((item.groups || []).some(g => forms.includes(words(g).join(' ')))) return 2;
  const titles = [item.label, item.ms, ...(item.names || [])].filter(Boolean).map(t => words(t).join(' '));
  return titles.some(t => forms.some(f => HAN.test(f) ? t.startsWith(f) : t === f || t.startsWith(`${f} `))) ? 1 : 0;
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
    offers.sort((a, b) => a.sen - b.sen || a.ago - b.ago || (a.store.id ?? 0) - (b.store.id ?? 0));
    return { chain, best: offers[0], offers };
  }).sort((a, b) => a.best.sen - b.best.sen || a.best.ago - b.best.ago || a.chain.localeCompare(b.chain));
}

// Basket: [{id, qty}]. A total is for one branch, because that is how people shop.
export function basketStores(data, basket, allow) {
  const at = new Map();
  basket.forEach(({ id, qty }, n) => {
    for (const [i, sen, ago = 0] of data.prices[id] || []) {
      if (!allow(data.stores[i])) continue;
      if (!at.has(i)) at.set(i, { store: data.stores[i], line: Array(basket.length).fill(null), total: 0, found: 0, age: 0 });
      const s = at.get(i);
      s.line[n] = sen * qty;
      s.total += sen * qty;
      s.found++;
      s.age += ago;
    }
  });
  return [...at.values()].sort((a, b) => b.found - a.found || a.total - b.total || a.age - b.age || (a.store.id ?? 0) - (b.store.id ?? 0));
}

export function bestPerChain(ranked) {
  const seen = new Set();
  return ranked.filter(r => !seen.has(r.store.chain) && seen.add(r.store.chain));
}

// Cheapest way to cover the basket from two branches.
export function bestPair(ranked) {
  const seen = new Set(), uniq = ranked.filter(r => { const k = r.line.join(','); return !seen.has(k) && seen.add(k); });
  let best = null;
  for (let a = 0; a < uniq.length; a++) {
    const la = uniq[a].line, m = la.length;
    for (let b = a + 1; b < uniq.length; b++) {
      const lb = uniq[b].line;
      let total = 0, found = 0, fromA = 0;
      for (let n = 0; n < m; n++) {
        const x = la[n], y = lb[n];
        if (x === null && y === null) continue;
        const useA = y === null || (x !== null && x <= y);
        total += useA ? x : y;
        found++;
        if (useA) fromA++;
      }
      if (fromA && fromA < found && (!best || found > best.found || (found === best.found && total < best.total)))
        best = { a: uniq[a], b: uniq[b], total, found };
    }
  }
  return best;
}

// Is today's lowest price good? lows: the lowest price in each two-week stretch, oldest first, today last.
export function judge(lows, days = 14) {
  const now = lows?.at(-1), past = (lows || []).slice(0, -1).filter(x => x !== null).sort((a, b) => a - b);
  if (!now || past.length < 6) return null;
  const first = lows.findIndex(x => x !== null), span = lows.length - first, dense = past.length + 1 >= span / 2;
  const mid = past.length / 2, usual = Math.round((past[Math.floor(mid - 0.5)] + past[Math.floor(mid)]) / 2);
  const kind = dense && now <= past[0] && now <= usual * 0.97 ? 'lowest' : now <= usual * 0.93 ? 'good' : now >= usual * 1.1 ? 'high' : 'usual';
  return { kind, now, usual, months: Math.max(1, Math.round(span * days / 30.4)) };
}

export const rm = sen => `RM${(sen / 100).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const KEEP = /^(AEON|BIG|NSK|TF|TMG|CKS|CS|ST|KK|HL|CCK|KL|KLCC|KLIA\d*|IOI|WP|USJ|SS\d*|PJ|JB|MITC|UTC|RTC|LRT|MRT|UHT|SST\d*|II|III|IV|BHD|SDN)$/;
const ACRONYM = /^(WP|KL|KLCC|KLIA\d*|IOI|PJ|JB|USJ)$/i;
export const tidy = s => (s || '').trim().split(/\s+/).filter(Boolean).map(w => {
  if (/^\(M\)$/i.test(w)) return '(M)';
  const core = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (core && ACRONYM.test(core)) return w.replace(core, core.toUpperCase());
  if (w === w.toUpperCase() && core && KEEP.test(core)) return w;
  if (/\d/.test(w) && w.length < 4) return w;
  return w === w.toUpperCase() ? w.toLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : w;
}).join(' ');
