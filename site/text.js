// Every word on the page, in each language. Functions fill in numbers and names.
const s = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export const TEXT = {
  en: {
    locale: 'en-GB', areaHint: slug => ({ 'klang-valley': 'KL, Putrajaya, nearby Selangor', 'greater-penang': 'Penang, Kulim, Sungai Petani' })[slug] || '', sortDeal: 'Best against usual price',
    verdict: (k, m) => ({ lowest: `Lowest in ${m} months`, good: 'Below usual price', high: 'Above usual price', usual: 'About the usual price' })[k],
    usually: (u, now, p) => `Lowest price in ${p} is ${now}. It is usually ${u}.`, history: 'Price over time', lowLine: 'Lowest', midLine: 'Typical', period: 'Two weeks', table: 'Show as table', range: (a, b) => `${a} to ${b}`,
    space: ' ', title: 'Murah Mana: compare supermarket prices', lead: 'Find which supermarket sells it cheapest.',
    prices: 'Prices', basket: 'Basket', state: 'Area or state', district: 'District', search: 'Search groceries', hint: 'chicken, rice, milk 1L',
    sort: 'Sort by', sortChains: 'Most compared', sortGap: 'Biggest saving', sortName: 'Name', category: 'Category', allCategories: 'All categories', other: 'Other', dealsOnly: 'Deals only',
    perUnit: (m, u) => `${m}/${{ kg: 'kg', '100g': '100 g', L: 'L', '100ml': '100 ml', pc: 'pc', bag: 'bag' }[u]}`,
    map: 'Map', mapOf: b => `Open ${b} on Google Maps`, share: 'Share basket', copied: 'Link copied', shareTitle: 'My Murah Mana basket', buyAt: (st, m) => `${st} (${m})`,
    more: 'Show more', loading: 'Loading prices…', close: 'Close', add: 'Add to basket', remove: 'In basket, remove', language: 'Language',
    allOf: p => `All of ${p}`, comparing: (on, all) => on === all ? `Comparing ${s(on, 'supermarket chain')} here` : `Comparing ${on} of ${s(all, 'supermarket chain')}`,
    found: (n, p) => `${s(n, 'item')} with prices in ${p}`, none: p => `Nothing found in ${p}. Try another word, district or category, or turn more supermarkets on.`,
    alone: 'No other chain has a recent price.', less: (m, c) => `${m} less than ${c}`, perChain: (u, p) => `${u}, lowest price per chain in ${p}`,
    seen: (b, d) => `${b}, ${d}.`, branches: n => n > 1 ? `See ${n} branches` : 'See branch',
    empty: 'Your basket is empty', emptyHelp: 'Add the groceries you buy, and this page works out which store is cheapest for all of them together.', browse: 'Browse prices',
    yours: 'Your basket', from: (m, c) => `From ${m} at ${c}`, noPrice: p => `No recent price in ${p}`, oneLess: i => `One less ${i}`, oneMore: i => `One more ${i}`, clear: 'Empty basket',
    cheapest: n => `Cheapest store with a price for ${n === 1 ? 'your item' : `all ${n} items`}`, tied: n => `Joint cheapest store with a price for ${n === 1 ? 'your item' : `all ${n} items`}`, only: n => `The only store with a price for ${n === 1 ? 'your item' : `all ${n} items`}`,
    partial: (f, n) => `Has prices for ${f} of your ${n} items. No store has them all.`,
    twoCover: (f, n, m) => `Two stops cover ${f} of ${n} items for ${m}`, twoSave: m => `Two stops would save ${m}`,
    twoHow: (a, b) => `${a} and ${b}, buying each item where it is cheaper.`, total: m => `Total ${m}.`, near: 'Pick a district to keep both stops close.',
    full: 'Has every item', part: 'Missing some items', lost: l => `No price for ${l.join(', ')}`, same: (n, c, m) => `The same ${s(n, 'item')} at ${c}: ${m}`, count: (f, n) => `${f} of ${n} items`,
    nowhere: p => `No supermarket in ${p} has a recent price for these items.`,
    source: (w, n, c) => `Prices seen from ${w}, at ${s(n, 'branch', 'branches')} of ${s(c, 'supermarket chain')}.`,
    about: "Prices are recorded in store by KPDN, Malaysia's trade ministry, for a set list of everyday goods. Each price shows the day it was seen. Shelf prices can change after that, and member or app-only prices may not be included. Prices very far from the national middle price are left out. Most are typing mistakes, but a very deep discount could be missed too.",
    names: 'KPDN publishes product names in Malay. The English and Chinese names are our own translations, so check the Malay name on the shelf label.',
    data: 'Data:', under: 'Licence:', notOfficial: 'This site is not run by KPDN or by any supermarket.',
    failed: 'These prices did not load. Check your connection and reload the page.', noData: 'There is no price data here yet. Run "python etl/build_data.py" to fetch it.'
  },
  zh: {
    locale: 'zh-CN', areaHint: slug => ({ 'klang-valley': '吉隆坡、布城及附近雪州地区', 'greater-penang': '槟城、居林及双溪大年' })[slug] || '', sortDeal: '比平时最划算',
    verdict: (k, m) => ({ lowest: `${m} 个月来最低价`, good: '低于平时价格', high: '高于平时价格', usual: '与平时价格相近' })[k],
    usually: (u, now, p) => `${p}目前最低价是 ${now}，平时最低价约 ${u}。`, history: '价格走势', lowLine: '最低价', midLine: '一般价格', period: '两周期间', table: '以表格显示', range: (a, b) => `${a}至${b}`,
    space: '', title: 'Murah Mana：比较超市价格', lead: '看看哪家超市卖得最便宜。',
    prices: '价格', basket: '购物篮', state: '地区或州属', district: '县区', search: '搜索商品', hint: '鸡蛋、米、牛奶 1L',
    sort: '排序', sortChains: '最多超市可比较', sortGap: '价差最大', sortName: '名称', category: '类别', allCategories: '全部类别', other: '其他', dealsOnly: '仅看低价优惠',
    perUnit: (m, u) => `${m}/${{ kg: '公斤', '100g': '100克', L: '升', '100ml': '100毫升', pc: '粒', bag: '包' }[u]}`,
    map: '地图', mapOf: b => `在 Google 地图中打开 ${b}`, share: '分享购物篮', copied: '已复制链接', shareTitle: '我的 Murah Mana 购物篮', buyAt: (st, m) => `${st}（${m}）`,
    more: '显示更多', loading: '正在加载价格…', close: '关闭', add: '加入购物篮', remove: '已加入，点击移除', language: '语言',
    allOf: p => `${p}全部地区`, comparing: (on, all) => on === all ? `正在比较这里的 ${on} 家连锁超市` : `正在比较 ${all} 家连锁超市中的 ${on} 家`,
    found: (n, p) => `${p}有 ${n} 种商品有价格`, none: p => `在${p}找不到商品。请换个关键词、县区或类别，或选择更多超市。`,
    alone: '没有其他连锁超市的近期价格。', less: (m, c) => `比 ${c} 便宜 ${m}`, perChain: (u, p) => `${u}，${p}各连锁超市的最低价`,
    seen: (b, d) => `${b}，${d}。`, branches: n => n > 1 ? `查看 ${n} 家分店` : '查看分店',
    empty: '购物篮是空的', emptyHelp: '加入您要买的商品，本页会算出在哪家店一次买齐最便宜。', browse: '浏览价格',
    yours: '您的购物篮', from: (m, c) => `最低 ${m}，${c}`, noPrice: p => `${p}没有近期价格`, oneLess: i => `减少一件 ${i}`, oneMore: i => `增加一件 ${i}`, clear: '清空购物篮',
    cheapest: n => n === 1 ? '这件商品最便宜的店' : `${n} 种商品都有价格的店中最便宜`, tied: n => n === 1 ? '这件商品并列最便宜的店' : `${n} 种商品都有价格的店中并列最便宜`, only: n => n === 1 ? '唯一有这件商品价格的店' : `唯一 ${n} 种商品都有价格的店`,
    partial: (f, n) => `${n} 种商品中有 ${f} 种有价格。没有一家店全部都有。`,
    twoCover: (f, n, m) => `去两家店可买到 ${n} 种中的 ${f} 种，共 ${m}`, twoSave: m => `分两家店买可省 ${m}`,
    twoHow: (a, b) => `${a} 和 ${b}，每件商品在较便宜的那家买。`, total: m => `总共 ${m}。`, near: '选择县区，可让两家店距离更近。',
    full: '全部商品都有', part: '缺少部分商品', lost: l => `没有价格：${l.join('、')}`, same: (n, c, m) => `同样 ${n} 种商品在 ${c}：${m}`, count: (f, n) => `${n} 种中的 ${f} 种`,
    nowhere: p => `${p}没有超市有这些商品的近期价格。`,
    source: (w, n, c) => `价格记录日期：${w}，来自 ${c} 家连锁超市的 ${n} 家分店。`,
    about: '价格由马来西亚国内贸易及生活成本部（KPDN）在店内记录，只包括指定的日常用品。每个价格都注明记录日期。之后货架价格可能改变，会员价或应用程序专享价可能未包括在内。与全国中间价相差太远的价格不会显示，其中大多是输入错误，但也可能漏掉大减价。',
    names: 'KPDN 只公布马来文商品名称。英文和中文名称由本站自行翻译，购买时请核对货架标签上的马来文名称。',
    data: '数据来源：', under: '许可：', notOfficial: '本网站并非由 KPDN 或任何超市经营。',
    failed: '价格加载失败。请检查网络连接，然后重新加载页面。', noData: '这里还没有价格数据。请运行 "python etl/build_data.py" 获取。'
  },
  ms: {
    locale: 'ms-MY', areaHint: slug => ({ 'klang-valley': 'KL, Putrajaya, Selangor berdekatan', 'greater-penang': 'Pulau Pinang, Kulim, Sungai Petani' })[slug] || '', sortDeal: 'Paling berbaloi berbanding biasa',
    verdict: (k, m) => ({ lowest: `Terendah dalam ${m} bulan`, good: 'Bawah harga biasa', high: 'Atas harga biasa', usual: 'Hampir sama dengan harga biasa' })[k],
    usually: (u, now, p) => `Harga terendah di ${p} ialah ${now}. Biasanya ${u}.`, history: 'Harga dari semasa ke semasa', lowLine: 'Terendah', midLine: 'Lazim', period: 'Dua minggu', table: 'Tunjuk sebagai jadual', range: (a, b) => `${a} hingga ${b}`,
    space: ' ', title: 'Murah Mana: banding harga pasar raya', lead: 'Cari pasar raya yang jual paling murah.',
    prices: 'Harga', basket: 'Bakul', state: 'Kawasan atau negeri', district: 'Daerah', search: 'Cari barangan', hint: 'ayam, beras, susu 1L',
    sort: 'Susun ikut', sortChains: 'Paling banyak dibanding', sortGap: 'Jimat paling banyak', sortName: 'Nama', category: 'Kategori', allCategories: 'Semua kategori', other: 'Lain-lain', dealsOnly: 'Harga berbaloi sahaja',
    perUnit: (m, u) => `${m}/${{ kg: 'kg', '100g': '100 g', L: 'L', '100ml': '100 ml', pc: 'biji', bag: 'beg' }[u]}`,
    map: 'Peta', mapOf: b => `Buka ${b} di Google Maps`, share: 'Kongsi bakul', copied: 'Pautan disalin', shareTitle: 'Bakul Murah Mana saya', buyAt: (st, m) => `${st} (${m})`,
    more: 'Tunjuk lagi', loading: 'Memuatkan harga…', close: 'Tutup', add: 'Tambah ke bakul', remove: 'Dalam bakul, buang', language: 'Bahasa',
    allOf: p => `Seluruh ${p}`, comparing: (on, all) => on === all ? `Membandingkan ${on} rangkaian pasar raya di sini` : `Membandingkan ${on} daripada ${all} rangkaian pasar raya`,
    found: (n, p) => `${n} barangan ada harga di ${p}`, none: p => `Tiada hasil di ${p}. Cuba perkataan, daerah atau kategori lain, atau pilih lebih banyak pasar raya.`,
    alone: 'Tiada harga terkini di rangkaian lain.', less: (m, c) => `${m} lebih murah daripada ${c}`, perChain: (u, p) => `${u}, harga terendah setiap rangkaian di ${p}`,
    seen: (b, d) => `${b}, ${d}.`, branches: n => n > 1 ? `Lihat ${n} cawangan` : 'Lihat cawangan',
    empty: 'Bakul anda kosong', emptyHelp: 'Tambah barangan yang anda beli, dan halaman ini akan mengira kedai mana paling murah untuk semuanya sekali.', browse: 'Lihat harga',
    yours: 'Bakul anda', from: (m, c) => `Dari ${m} di ${c}`, noPrice: p => `Tiada harga terkini di ${p}`, oneLess: i => `Kurangkan satu ${i}`, oneMore: i => `Tambah satu ${i}`, clear: 'Kosongkan bakul',
    cheapest: n => `Kedai paling murah yang ada harga untuk ${n === 1 ? 'barangan anda' : `semua ${n} barangan`}`, tied: n => `Kedai paling murah bersama yang ada harga untuk ${n === 1 ? 'barangan anda' : `semua ${n} barangan`}`, only: n => `Satu-satunya kedai yang ada harga untuk ${n === 1 ? 'barangan anda' : `semua ${n} barangan`}`,
    partial: (f, n) => `Ada harga untuk ${f} daripada ${n} barangan anda. Tiada kedai yang ada semuanya.`,
    twoCover: (f, n, m) => `Dua kedai meliputi ${f} daripada ${n} barangan dengan ${m}`, twoSave: m => `Beli di dua kedai boleh jimat ${m}`,
    twoHow: (a, b) => `${a} dan ${b}, beli setiap barangan di tempat yang lebih murah.`, total: m => `Jumlah ${m}.`, near: 'Pilih daerah supaya kedua-dua kedai berdekatan.',
    full: 'Ada semua barangan', part: 'Tiada sebahagian barangan', lost: l => `Tiada harga untuk ${l.join(', ')}`, same: (n, c, m) => `${n} barangan yang sama di ${c}: ${m}`, count: (f, n) => `${f} daripada ${n} barangan`,
    nowhere: p => `Tiada pasar raya di ${p} yang ada harga terkini untuk barangan ini.`,
    source: (w, n, c) => `Harga dilihat dari ${w}, di ${n} cawangan daripada ${c} rangkaian pasar raya.`,
    about: 'Harga direkodkan di kedai oleh KPDN, untuk senarai barangan harian yang ditetapkan. Setiap harga menunjukkan tarikh ia dilihat. Harga di rak boleh berubah selepas itu, dan harga ahli atau harga aplikasi mungkin tidak termasuk. Harga yang terlalu jauh daripada harga pertengahan negara tidak dipaparkan. Kebanyakannya kesilapan menaip, tetapi diskaun yang sangat besar juga mungkin terlepas.',
    names: 'Nama barangan dalam Bahasa Melayu adalah daripada KPDN. Nama Inggeris dan Cina ialah terjemahan kami sendiri.',
    data: 'Data:', under: 'Lesen:', notOfficial: 'Laman ini bukan milik KPDN atau mana-mana pasar raya.',
    failed: 'Harga gagal dimuatkan. Semak sambungan internet dan muat semula halaman.', noData: 'Belum ada data harga di sini. Jalankan "python etl/build_data.py" untuk mendapatkannya.'
  }
};

