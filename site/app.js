import { CATEGORY, STATE, TEXT, pick, unitText } from './text.js';
import { closeChart, drawChart } from './chart.js';
import { closeness, judge, search, chainsFor, basketStores, bestPerChain, bestPair, unitPrice, encodeShare, decodeShare, mapsUrl, rm, tidy } from './logic.js';

const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const saved = (() => { try { return JSON.parse(localStorage.getItem('murah-mana')) || {}; } catch { return {}; } })();
const cleanBasket = raw => {
  const by = new Map();
  for (const b of Array.isArray(raw) ? raw : []) {
    if (b && Number.isInteger(b.id) && b.id > 0 && Number.isInteger(b.qty) && b.qty > 0)
      by.set(b.id, (by.get(b.id) || 0) + b.qty);
  }
  return [...by].map(([id, qty]) => ({ id, qty }));
};
const S = { state: saved.state, district: saved.district || '', off: new Set(Array.isArray(saved.off) ? saved.off : []),
  basket: cleanBasket(saved.basket), shown: 60,
  lang: Object.hasOwn(TEXT, saved.lang) ? saved.lang : (navigator.languages || []).map(l => l.slice(0, 2).toLowerCase()).find(l => Object.hasOwn(TEXT, l)) || 'en' };
const PAGE = 60;
let T = TEXT[S.lang], meta, items, data, past = {}, byId, chainName, loading = 0, errorKey = '';

