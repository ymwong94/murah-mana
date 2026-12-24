import { CATEGORY, search, chainsFor, basketStores, bestPerChain, bestPair, rm, tidy } from './logic.js';

const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const saved = (() => { try { return JSON.parse(localStorage.getItem('murah-mana')) || {}; } catch { return {}; } })();
const S = { state: saved.state, district: saved.district || '', off: new Set(Array.isArray(saved.off) ? saved.off : []),
  basket: Array.isArray(saved.basket) ? saved.basket.filter(b => b && b.id && b.qty > 0) : [], shown: 60 };
const PAGE = 60;
let meta, items, data, byId, chainName, loading = 0;

const save = () => { try { localStorage.setItem('murah-mana', JSON.stringify({ state: S.state, district: S.district, off: [...S.off], basket: S.basket })); } catch { /* private mode */ } };
const allow = s => !S.off.has(s.chain) && (!S.district || s.district === S.district);
const day = ago => { const d = new Date(`${meta.updated}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ago);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };
const inBasket = id => S.basket.find(b => b.id === id);
const place = () => S.district ? tidy(S.district) : S.state && meta.states.find(s => s.slug === S.state).name;

async function json(name) {
  const r = await fetch(`data/${name}`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.json();
}

async function loadState() {
  const mine = ++loading;
  $('status').textContent = 'Loading prices…';
  const raw = await json(`state-${S.state}.json`);
  if (mine !== loading) return;
  data = { prices: raw.prices, stores: raw.stores.map(([id, chain, name, address, district]) => ({ id, chain, name, address, district })) };
  const info = meta.states.find(s => s.slug === S.state);
  if (!info.districts.includes(S.district)) S.district = '';
  $('district').innerHTML = `<option value="">All of ${esc(info.name)}</option>` + info.districts.map(d => `<option value="${esc(d)}">${esc(tidy(d))}</option>`).join('');
  $('district').value = S.district;
  drawChains();
  draw();
}

function drawChains() {
  const here = meta.chains.filter(c => data.stores.some(s => s.chain === c.id && (!S.district || s.district === S.district)));
  $('chains').innerHTML = here.map(c => `<label for="c-${esc(c.id)}"><input type="checkbox" id="c-${esc(c.id)}" value="${esc(c.id)}"${S.off.has(c.id) ? '' : ' checked'}>${esc(c.name)}</label>`).join('');
  const on = here.filter(c => !S.off.has(c.id)).length;
  $('chainsum').textContent = on === here.length ? `Comparing ${plural(on, 'supermarket chain')} here` : `Comparing ${on} of ${plural(here.length, 'supermarket chain')}`;
}

function draw() {
  const basket = location.hash === '#basket';
  $('view-prices').hidden = basket;
  $('view-basket').hidden = !basket;
  document.querySelectorAll('.only-prices').forEach(e => { e.hidden = basket; });
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === (basket ? '#basket' : '#prices') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('count').textContent = S.basket.length;
  if (!data) return;
  basket ? drawBasket() : drawPrices();
}

function drawPrices() {
  const cat = $('category').value;
  const list = search(cat ? items.filter(i => i.category === cat) : items, $('q').value)
    .map(it => ({ it, chains: chainsFor(data, it.id, allow) })).filter(x => x.chains.length);
  const gap = x => x.chains.at(-1).best.sen - x.chains[0].best.sen;
  if ($('sort').value === 'gap') list.sort((a, b) => gap(b) - gap(a));
  if ($('sort').value === 'chains') list.sort((a, b) => b.chains.length - a.chains.length);
  $('status').textContent = list.length ? `${plural(list.length, 'item')} with prices in ${place()}` : `Nothing found in ${place()}. Try another word, district or category, or turn more supermarkets on.`;
  $('tags').innerHTML = list.slice(0, S.shown).map(({ it, chains }) => {
    const [top, ...rest] = chains, save = gap({ chains });
    return `<article class="tag"><div><h3><button data-open="${it.id}">${esc(it.label)}</button></h3><span class="unit">${esc(it.unit)}</span></div>
      <div class="best"><span><strong>${esc(chainName[top.chain])}</strong><small>${esc(day(top.best.ago))}</small></span><span class="price">${rm(top.best.sen)}</span></div>
      <div class="rest">${rest.slice(0, 3).map(c => `<p><span>${esc(chainName[c.chain])}</span><b>${rm(c.best.sen)}</b></p>`).join('') || '<p>No other chain has a recent price.</p>'}
      ${save ? `<p class="save">${rm(save)} less than ${esc(chainName[chains.at(-1).chain])}</p>` : ''}</div>
      ${addButton(it.id)}</article>`;
  }).join('');
  $('more').hidden = list.length <= S.shown;
}

const addButton = id => `<button class="add ${inBasket(id) ? 'plain' : 'solid'}" data-add="${id}">${inBasket(id) ? 'In basket, remove' : 'Add to basket'}</button>`;

function openItem(id) {
  const it = byId.get(id), chains = chainsFor(data, id, allow), most = Math.max(...chains.map(c => c.best.sen));
  $('detail').innerHTML = `<div class="dhead"><div><h2 id="dname">${esc(it.label)}</h2><p>${esc(it.unit)}, lowest price per chain in ${esc(place())}</p></div><button data-close>Close</button></div>
    <div class="dbody">${chains.map(c => `<details class="chain"><summary><span><b>${esc(chainName[c.chain])}</b><small>${esc(tidy(c.best.store.name))}, ${esc(day(c.best.ago))}. ${c.offers.length > 1 ? `See ${c.offers.length} branches` : 'See branch'}</small></span><b>${rm(c.best.sen)}</b><span class="bar"><i style="width:${c.best.sen / most * 100}%"></i></span></summary>
      ${c.offers.map(o => `<p class="branch"><span>${esc(tidy(o.store.name))}<small>${esc(tidy(o.store.address))}</small></span><span><b>${rm(o.sen)}</b><small>${esc(day(o.ago))}</small></span></p>`).join('')}</details>`).join('')}
    <div class="actions">${addButton(id)}</div></div>`;
  if (!$('detail').open) $('detail').showModal();
}

function drawBasket() {
  const lines = S.basket.filter(b => byId.has(b.id));
  if (!lines.length) {
    $('view-basket').innerHTML = '<div class="empty"><h2>Your basket is empty</h2><p>Add the groceries you buy, and this page works out which store is cheapest for all of them together.</p><a href="#prices">Browse prices</a></div>';
    return;
  }
  const n = lines.length, ranked = basketStores(data, lines, allow), chains = bestPerChain(ranked), pair = bestPair(ranked), top = chains[0];
  const where = s => `${esc(tidy(s.name))}${s.district ? `, ${esc(tidy(s.district))}` : ''}`;
  const helps = pair && (pair.found > top.found || pair.total < top.total);
  const full = chains.filter(c => c.found === n), part = chains.filter(c => c.found < n);
  // A shorter list always looks cheaper, so show what the same items cost at the top store.
  const row = c => {
    const lost = lines.filter((_, i) => c.line[i] === null).map(b => esc(byId.get(b.id).label));
    const same = c !== top && c.line.every((x, i) => x === null || top.line[i] !== null) ? c.line.reduce((t, x, i) => x === null ? t : t + top.line[i], 0) : null;
    return `<p class="row"><span>${esc(chainName[c.store.chain])}<small>${where(c.store)}</small>${lost.length ? `<small class="short">No price for ${lost.join(', ')}</small>${same === null ? '' : `<small>The same ${plural(c.found, 'item')} at ${esc(chainName[top.store.chain])}: ${rm(same)}</small>`}` : ''}</span><b>${rm(c.total)}${lost.length ? `<small>${c.found} of ${n} items</small>` : ''}</b></p>`;
  };
  $('view-basket').innerHTML = `<div class="cols"><div><h2>Your basket</h2>
    ${lines.map(b => { const it = byId.get(b.id), here = chainsFor(data, b.id, allow)[0];
      return `<div class="line"><span>${esc(it.label)}<small>${esc(it.unit)}. ${here ? `From ${rm(here.best.sen)} at ${esc(chainName[here.chain])}` : `No recent price in ${esc(place())}`}</small></span>
        <span class="qty"><button data-less="${b.id}" aria-label="One less ${esc(it.label)}">−</button><output>${b.qty}</output><button data-plus="${b.id}" aria-label="One more ${esc(it.label)}">+</button></span></div>`; }).join('')}
    <div class="actions"><button class="plain" data-clear>Empty basket</button></div></div>
    <div>${top ? `<div class="win"><h2>${esc(chainName[top.store.chain])}</h2><p class="price">${rm(top.total)}</p><p>${where(top.store)}</p><p>${top.found === n ? `${ranked.filter(r => r.found === n).length > 1 ? 'Cheapest' : 'The only'} store with a price for ${n === 1 ? 'your item' : `all ${n} items`}` : `Has prices for ${top.found} of your ${n} items. No store has them all.`}</p></div>
      ${helps ? `<div class="two"><h3>${pair.found > top.found ? `Two stops cover ${pair.found} of ${n} items for ${rm(pair.total)}` : `Two stops would save ${rm(top.total - pair.total)}`}</h3><p>${where(pair.a.store)} and ${where(pair.b.store)}, buying each item where it is cheaper${pair.found > top.found ? '' : `. Total ${rm(pair.total)}`}.${S.district ? '' : ' Pick a district to keep both stops close.'}</p></div>` : ''}
      ${full.length ? `<h3>Has every item</h3>${full.map(row).join('')}` : ''}
      ${part.length ? `<h3 class="gap">Missing some items</h3>${part.map(row).join('')}` : ''}`
    : `<p>No supermarket in ${esc(place())} has a recent price for these items.</p>`}</div></div>`;
}

function change(id, by) {
  const line = inBasket(id);
  if (line) line.qty += by; else S.basket.push({ id, qty: 1 });
  S.basket = S.basket.filter(b => b.qty > 0);
  save(); draw();
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) { if (e.target === $('detail')) $('detail').close(); return; }
  const d = b.dataset, was = Object.keys(d)[0], id = Number(d[was]);
  if (was === 'open') openItem(id);
  else if (was === 'close') $('detail').close();
  else if (was === 'add') { change(id, inBasket(id) ? -inBasket(id).qty : 1); if ($('detail').open) openItem(id); }
  else if (was === 'plus' || was === 'less') change(id, was === 'plus' ? 1 : -1);
  else if (was === 'clear') { S.basket = []; save(); draw(); }
  else if (b.id === 'more') { S.shown += PAGE; draw(); }
  // The list was redrawn, so put keyboard focus back where it was.
  if (['add', 'plus', 'less'].includes(was)) ($('detail').open ? $('detail') : document).querySelector(`[data-${was}="${id}"]`)?.focus();
});
$('state').addEventListener('change', e => { S.state = e.target.value; S.district = ''; S.shown = PAGE; save(); loadState().catch(fail); });
$('district').addEventListener('change', e => { S.district = e.target.value; S.shown = PAGE; save(); drawChains(); draw(); });
$('chains').addEventListener('change', e => { e.target.checked ? S.off.delete(e.target.value) : S.off.add(e.target.value);
  save(); const id = e.target.id; drawChains(); draw(); $(id).focus(); });
for (const id of ['q', 'sort', 'category']) $(id).addEventListener('input', () => { S.shown = PAGE; draw(); });
addEventListener('hashchange', () => { draw(); scrollTo(0, 0); });

function fail(err) {
  console.error(err);
  $('tags').innerHTML = '';
  $('status').textContent = meta ? 'These prices did not load. Check your connection and reload the page.' : 'There is no price data here yet. Run "python etl/build_data.py" to fetch it.';
}

try {
  let rows;
  [meta, rows] = await Promise.all([json('meta.json'), json('items.json')]);
  items = rows.map(([id, name, unit, group, category]) => ({ id, name, label: tidy(name), unit: (unit || '').toLowerCase(), category: category || group || 'Other' }));
  byId = new Map(items.map(i => [i.id, i]));
  chainName = Object.fromEntries(meta.chains.map(c => [c.id, c.name]));
  $('source').textContent = `Prices seen from ${day(meta.days - 1)} to ${day(0)} ${meta.updated.slice(0, 4)}, at ${plural(meta.chains.reduce((n, c) => n + c.stores, 0), 'branch', 'branches')} of ${plural(meta.chains.length, 'supermarket chain')}.`;
  $('state').innerHTML = meta.states.map(s => `<option value="${esc(s.slug)}">${esc(s.name)}</option>`).join('');
  if (!meta.states.some(s => s.slug === S.state)) S.state = (meta.states.find(s => s.slug === 'selangor') || meta.states[0]).slug;
  $('state').value = S.state;
  const label = c => Object.hasOwn(CATEGORY, c) ? CATEGORY[c] : tidy(c);
  $('category').innerHTML = '<option value="">All categories</option>' + [...new Set(items.map(i => i.category))].sort((a, b) => label(a).localeCompare(label(b)))
    .map(c => `<option value="${esc(c)}">${esc(label(c))}</option>`).join('');
  await loadState();
} catch (err) { fail(err); }
