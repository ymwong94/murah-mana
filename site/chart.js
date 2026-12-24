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
export function drawChart(box, data, { low, mid, title, rm }) {
  watch?.disconnect();
  box.tabIndex = 0;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', title);
  let at = null, width = 0;

  const draw = () => {
    const H = 190, W = box.clientWidth, top = 10, bottom = 26, right = 74, left = 58;
    if (!W) return;
    width = W;
    const known = data.filter(d => d.low !== null), values = known.flatMap(d => [d.low, d.mid]);
    const marks = ticks(Math.min(...values), Math.max(...values)), lo = marks[0], hi = marks.at(-1);
    const x = i => left + (W - left - right) * i / (data.length - 1), y = v => top + (H - top - bottom) * (1 - (v - lo) / (hi - lo));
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
      let path = '', open = false;
      data.forEach((d, i) => {
        if (d[key] === null) { open = false; return; }
        path += `${open ? 'L' : 'M'}${x(i)} ${y(d[key])}`;
        const alone = !open && (i === data.length - 1 || data[i + 1][key] === null);
        if (alone) add(svg, 'circle', { class: `dot-${key}`, cx: x(i), cy: y(d[key]), r: 4 });
        open = true;
      });
      add(svg, 'path', { class: key, d: path });
    }
    // Names sit at the line ends, pushed apart if they would touch.
    const end = data.length - 1, a = y(data[end].low), b = y(data[end].mid), push = Math.max(0, 16 - (a - b)) / 2;
    add(svg, 'text', { class: 'name', x: W - right + 10, y: Math.min(a + push, H - bottom) + 4 }, low);
    add(svg, 'text', { x: W - right + 10, y: b - push + 4 }, mid);
    add(svg, 'circle', { class: 'dot-mid', cx: x(end), cy: b, r: 4 });
    add(svg, 'circle', { class: 'dot-low', cx: x(end), cy: a, r: 5 });
    box.replaceChildren(svg);

    if (at === null) return;
    const d = data[at];
    add(svg, 'line', { class: 'hair', x1: x(at), x2: x(at), y1: top, y2: H - bottom });
    for (const key of ['mid', 'low']) add(svg, 'circle', { class: `dot-${key}`, cx: x(at), cy: y(d[key]), r: 5 });
    const tip = box.appendChild(document.createElement('div'));
    tip.className = 'tip';
    tip.setAttribute('role', 'status');
    for (const [value, name] of [[rm(d.low), low], [rm(d.mid), mid], ['', `${d.when} ${d.year}`]]) {
      const line = tip.appendChild(document.createElement('div'));
      if (value) line.appendChild(document.createElement('b')).textContent = value;
      line.append(name);
    }
    const room = x(at) + 12 + tip.offsetWidth <= W;
    tip.style.left = `${room ? x(at) + 12 : Math.max(0, x(at) - 12 - tip.offsetWidth)}px`;
  };

  const known = data.map((d, i) => d.low === null ? -1 : i).filter(i => i >= 0);
  const go = i => { if (i !== at) { at = i; draw(); } };
  box.onpointermove = box.onpointerdown = e => {
    const want = (e.clientX - box.getBoundingClientRect().left - 58) / (width - 132) * (data.length - 1);
    go(known.reduce((best, i) => Math.abs(i - want) < Math.abs(best - want) ? i : best));
  };
  box.onpointerleave = e => { if (e.pointerType === 'mouse') go(null); };
  box.onblur = () => go(null);
  box.onkeydown = e => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    go(known[at === null ? known.length - 1 : Math.min(known.length - 1, Math.max(0, known.indexOf(at) + step))]);
  };
  watch = new ResizeObserver(() => { if (box.clientWidth !== width) draw(); });
  watch.observe(box);
  draw();
}