const save = () => { try { localStorage.setItem('murah-mana', JSON.stringify({ state: S.state, district: S.district, off: [...S.off], basket: S.basket, lang: S.lang })); } catch { /* private mode */ } };
const allow = s => !S.off.has(s.chain) && (!S.district || s.district === S.district);
const dateAgo = ago => { const d = new Date(`${meta.updated}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ago); return d; };
const show = (d, how) => d.toLocaleDateString(T.locale, { timeZone: 'UTC', ...how });
const day = ago => show(dateAgo(ago), { day: 'numeric', month: 'short' });
const dayFull = ago => show(dateAgo(ago), { day: 'numeric', month: 'short', year: 'numeric' });
const spanText = (a, b) => {
  const sameYear = dateAgo(a).getUTCFullYear() === dateAgo(b).getUTCFullYear();
  return S.lang === 'zh' ? T.range(dayFull(a), sameYear ? day(b) : dayFull(b)) : T.range(sameYear ? day(a) : dayFull(a), dayFull(b));
};
const inBasket = id => S.basket.find(b => b.id === id);
const stateName = name => pick(STATE, name, S.lang) || name;
const curArea = () => meta.states.find(s => s.slug === S.state);
const place = () => S.district ? tidy(S.district) : stateName(curArea().name);
const categoryName = c => pick(CATEGORY, c, S.lang) || (c ? tidy(c) : T.other);
const malay = it => it.label === it.ms ? '' : `<small class="ms" lang="ms">${esc(it.ms)}</small>`;
const unitCost = (sen, pack) => { const u = unitPrice(sen, pack); return u ? T.perUnit(rm(u.sen), u.unit) : ''; };
const mapLink = s => {
  const info = curArea(), st = info && !info.area ? info.name : '';
  return `<a class="map" href="${esc(mapsUrl(tidy(s.name), tidy(s.address), tidy(s.district), st))}" target="_blank" rel="noopener" aria-label="${esc(T.mapOf(tidy(s.name)))}">${esc(T.map)}</a>`;
};

function useLanguage() {
  T = TEXT[S.lang];
  document.documentElement.lang = S.lang;
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === S.lang));
  $('langs').setAttribute('aria-label', T.language);
  $('view-prices').setAttribute('aria-label', T.prices);
  $('view-basket').setAttribute('aria-label', T.basket);
  $('q').placeholder = T.hint;
  if (errorKey) renderError();
}

// Everything built from the data that carries words, so a language change can rebuild it.
function nameThings() {
  for (const it of items) {
    it.label = S.lang === 'ms' ? it.ms : it.names?.[S.lang === 'zh' ? 1 : 0] || it.ms;
    it.unit = unitText(it.pack, S.lang);
  }
  items.sort((a, b) => a.label.localeCompare(b.label, S.lang));
  $('source').textContent = T.source(spanText(meta.days - 1, 0), meta.chains.reduce((n, c) => n + c.stores, 0), meta.chains.length);
  $('state').innerHTML = meta.states.map(s => `<option value="${esc(s.slug)}">${esc(stateName(s.name))}</option>`).join('');
  $('state').value = S.state;
  const chosen = $('category').value;
  $('category').innerHTML = `<option value="">${esc(T.allCategories)}</option>` + [...new Set(items.map(i => i.category))]
    .sort((a, b) => categoryName(a).localeCompare(categoryName(b), S.lang)).map(c => `<option value="${esc(c)}">${esc(categoryName(c))}</option>`).join('');
  $('category').value = chosen;
}

function drawDistricts() {
  const info = curArea();
  if (!info.districts.includes(S.district)) S.district = '';
  $('district').innerHTML = `<option value="">${esc(T.allOf(stateName(info.name)))}</option>` + info.districts.map(d => `<option value="${esc(d)}">${esc(tidy(d))}</option>`).join('');
  $('district').value = S.district;
}

async function json(name) {
  const r = await fetch(name);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.json();
}

async function loadState() {
  const mine = ++loading, ver = `?v=${encodeURIComponent(meta.updated)}`;
  errorKey = '';
  data = null;
  $('tags').innerHTML = '';
  $('more').hidden = true;
  $('status').textContent = T.loading;
  if (location.hash === '#basket') $('view-basket').innerHTML = `<p role="status">${esc(T.loading)}</p>`;
  try {
    // Prices still show if the history does not load.
    const [raw, history] = await Promise.all([json(`data/state-${S.state}.json${ver}`), json(`data/history-${S.state}.json${ver}`).catch(() => ({}))]);
    if (mine !== loading) return;
    past = history;
    data = { prices: raw.prices, stores: raw.stores.map(([id, chain, name, address, district]) => ({ id, chain, name, address, district })) };
    drawDistricts();
    drawChains();
    draw();
  } catch (err) {
    if (mine === loading) fail(err);
  }
}

function drawChains() {
  const here = meta.chains.filter(c => data.stores.some(s => s.chain === c.id && (!S.district || s.district === S.district)));
  $('chains').innerHTML = here.map(c => `<label for="c-${esc(c.id)}"><input type="checkbox" id="c-${esc(c.id)}" value="${esc(c.id)}"${S.off.has(c.id) ? '' : ' checked'}>${esc(c.name)}</label>`).join('');
  const on = here.filter(c => !S.off.has(c.id)).length;
  $('chainsum').textContent = T.comparing(on, here.length);
}

function draw() {
  const basket = location.hash === '#basket';
  $('view-prices').hidden = basket;
  $('view-basket').hidden = !basket;
  document.querySelectorAll('.only-prices').forEach(e => { e.hidden = basket; });
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === (basket ? '#basket' : '#prices') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('count').textContent = byId ? S.basket.filter(b => byId.has(b.id)).length : S.basket.length;
  if (errorKey) { renderError(); return; }
  if (!data) return;
  basket ? drawBasket() : drawPrices();
}

// The history covers every store in the area, so a filter cannot claim a bargain unless it matches the area low,
// though a filtered price above an already-high area low is still above usual.
const verdictFor = (id, sen) => {
  const v = judge(past[id]?.[0], meta?.days);
  if (!v) return null;
  return v.now === sen ? v : v.kind === 'high' && sen > v.now ? { ...v, now: sen } : null;
};
const badge = v => v && v.kind !== 'usual' ? `<p class="badge ${v.kind}">${esc(T.verdict(v.kind, v.months))}</p>` : '';

function drawPrices() {
  const cat = $('category').value, q = $('q').value, sort = $('sort').value, dealsOnly = $('deals').checked;
  const list = search(cat ? items.filter(i => i.category === cat) : items, q)
    .map(it => {
      const chains = chainsFor(data, it.id, allow);
      if (!chains.length) return null;
      const v = verdictFor(it.id, chains[0].best.sen);
      if (dealsOnly && (!v || (v.kind !== 'lowest' && v.kind !== 'good'))) return null;
      return { it, chains, v, gap: chains.at(-1).best.sen - chains[0].best.sen };
    }).filter(Boolean);
  if (sort === 'deal') list.sort((a, b) => (a.v ? a.v.now / a.v.usual : 9) - (b.v ? b.v.now / b.v.usual : 9));
  if (sort === 'gap') list.sort((a, b) => b.gap - a.gap);
  if (sort === 'chains') {
    for (const x of list) { x.close = closeness(x.it, q); x.seen = x.chains.reduce((n, c) => n + c.offers.length, 0); }
    list.sort((a, b) => b.close - a.close || b.chains.length - a.chains.length || b.seen - a.seen);
  }
  const hint = !S.district && curArea().area ? T.areaHint(S.state) : '';
  $('status').textContent = list.length ? T.found(list.length, place()) + (hint ? `${T.space}(${hint})` : '') : T.none(place());
  $('tags').innerHTML = list.slice(0, S.shown).map(({ it, chains, v, gap }) => {
    const [top, ...rest] = chains, uc = unitCost(top.best.sen, it.pack);
    return `<article class="tag"><div><h3><button data-open="${it.id}">${esc(it.label)}</button></h3>${malay(it)}<span class="unit">${esc(it.unit)}${uc ? ` · ${esc(uc)}` : ''}</span>${badge(v)}</div>
      <div class="best"><span><strong>${esc(chainName[top.chain])}</strong><small>${esc(day(top.best.ago))}</small></span><span class="price">${rm(top.best.sen)}</span></div>
      <div class="rest">${rest.slice(0, 3).map(c => `<p><span>${esc(chainName[c.chain])}</span><b>${rm(c.best.sen)}</b></p>`).join('') || `<p>${esc(T.alone)}</p>`}
      ${gap ? `<p class="save">${esc(T.less(rm(gap), chainName[chains.at(-1).chain]))}</p>` : ''}</div>
      ${addButton(it.id)}</article>`;
  }).join('');
  $('more').hidden = list.length <= S.shown;
}

const addButton = id => `<button class="add ${inBasket(id) ? 'plain' : 'solid'}" data-add="${id}">${esc(inBasket(id) ? T.remove : T.add)}</button>`;

function openItem(id) {
  const it = byId.get(id), chains = chainsFor(data, id, allow);
  if (!it || !chains.length) return;
  const most = Math.max(1, ...chains.map(c => c.best.sen));
  $('detail').innerHTML = `<div class="dhead"><div><h2 id="dname">${esc(it.label)}</h2>${malay(it)}<p>${esc(T.perChain(it.unit, place()))}</p></div><button data-close>${esc(T.close)}</button></div>
    <div class="dbody">${trend(id, chains[0].best.sen)}${chains.map(c => {
      const uc = unitCost(c.best.sen, it.pack);
      return `<details class="chain"><summary><span><b>${esc(chainName[c.chain])}</b><small>${esc(`${T.seen(tidy(c.best.store.name), day(c.best.ago))}${T.space}${T.branches(c.offers.length)}`)}</small></span><b>${rm(c.best.sen)}${uc ? `<small>${esc(uc)}</small>` : ''}</b><span class="bar"><i style="width:${c.best.sen / most * 100}%"></i></span></summary>
      ${c.offers.map(o => `<p class="branch"><span>${esc(tidy(o.store.name))}<small>${o.store.address ? `${esc(tidy(o.store.address))} · ` : ''}${mapLink(o.store)}</small></span><span><b>${rm(o.sen)}</b><small>${esc(day(o.ago))}</small></span></p>`).join('')}</details>`;
    }).join('')}
    <div class="actions">${addButton(id)}</div></div>`;
  if (!$('detail').open) $('detail').showModal();
  if ($('chart')) drawChart($('chart'), points(id), { low: T.lowLine, mid: T.midLine, title: T.history, rm });
}

// One point per two weeks, oldest first.
const points = id => past[id][0].map((low, k, all) => {
  const ago = (all.length - 1 - k) * meta.days;
  return { low, mid: past[id][1][k], when: spanText(ago + meta.days - 1, ago),
    month: show(dateAgo(ago), { month: 'short' }) };
});

function trend(id, topSen) {
  const areaV = judge(past[id]?.[0], meta?.days);
  if (!areaV) return '';
  const shownV = verdictFor(id, topSen);
  const area = stateName(curArea().name);
  return `<section class="trend"><h3>${esc(shownV ? T.verdict(shownV.kind, shownV.months) : T.history)}</h3><p>${esc(T.usually(rm(areaV.usual), rm(areaV.now), area))}</p>
    <div id="chart"></div>
    <details><summary>${esc(T.table)}</summary><div class="scroll"><table><thead><tr><th>${esc(T.period)}</th><th>${esc(T.lowLine)}</th><th>${esc(T.midLine)}</th></tr></thead>
    <tbody>${points(id).filter(p => p.low !== null).reverse().map(p => `<tr><td>${esc(p.when)}</td><td>${rm(p.low)}</td><td>${rm(p.mid)}</td></tr>`).join('')}</tbody></table></div></details></section>`;
}

function drawBasket() {
  const lines = S.basket.filter(b => byId.has(b.id));
  if (!lines.length) {
    $('view-basket').innerHTML = `<div class="empty"><h2>${esc(T.empty)}</h2><p>${esc(T.emptyHelp)}</p><a href="#prices">${esc(T.browse)}</a></div>`;
    return;
  }
  const labelCounts = new Map();
  for (const b of lines) { const l = byId.get(b.id).label; labelCounts.set(l, (labelCounts.get(l) || 0) + 1); }
  const named = it => labelCounts.get(it.label) > 1 ? `${it.label} (${it.unit})` : it.label;
  const n = lines.length, ranked = basketStores(data, lines, allow), chains = bestPerChain(ranked), pair = bestPair(ranked), top = chains[0];
  const where = s => tidy(s.name) + (s.district ? `, ${tidy(s.district)}` : '');
  const minSave = top ? Math.min(300, Math.max(100, Math.round(top.total * 0.05))) : 0;
  const helps = pair && top && (pair.found > top.found || top.total - pair.total >= minSave);
  const full = chains.filter(c => c.found === n), part = chains.filter(c => c.found < n);
  // A shorter list always looks cheaper, so show what the same items cost at the top store.
  const row = c => {
    const lost = lines.filter((_, i) => c.line[i] === null).map(b => named(byId.get(b.id)));
    const same = c !== top && c.line.every((x, i) => x === null || top.line[i] !== null) ? c.line.reduce((t, x, i) => x === null ? t : t + top.line[i], 0) : null;
    return `<p class="row"><span>${esc(chainName[c.store.chain])}<small>${esc(where(c.store))}</small>${lost.length ? `<small class="short">${esc(T.lost(lost))}</small>${same === null ? '' : `<small>${esc(T.same(c.found, chainName[top.store.chain], rm(same)))}</small>`}` : ''}</span><b>${rm(c.total)}${lost.length ? `<small>${esc(T.count(c.found, n))}</small>` : ''}</b></p>`;
  };
  const line = b => {
    const it = byId.get(b.id), here = chainsFor(data, b.id, allow)[0], itemLabel = named(it);
    return `<div class="line"><span>${esc(it.label)}${malay(it)}<small>${esc(it.unit)} · ${esc(here ? T.from(rm(here.best.sen), chainName[here.chain]) : T.noPrice(place()))}</small></span>
      <span class="qty"><button data-less="${b.id}" aria-label="${esc(T.oneLess(itemLabel))}">−</button><output>${b.qty}</output><button data-plus="${b.id}" aria-label="${esc(T.oneMore(itemLabel))}">+</button></span></div>`;
  };
  const verdict = () => top.found < n ? T.partial(top.found, n) : full.length === 1 ? T.only(n) : full.filter(c => c.total === top.total).length > 1 ? T.tied(n) : T.cheapest(n);
  const stopList = (stop, picks) => {
    const sub = picks.reduce((t, p) => t + p.sen, 0);
    return `<div class="stop"><h4>${esc(T.buyAt(where(stop.store), rm(sub)))} · ${mapLink(stop.store)}</h4><ul>${picks.map(p => {
      const b = lines[p.index], it = byId.get(b.id);
      return `<li><span>${esc(named(it))}${b.qty > 1 ? ` × ${b.qty}` : ''}</span><b>${rm(p.sen)}</b></li>`;
    }).join('')}</ul></div>`;
  };
  const two = () => { const wider = pair.found > top.found;
    return `<div class="two"><h3>${esc(wider ? T.twoCover(pair.found, n, rm(pair.total)) : T.twoSave(rm(top.total - pair.total)))}</h3>
      <p>${esc([T.twoHow(where(pair.a.store), where(pair.b.store)), wider ? '' : T.total(rm(pair.total)), S.district || pair.sameDistrict ? '' : T.near].filter(Boolean).join(T.space))}</p>
      <div class="split">${stopList(pair.a, pair.splitA)}${stopList(pair.b, pair.splitB)}</div></div>`; };
  $('view-basket').innerHTML = `<div class="cols"><div><h2>${esc(T.yours)}</h2>${lines.map(line).join('')}
    <div class="actions"><button class="solid" data-share>${esc(T.share)}</button><button class="plain" data-clear>${esc(T.clear)}</button><span id="shared" role="status" class="note"></span></div></div>
    <div>${top ? `<div class="win"><h2>${esc(chainName[top.store.chain])}</h2><p class="price">${rm(top.total)}</p><p>${esc(where(top.store))} · ${mapLink(top.store)}</p><p>${esc(verdict())}</p></div>
      ${helps ? two() : ''}
      ${full.length ? `<h3>${esc(T.full)}</h3>${full.map(row).join('')}` : ''}
      ${part.length ? `<h3 class="gap">${esc(T.part)}</h3>${part.map(row).join('')}` : ''}`
    : `<p>${esc(T.nowhere(place()))}</p>`}</div></div>`;
}

async function shareBasket() {
  const lines = S.basket.filter(b => byId.has(b.id));
  const url = `${location.origin}${location.pathname}${encodeShare({ state: S.state, district: S.district, basket: lines })}#basket`;
  const note = $('shared');
  try {
    if (navigator.share) { await navigator.share({ title: T.shareTitle, url }); return; }
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); if (note) note.textContent = T.copied; return; }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  prompt(T.share, url);
}