// KPDN category: [English, Chinese]
export const CATEGORY = {
  'MINYAK DAN LEMAK': ['Oils and fats', '食油与油脂'], 'SAYUR-SAYURAN': ['Vegetables', '蔬菜'], 'BAHAN LAUT': ['Seafood', '海鲜'], 'DAGING': ['Meat', '肉类'],
  'TERSEDIA MINUM': ['Soft drinks and ready to drink', '即饮饮料'], 'BERAS': ['Rice', '米'], 'PENJAGAAN DIRI': ['Personal care', '个人护理'], 'BUAH-BUAHAN': ['Fruit', '水果'],
  'SUSU BAYI': ['Baby milk', '婴幼儿奶粉'], 'REMPAH RATUS (BERBUNGKUS)': ['Spices, packed', '香料（包装）'], 'REMPAH RATUS (TIDAK BERBUNGKUS)': ['Spices, loose', '香料（散装）'],
  'PENJAGAAN RUMAH': ['Household cleaning', '家居清洁'], 'BAHAN-BAHAN MINUMAN': ['Coffee, tea and drink mixes', '咖啡、茶与冲泡饮品'], 'BAWANG': ['Onions and garlic', '洋葱与蒜头'],
  'SAPUAN (SPREADS)': ['Spreads', '涂抹酱'], 'AYAM': ['Chicken', '鸡肉'], 'LAMPIN PAKAI BUANG': ['Nappies', '纸尿片'], 'KICAP DAN SOS': ['Sauces', '调味酱料'], 'TELUR': ['Eggs', '鸡蛋'],
  'MAKANAN BAYI': ['Baby food', '婴儿食品'], 'KRIMER DAN SUSU TEPUNG': ['Creamer and milk powder', '奶精与奶粉'], 'TEPUNG': ['Flour', '面粉'], 'KELAPA': ['Coconut', '椰子'],
  'SANTAN (KOTAK)': ['Coconut milk', '椰浆'], 'BIHUN': ['Rice vermicelli', '米粉'], 'GULA': ['Sugar', '糖'], 'KACANG': ['Beans and nuts', '豆类与花生'], 'IKAN DALAM TIN': ['Canned fish', '鱼罐头'],
  'UBI KENTANG': ['Potatoes', '马铃薯'], 'CILI KERING': ['Dried chilli', '辣椒干'], 'ESEN DAN RAGI': ['Essence and yeast', '香精与发酵粉'], 'IKAN DARAT': ['Freshwater fish', '淡水鱼'],
  'HASIL LAUT KERING': ['Dried seafood', '海味干货'], 'MI SEGERA': ['Instant noodles', '快熟面'], 'MEE/KUETIAU': ['Fresh noodles', '湿面'], 'MENTEGA': ['Butter', '牛油']
};

