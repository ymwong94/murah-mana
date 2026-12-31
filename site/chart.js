// A small line chart: the lowest and the typical price over time, on one scale.
// Point at it, touch it, or focus it and use the arrow keys to read each two weeks.
const NS = 'http://www.w3.org/2000/svg';
const add = (to, tag, attrs, text) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  return to.appendChild(e);
};

// Round price steps that fit the range.
export function ticks(min, max) {
  const step = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find(s => (max - min) / s <= 3) || 20000;
  const from = Math.max(0, Math.floor(min / step) * step), out = [];
  for (let v = from; v < max + step; v += step) out.push(v);
  return out.length > 1 ? out : [from, from + step];
}

let watch;
export const closeChart = () => { watch?.disconnect(); watch = null; };

export function drawChart(box, data, { low, mid, title, rm }) {
  closeChart();
  box.tabIndex = 0;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', title);
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'status');
  tip.hidden = true;
  box.replaceChildren(tip);
  let at = null, width = 0;
  const H = 190, top = 10, bottom = 26, right = 74, left = 66;
  const knownIdx = data.map((d, i) => d.low === null ? -1 : i).filter(i => i >= 0);

  const draw = () => {
    const W = box.clientWidth;
    if (W < left + right + 20 || !knownIdx.length) return;
    width = W;
    const known = knownIdx.map(i => data[i]), values = known.flatMap(d => [d.low, d.mid]);
    const marks = ticks(Math.min(...values), Math.max(...values)), lo = marks[0], hi = marks.at(-1);
    const span = Math.max(1, data.length - 1), plotW = W - left - right;
    const x = i => left + plotW * i / span, y = v => top + (H - top - bottom) * (1 - (v - lo) / (hi - lo));
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('aria-hidden', 'true');
    for (const v of marks) {
      add(svg, 'line', { class: 'grid', x1: left, x2: W - right, y1: y(v), y2: y(v) });
      add(svg, 'text', { x: left - 8, y: y(v) + 4, 'text-anchor': 'end' }, rm(v));
    }
    let lastLabel = -99;
    data.forEach((d, i) => {
      if ((i === 0 || data[i - 1].month !== d.month) && x(i) - lastLabel > 62 && x(i) < W - right + 4) {
        add(svg, 'text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, d.month);
        lastLabel = x(i);
      }
    });
    for (const key of ['mid', 'low']) {
      let path = '', last = -99;
      data.forEach((d, i) => {
        if (d[key] === null) return;
        // Packaged items are often checked monthly, leaving one or two blank stretches between readings.
        const join = i - last <= 3;
        path += `${join ? 'L' : 'M'}${x(i)} ${y(d[key])}`;
        const next = data.slice(i + 1, i + 4).some(p => p[key] !== null);
        if (!join && !next) add(svg, 'circle', { class: `dot-${key}`, cx: x(i), cy: y(d[key]), r: 4 });
        last = i;
      });
      add(svg, 'path', { class: key, d: path });
    }
    // Names sit at the line ends, pushed apart and kept inside the chart if they would touch or clip.
    const end = knownIdx.at(-1), a = y(data[end].low), b = y(data[end].mid);
    const minGap = 15, minY = 12, maxY = H - bottom + 4;
    let yMid = b + 4, yLow = a + 4;
    if (yLow - yMid < minGap) { const c = (yLow + yMid) / 2; yMid = c - minGap / 2; yLow = c + minGap / 2; }
    if (yMid < minY) { yMid = minY; yLow = Math.max(yLow, yMid + minGap); }
    if (yLow > maxY) { yLow = maxY; yMid = Math.min(yMid, yLow - minGap); }
    add(svg, 'text', { class: 'name', x: W - right + 10, y: yLow }, low);
    add(svg, 'text', { x: W - right + 10, y: yMid }, mid);
    add(svg, 'circle', { class: 'dot-mid', cx: x(end), cy: b, r: 4 });
    add(svg, 'circle', { class: 'dot-low', cx: x(end), cy: a, r: 5 });

    if (at !== null) {
      const d = data[at];
      add(svg, 'line', { class: 'hair', x1: x(at), x2: x(at), y1: top, y2: H - bottom });
      for (const key of ['mid', 'low']) add(svg, 'circle', { class: `dot-${key}`, cx: x(at), cy: y(d[key]), r: 5 });
    }
    box.querySelector('svg')?.remove();
    box.prepend(svg);

    if (at === null) { tip.hidden = true; tip.replaceChildren(); return; }
    const d = data[at];
    tip.replaceChildren();
    for (const [value, name] of [[rm(d.low), low], [rm(d.mid), mid], ['', d.when]]) {
      const line = tip.appendChild(document.createElement('div'));
      if (value) line.appendChild(document.createElement('b')).textContent = value;
      line.append(name);
    }
    tip.hidden = false;
    const room = x(at) + 12 + tip.offsetWidth <= W;
    tip.style.left = `${room ? x(at) + 12 : Math.max(0, x(at) - 12 - tip.offsetWidth)}px`;
  };

  const go = i => { if (i !== at) { at = i; draw(); } };
  box.onpointermove = box.onpointerdown = e => {
    if (width <= left + right || !knownIdx.length) return;
    const want = (e.clientX - box.getBoundingClientRect().left - left) / (width - left - right) * Math.max(1, data.length - 1);
    go(knownIdx.reduce((best, i) => Math.abs(i - want) < Math.abs(best - want) ? i : best));
  };
  box.onpointerleave = e => { if (e.pointerType === 'mouse') go(null); };
  box.onpointercancel = () => go(null);
  box.onblur = () => go(null);
  box.onkeydown = e => {
    if (e.key === 'Escape' && at !== null) { e.stopPropagation(); go(null); return; }
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || !knownIdx.length) return;
    e.preventDefault();
    go(knownIdx[at === null ? knownIdx.length - 1 : Math.min(knownIdx.length - 1, Math.max(0, knownIdx.indexOf(at) + step))]);
  };
  watch = new ResizeObserver(() => { if (!box.isConnected) closeChart(); else if (box.clientWidth !== width) draw(); });
  watch.observe(box);
  draw();
}
