/* How expensive is a broken search bar? (tools/build_searchbar.py): four charts drawn at the screen's width, and the calculator.
   Numbers: motdang.net's request log (Analytics Engine traffic_eye) and the Cloudflare invoices, read 4 December 2026. */
{
const $ = (id) => document.getElementById(id);
const usd = (x, d) => { if (!isFinite(x)) return '—'; d = d ?? (Math.abs(x) < 10 ? 2 : 0);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d }).format(x); };
const fmt = (x) => Math.round(x).toLocaleString('en-US');
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
const barPath = (x, y, w, h, r = 4) => { r = Math.min(r, h, w / 2); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
const hbarPath = (x, y, w, h, r = 4) => { r = Math.min(r, w, h / 2); return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`; };
function hover(svg, node, html) {
  const fig = svg.closest('figure'); let t = fig.querySelector('.sb-tip');
  if (!t) { t = document.createElement('div'); t.className = 'sb-tip'; fig.appendChild(t); }
  node.addEventListener('pointermove', (e) => { t.innerHTML = html; t.style.opacity = 1; const r = fig.getBoundingClientRect();
    let x = e.clientX - r.left + 12; const y = e.clientY - r.top - 12 - t.offsetHeight; if (x + t.offsetWidth > r.width) x = r.width - t.offsetWidth - 4;
    t.style.left = Math.max(0, x) + 'px'; t.style.top = Math.max(0, y) + 'px'; });
  node.addEventListener('pointerleave', () => { t.style.opacity = 0; });
}
function table(id, head, rows) { $(id).innerHTML = '<thead><tr>' + head.map((h) => `<th>${h}</th>`).join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody>'; }
function sized(svg, H, draw) { const go = () => { const W = Math.max(300, Math.round(svg.clientWidth || 600)); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren(); draw(W, W < 520); }; const ro = new ResizeObserver(go); ro.observe(svg); go(); }

/* 1. the bill by month */
const BILL = [['September', 'Sep', 16.24], ['October', 'Oct', 199.72], ['November', 'Nov', 862.89], ['1–4 December', '1–4 Dec', 89.96]];
sized($('cBill'), 280, (W, small) => {
  const svg = $('cBill'), H = 280, L = small ? 46 : 56, R = 6, T = 22, B = 30, cw = W - L - R, ch = H - T - B, top = 1000;
  const y = (v) => T + ch - v / top * ch;
  for (let v = 0; v <= top; v += 250) { svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'var(--faint)' })); svg.append(el('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, '$' + v.toLocaleString('en-US'))); }
  const slot = cw / BILL.length, bw = Math.min(96, slot * .6);
  BILL.forEach(([m, short, v], i) => { const x = L + slot * i + (slot - bw) / 2;
    svg.append(el('path', { d: barPath(x, y(v), bw, y(0) - y(v)), fill: i === 2 ? 'var(--sig)' : 'var(--fg)' }));
    svg.append(el('text', { x: x + bw / 2, y: y(v) - 7, 'text-anchor': 'middle', class: 'lab' }, usd(v, 0)));
    svg.append(el('text', { x: x + bw / 2, y: H - 9, 'text-anchor': 'middle' }, small ? short : m));
    const hit = el('rect', { x: L + slot * i, y: T, width: slot, height: ch, class: 'hit' }); svg.append(hit);
    hover(svg, hit, `<b>${m}</b><br>${usd(v, 2)} for search reads`); });
});
table('tBill', ['Month', 'US$'], BILL.map(([m, , v]) => [m, usd(v, 2)]));

/* 2. searches a week, stacked by who */
const SER = [['GPTBot', '--s1'], ['Amazonbot', '--s2'], ['Other bots', '--s3']];
const WEEKS = [['20 Sep', 0, 21, 127, 256], ['27 Sep', 0, 2, 605, 106], ['4 Oct', 0, 0, 346, 59], ['11 Oct', 0, 0, 3054, 37], ['18 Oct', 521145, 8413, 8773, 1465],
  ['25 Oct', 474636, 129493, 5183, 137], ['1 Nov', 497487, 134516, 4674, 14], ['8 Nov', 482130, 129296, 2216, 99], ['15 Nov', 458456, 14846, 1223, 67],
  ['22 Nov', 459754, 5263, 16888, 193], ['29 Nov', 333700, 176, 16554, 67]];
$('lWeek').innerHTML = SER.map(([n, c]) => `<span><i style="background:var(${c})"></i>${n}</span>`).join('');
sized($('cWeek'), 320, (W, small) => {
  const svg = $('cWeek'), H = 320, L = 46, R = 6, T = 26, B = 30, cw = W - L - R, ch = H - T - B, top = 700000;
  const y = (v) => T + ch - v / top * ch;
  for (let v = 0; v <= top; v += 100000) { svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'var(--faint)' })); svg.append(el('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, v ? (v / 1000) + 'k' : '0')); }
  const slot = cw / WEEKS.length, bw = Math.min(42, slot * .68), labelled = (i) => (small ? [0, 4, 7, 10].includes(i) : i % 2 === 0);
  WEEKS.forEach((r, i) => { const x = L + slot * i + (slot - bw) / 2; let acc = 0; const vals = [r[1], r[2], r[3]];
    const last = vals.map((v, k) => (v > 0 ? k : -1)).filter((k) => k >= 0).pop();
    vals.forEach((v, k) => { if (!v) return; const y0 = y(acc), y1 = y(acc + v); acc += v; const h = y0 - y1 - (k ? 2 : 0); if (h <= 0) return;
      svg.append(el('path', { d: k === last ? barPath(x, y1, bw, h) : `M${x},${y1}h${bw}v${h}h${-bw}Z`, fill: `var(${SER[k][1]})` })); });
    if (labelled(i)) svg.append(el('text', { x: x + bw / 2, y: H - 9, 'text-anchor': 'middle' }, r[0]));
    const hit = el('rect', { x: L + slot * i, y: T, width: slot, height: ch, class: 'hit' }); svg.append(hit);
    hover(svg, hit, `<b>Week of ${r[0]}</b><br>GPTBot ${fmt(r[1])}<br>Amazonbot ${fmt(r[2])}<br>Other bots ${fmt(r[3])}<br>People ${fmt(r[4])}`); });
  const xi = L + slot * 4 + slot / 2; svg.append(el('line', { x1: xi, x2: xi, y1: y(625000), y2: y(560000), stroke: 'var(--mut)' }));
  svg.append(el('text', { x: xi + (small ? -4 : -6), y: y(640000), 'text-anchor': small ? 'start' : 'end', class: 'lab' }, small ? '18 Oct: GPTBot' : '18 Oct: GPTBot arrives'));
});
table('tWeek', ['Week of', 'GPTBot', 'Amazonbot', 'Other bots', 'People'], WEEKS.map((r) => [r[0], ...r.slice(1).map(fmt)]));

/* 3. the crawl trap: one page, six links each, four steps */
sized($('cTrap'), 250, (W) => {
  const svg = $('cTrap'), H = 200, T = 10, xs = [0.08, 0.32, 0.56, 0.8].map((f) => f * W), n = [1, 6, 36, 216], r = [8, 5.5, 2.4, 1.5], labels = ['1 page', '6', '36', '216'];
  const pos = (k) => { const m = Math.min(n[k], 36); return Array.from({ length: m }, (_, i) => T + (i + .5) * H / m); };
  n.forEach((_, k) => { const ys = pos(k);
    if (k) { const prev = pos(k - 1); ys.forEach((yy, i) => { const py = prev[Math.floor(i * prev.length / ys.length)]; svg.append(el('line', { x1: xs[k - 1], y1: py, x2: xs[k], y2: yy, stroke: 'var(--faint)' })); }); }
    ys.forEach((yy) => svg.append(el('circle', { cx: xs[k], cy: yy, r: r[k], fill: k ? 'var(--s1)' : 'var(--sig)' })));
    svg.append(el('text', { x: xs[k], y: H + 34, 'text-anchor': 'middle', class: 'lab' }, labels[k])); });
  const xe = Math.min(W - 24, xs[3] + (W - xs[3]) / 2);
  svg.append(el('text', { x: xe, y: T + H / 2 - 4, 'text-anchor': 'middle', class: 'lab' }, '1,296'));
  svg.append(el('text', { x: xe, y: T + H / 2 + 14, 'text-anchor': 'middle' }, 'and on'));
});

/* 4. who ran up the bill */
const WHO = [['GPTBot (OpenAI)', 'GPTBot', 1006, '--s1'], ['Amazonbot', 'Amazonbot', 129, '--s2'], ['Other bots', 'Other bots', 17, '--s3'], ['People', 'People', 0.5, '--mut']];
sized($('cWho'), 4 * 48 + 8, (W, small) => {
  const svg = $('cWho'), L = small ? 92 : 140, R = 84, T = 4, rowH = 48, bh = 24, cw = W - L - R, top = 1050, x = (v) => L + v / top * cw;
  svg.append(el('line', { x1: L, x2: L, y1: T, y2: T + rowH * WHO.length, stroke: 'var(--faint)' }));
  WHO.forEach(([name, short, v, c], i) => { const yy = T + i * rowH + (rowH - bh) / 2, w = Math.max(2, x(v) - L);
    svg.append(el('text', { x: L - 10, y: yy + bh / 2 + 5, 'text-anchor': 'end', class: 'lab' }, small ? short : name));
    svg.append(el('path', { d: hbarPath(L, yy, w, bh), fill: `var(${c})` }));
    svg.append(el('text', { x: L + w + 8, y: yy + bh / 2 + 5 }, v < 1 ? 'under $1' : '≈ ' + usd(v, 0)));
    const hit = el('rect', { x: 0, y: T + i * rowH, width: W, height: rowH, class: 'hit' }); svg.append(hit);
    hover(svg, hit, `<b>${name}</b><br>${v < 1 ? 'under $1' : 'about ' + usd(v, 0)}`); });
});
table('tWho', ['Who', 'Oct', 'Nov', '1–4 Dec', 'Total'], [['GPTBot', '$173', '$748', '$86', '≈ $1,006'], ['Amazonbot', '$24', '$105', '—', '≈ $129'], ['Other bots', '$3', '$10', '$4', '≈ $17'], ['People', '<$1', '<$1', '<$1', 'under $1']]);

/* the calculator */
const F = ['n', 'u', 'p', 'f', 'tm', 'wm', 'h', 'b'];
const PRESETS = {
  ours: { v: { n: 600000, u: 2200, p: 0.001, f: 25e9, tm: 1, wm: 22, h: 720, b: 50 },
    note: 'Cloudflare D1 rows read, $0.001 per million beyond 25 billion a month. About 600,000 searches a day. After the fix a search reads about 2,200 rows on average; in November it read about 48,000, roughly 29 billion rows a day.' },
  swarm: { v: { n: 600000, u: 2200, p: 0.001, f: 25e9, tm: 50, wm: 1, h: 48, b: 50 }, note: 'Same search after the fix, then 50 times the traffic from Friday night to Sunday night.' },
  loop: { v: { n: 600000, u: 2200, p: 0.001, f: 25e9, tm: 1, wm: 200, h: 10, b: 50 }, note: 'Same search, but a client retries each failed request 200 times for ten hours before anyone wakes up.' },
};
const big = (x) => { const a = Math.abs(x); if (a >= 1e12) return +(x / 1e12).toPrecision(3) + ' trillion'; if (a >= 1e9) return +(x / 1e9).toPrecision(3) + ' billion'; if (a >= 1e6) return +(x / 1e6).toPrecision(3) + ' million'; return Math.round(x).toLocaleString('en-US'); };
const dur = (hrs) => { if (hrs < 1) return Math.max(1, Math.round(hrs * 60)) + ' min'; if (hrs < 48) return +hrs.toPrecision(2) + ' h'; return +(hrs / 24).toPrecision(2) + ' days'; };
const niceMax = (v) => { const p = 10 ** Math.floor(Math.log10(v)); for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p; return v; };
const MONTH = 720; let summary = '', last = null;
const read = () => { const o = {}; for (const k of F) { const x = $(k); if (x.value.trim() === '' || !x.checkValidity()) return null; o[k] = Number(x.value); } return o; };
const fill = (v) => { for (const k of F) $(k).value = v[k]; };
const hash = (v) => F.map((k) => k + '=' + v[k]).join('&');
function calc() {
  const v = read();
  if (!v) { ['oNormal', 'oBad', 'oWhen', 'oBreak'].forEach((i) => { $(i).textContent = '—'; }); $('verdict').textContent = 'Fill in every box with a number of zero or more (hours: 720 at most).'; last = null; $('chart').replaceChildren(); summary = ''; return; }
  const { n, u, p, f, tm, wm, h, b } = v, base = n * u / 24, bad = base * tm * wm;
  const unitsAt = (t) => (t <= h ? bad * t : bad * h + base * (t - h)), cost = (U) => Math.max(0, U - f) * p / 1e6;
  const normalMonth = cost(base * MONTH), badMonth = cost(unitsAt(MONTH)), extra = badMonth - normalMonth;
  const need = b * 1e6 / (p || Infinity) + f; let when = Infinity;
  if (p > 0) { if (bad * h >= need) when = bad > 0 ? need / bad : Infinity; else if (base > 0) when = h + (need - bad * h) / base; if (when > MONTH) when = Infinity; }
  let brk = NaN; const perT = base * wm * h, rest = base * (MONTH - h); if (p > 0 && perT > 0) brk = (need - rest) / perT;
  $('oNormal').textContent = usd(normalMonth); $('sNormal').textContent = big(base * 24) + ' units a day';
  $('oBad').textContent = usd(badMonth); $('sBad').textContent = extra > 0 ? usd(extra) + ' more than normal' : 'same as normal';
  $('oWhen').textContent = when === Infinity ? '—' : dur(when); $('sWhen').textContent = when === Infinity ? 'the month ends first' : 'from the 1st of the month';
  if (isNaN(brk)) { $('oBreak').textContent = '—'; $('sBreak').textContent = 'no bad stretch to scale'; }
  else if (brk <= 0) { $('oBreak').textContent = 'already'; $('sBreak').textContent = 'a normal month alone is over budget'; }
  else if (brk < 1) { $('oBreak').textContent = Math.max(1, Math.round(brk * 100)) + '%'; $('sBreak').textContent = 'of normal traffic, at this work ×'; }
  else { $('oBreak').textContent = (brk < 10 ? +brk.toPrecision(2) : Math.round(brk).toLocaleString('en-US')) + '× traffic'; $('sBreak').textContent = 'at this work × and these hours'; }
  const over = badMonth - b;
  $('verdict').innerHTML = normalMonth > b ? 'A normal month is already <span class="hot">' + usd(normalMonth - b) + ' over</span> budget.'
    : over > 0 ? 'This month costs <span class="hot">' + usd(badMonth) + '</span>, ' + (b > 0 ? (badMonth / b >= 2 ? Math.round(badMonth / b) + ' times' : usd(over) + ' over') + ' your budget.' : 'over a zero budget.')
    : 'This month stays inside budget, ' + usd(-over) + ' to spare.';
  last = { unitsAt, cost, base, b, h, top: Math.max(badMonth, normalMonth, b) }; drawMonth();
  summary = `Cloud cost stress test\nNormal: ${big(n)} actions/day × ${big(u)} units, $${p}/M units, ${big(f)} free a month\nBad stretch: traffic ×${tm}, work ×${wm}, ${h} h until noticed\nNormal month: ${usd(normalMonth)}\nThis month: ${usd(badMonth)}\nBudget ${usd(b)}: ${when === Infinity ? 'not used up' : 'gone after ' + dur(when)}\n${location.href.split('#')[0]}#${hash(v)}`;
  history.replaceState(null, '', '#' + hash(v));
}
function drawMonth() {
  const svg = $('chart'); if (!last) return; const W = Math.max(300, Math.round(svg.clientWidth || 600)), Ht = 280, L = 62, R = 8, T = 14, B = 30, cw = W - L - R, ch = Ht - T - B;
  svg.setAttribute('viewBox', `0 0 ${W} ${Ht}`); svg.replaceChildren();
  const { unitsAt, cost, base, b, h } = last, top = niceMax(last.top * 1.05) || 1, x = (t) => L + t / MONTH * cw, y = (c) => T + ch - c / top * ch;
  const pts = (fn) => { let s = ''; for (let t = 0; t <= MONTH; t += 6) s += (t ? 'L' : 'M') + x(t).toFixed(1) + ' ' + y(fn(t)).toFixed(1); return s; };
  for (let i = 0; i <= 4; i++) { const c = top * i / 4; svg.append(el('line', { x1: L, x2: W - R, y1: y(c), y2: y(c), stroke: 'var(--faint)' })); svg.append(el('text', { x: L - 8, y: y(c) + 4, 'text-anchor': 'end' }, usd(c))); }
  for (const d of W < 520 ? [1, 15, 30] : [1, 8, 15, 22, 30]) svg.append(el('text', { x: x((d - 1) * 24 + (d === 30 ? 24 : 0)), y: Ht - 9, 'text-anchor': d === 30 ? 'end' : 'middle' }, 'day ' + d));
  if (h > 0 && h < MONTH) { svg.append(el('rect', { x: L, y: T, width: x(h) - L, height: ch, fill: 'var(--sig)', opacity: '.08' })); svg.append(el('text', { x: Math.min(x(h) + 6, W - R - 60), y: T + 14 }, 'noticed')); }
  svg.append(el('line', { x1: L, x2: W - R, y1: y(b), y2: y(b), stroke: 'var(--fg)', 'stroke-width': 2 }));
  svg.append(el('text', { x: W - R, y: y(b) - 6, 'text-anchor': 'end', class: 'lab' }, 'budget ' + usd(b)));
  svg.append(el('path', { d: pts((t) => cost(base * t)), fill: 'none', stroke: 'var(--mut)', 'stroke-width': 2, 'stroke-dasharray': '6 5' }));
  svg.append(el('path', { d: pts((t) => cost(unitsAt(t))), fill: 'none', stroke: 'var(--sig)', 'stroke-width': 2.5 }));
}
const monthRO = new ResizeObserver(drawMonth); monthRO.observe($('chart'));
const presetBtns = [...document.querySelectorAll('[data-preset]')];
function pick(name) { presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === name))); const P = PRESETS[name]; $('presetNote').textContent = P ? P.note : 'Your own numbers.'; if (P) fill(P.v); calc(); }
presetBtns.forEach((b) => b.addEventListener('click', () => pick(b.dataset.preset)));
F.forEach((k) => $(k).addEventListener('input', () => { presetBtns.forEach((b) => b.setAttribute('aria-pressed', 'false')); $('presetNote').textContent = 'Your own numbers.'; calc(); }));
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); $('copyStatus').textContent = msg; } catch { $('copyStatus').textContent = 'This browser blocked the clipboard.'; } }
$('copyLink').addEventListener('click', () => copy(location.href, 'Link copied.'));
$('copySum').addEventListener('click', () => copy(summary, 'Summary copied.'));
const boxes = [...document.querySelectorAll('.sb-checks input')];
const tally = () => { $('checkStatus').textContent = boxes.filter((x) => x.checked).length + ' of ' + boxes.length + ' ticked.'; };
boxes.forEach((x) => x.addEventListener('change', tally)); tally();
const q = new URLSearchParams(location.hash.slice(1));
if (F.every((k) => q.has(k))) { const v = {}; F.forEach((k) => { v[k] = q.get(k); }); fill(v); presetBtns.forEach((b) => b.setAttribute('aria-pressed', 'false')); $('presetNote').textContent = 'Numbers from the link.'; calc(); }
else pick('ours');
}