function change(id, by) {
  const line = inBasket(id);
  if (line) line.qty += by; else if (by > 0) S.basket.push({ id, qty: by });
  S.basket = S.basket.filter(b => b.qty > 0);
  save(); draw();
}

const ACTIONS = ['lang', 'open', 'close', 'add', 'plus', 'less', 'clear', 'share'];
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) { if (e.target === $('detail')) $('detail').close(); return; }
  const d = b.dataset, was = ACTIONS.find(k => k in d), id = was ? Number(d[was]) : 0;
  if (was === 'lang') {
    S.lang = d.lang; save(); useLanguage();
    if (meta) { nameThings(); if (data) { drawDistricts(); drawChains(); draw(); if ($('detail').open) { const openId = Number($('detail').querySelector('[data-add]')?.dataset.add); if (openId) openItem(openId); } } }
  } else if (was === 'open') openItem(id);
  else if (was === 'close') $('detail').close();
  else if (was === 'add') {
    change(id, inBasket(id) ? -inBasket(id).qty : 1);
    if ($('detail').open) {
      const mBtn = $('detail').querySelector(`[data-add="${id}"]`);
      if (mBtn) { mBtn.className = `add ${inBasket(id) ? 'plain' : 'solid'}`; mBtn.textContent = inBasket(id) ? T.remove : T.add; }
    }
  } else if (was === 'plus' || was === 'less') change(id, was === 'plus' ? 1 : -1);
  else if (was === 'share') shareBasket();
  else if (was === 'clear') { S.basket = []; save(); draw(); }
  else if (b.id === 'more') { S.shown += PAGE; draw(); }
  // The list was redrawn, so put keyboard focus back where it was (or on a sensible neighbour if removed).
  if (['add', 'plus', 'less'].includes(was)) {
    const scope = $('detail').open ? $('detail') : document;
    (scope.querySelector(`[data-${was}="${id}"]`) || $('view-basket').querySelector('[data-less], [data-clear], a'))?.focus();
  }
});
$('detail').addEventListener('close', closeChart);
$('state').addEventListener('change', e => { S.state = e.target.value; S.district = ''; S.shown = PAGE; save(); loadState(); });
$('district').addEventListener('change', e => { S.district = e.target.value; S.shown = PAGE; save(); if (data) { drawChains(); draw(); } });
$('chains').addEventListener('change', e => { e.target.checked ? S.off.delete(e.target.value) : S.off.add(e.target.value);
  save(); const id = e.target.id; drawChains(); draw(); $(id)?.focus(); });