// KPDN state, and our own areas: [English, Chinese, Malay if it differs]
export const STATE = {
  'Klang Valley': ['Klang Valley', '巴生谷', 'Lembah Klang'],
  'Greater Penang': ['Greater Penang', '大槟城', 'Pulau Pinang Raya'],
  'Johor': ['Johor', '柔佛'], 'Kedah': ['Kedah', '吉打'], 'Kelantan': ['Kelantan', '吉兰丹'], 'Melaka': ['Melaka', '马六甲'], 'Negeri Sembilan': ['Negeri Sembilan', '森美兰'],
  'Pahang': ['Pahang', '彭亨'], 'Perak': ['Perak', '霹雳'], 'Perlis': ['Perlis', '玻璃市'], 'Pulau Pinang': ['Penang', '槟城'], 'Sabah': ['Sabah', '沙巴'], 'Sarawak': ['Sarawak', '砂拉越'],
  'Selangor': ['Selangor', '雪兰莪'], 'Terengganu': ['Terengganu', '登嘉楼'], 'W.P. Kuala Lumpur': ['Kuala Lumpur', '吉隆坡'], 'W.P. Labuan': ['Labuan', '纳闽'], 'W.P. Putrajaya': ['Putrajaya', '布城']
};

const at = { en: 0, zh: 1 };
export const pick = (table, key, lang) => (Object.hasOwn(table, key) && table[key][{ ...at, ms: 2 }[lang]]) || null;

// '30 biji' -> '30 pcs' or '30粒'. Weights stay as they are.
const UNIT = { biji: [' pcs', '粒'], batang: [' pcs', '支'], beg: [' bags', '包'], liter: [' litre', '升'] };
export const unitText = (unit, lang) => {
  const u = (unit || '').toLowerCase().replace(/^\+-\s*/, lang === 'en' ? 'about ' : lang === 'zh' ? '约' : '±')
    .replace(/([\d.]+) ?ml\b/g, '$1 ml').replace(/([\d.]+) ?(k?g)\b/g, '$1 $2').replace(/\b(s|m|l|x+l)(\d+)/g, (_, a, b) => a.toUpperCase() + b);
  if (!(lang in at)) return u;
  return u.replace(/([\d.]+) (biji|batang|beg|liter)\b/, (_, n, w) => n + (n === '1' && lang === 'en' ? UNIT[w][0].replace(/s$/, '') : UNIT[w][at[lang]]));
};
