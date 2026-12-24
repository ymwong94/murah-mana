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

export const CATEGORY = {
  'MINYAK DAN LEMAK': 'Oils and fats', 'SAYUR-SAYURAN': 'Vegetables', 'BAHAN LAUT': 'Seafood', 'DAGING': 'Meat', 'TERSEDIA MINUM': 'Soft drinks and ready to drink',
  'BERAS': 'Rice', 'PENJAGAAN DIRI': 'Personal care', 'BUAH-BUAHAN': 'Fruit', 'SUSU BAYI': 'Baby milk', 'REMPAH RATUS (BERBUNGKUS)': 'Spices, packed',
  'REMPAH RATUS (TIDAK BERBUNGKUS)': 'Spices, loose', 'PENJAGAAN RUMAH': 'Household cleaning', 'BAHAN-BAHAN MINUMAN': 'Coffee, tea and drink mixes',
  'BAWANG': 'Onions and garlic', 'SAPUAN (SPREADS)': 'Spreads', 'AYAM': 'Chicken', 'LAMPIN PAKAI BUANG': 'Nappies', 'KICAP DAN SOS': 'Sauces',
  'TELUR': 'Eggs', 'MAKANAN BAYI': 'Baby food', 'KRIMER DAN SUSU TEPUNG': 'Creamer and milk powder', 'TEPUNG': 'Flour', 'KELAPA': 'Coconut',
  'SANTAN (KOTAK)': 'Coconut milk', 'BIHUN': 'Rice vermicelli', 'GULA': 'Sugar', 'KACANG': 'Beans and nuts', 'IKAN DALAM TIN': 'Canned fish',
  'UBI KENTANG': 'Potatoes', 'CILI KERING': 'Dried chilli', 'ESEN DAN RAGI': 'Essence and yeast', 'IKAN DARAT': 'Freshwater fish',
  'HASIL LAUT KERING': 'Dried seafood', 'MI SEGERA': 'Instant noodles', 'MEE/KUETIAU': 'Fresh noodles', 'MENTEGA': 'Butter'
};

const words = s => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Every word typed must start a word in the item, in Malay or through its English meaning.
export function search(items, query) {
  const asked = words(query);
  if (!asked.length) return items;
  return items.filter(it => {
    const have = words(`${it.name} ${it.unit} ${it.category}`);
    const text = ` ${have.join(' ')} `;
    return asked.every(w => have.some(h => h.startsWith(w)) || (Object.hasOwn(ENGLISH, w) ? ENGLISH[w] : []).some(m => text.includes(` ${m} `)));
  });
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

export const rm = sen => `RM${(sen / 100).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const KEEP = /^(AEON|BIG|NSK|TF|TMG|CKS|KL|KLIA|USJ|SS\d*|PJ|MITC|UHT|II|III|IV|BHD|SDN|\(M\))$/;
export const tidy = s => (s || '').split(/\s+/).map(w => KEEP.test(w) || /\d/.test(w) && w.length < 4 ? w
  : w === w.toUpperCase() ? w.toLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : w).join(' ');