for (const id of ['q', 'sort', 'category']) $(id).addEventListener('input', () => { S.shown = PAGE; draw(); });
$('deals').addEventListener('change', () => { S.shown = PAGE; draw(); });
addEventListener('hashchange', () => { draw(); scrollTo(0, 0); });

function renderError() {
  const msg = T[errorKey];
  $('tags').innerHTML = '';
  $('more').hidden = true;
  $('status').textContent = msg;
  if (location.hash === '#basket') $('view-basket').innerHTML = `<p role="status">${esc(msg)}</p>`;
}

function fail(err) {
  console.error(err);
  errorKey = meta ? 'failed' : 'noData';
  renderError();
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

useLanguage();
try {
  let rows, names;
  [meta, rows, names] = await Promise.all([json('data/meta.json'), json('data/items.json'), json('names.json')]);
  items = rows.map(([id, name, pack, group, category]) => {
    const c = category || group || '', n = names[id];
    const groups = [c, ...(Object.hasOwn(CATEGORY, c) ? CATEGORY[c] : [])];
    return { id, ms: tidy(name), names: n, pack, category: c, groups, text: [name, ...(n || []), pack, unitText(pack, 'en'), unitText(pack, 'zh'), ...groups].join(' ') };
  });
  byId = new Map(items.map(i => [i.id, i]));
  const shared = decodeShare(location.search);
  if (shared) {
    if (shared.state && meta.states.some(s => s.slug === shared.state)) { S.state = shared.state; S.district = shared.district || ''; }
    if (shared.basket?.length) S.basket = shared.basket;
    const hash = location.hash || (shared.basket?.length ? '#basket' : '');
    history.replaceState(null, '', location.pathname + hash);
    if (hash && location.hash !== hash) location.hash = hash;
  }
  const kept = S.basket.filter(b => byId.has(b.id));
  if (kept.length !== S.basket.length || shared) { S.basket = kept; save(); }
  chainName = Object.fromEntries(meta.chains.map(c => [c.id, c.name]));
  if (!meta.states.some(s => s.slug === S.state)) S.state = (meta.states.find(s => s.area) || meta.states[0]).slug;
  nameThings();
  await loadState();
} catch (err) { fail(err); }
