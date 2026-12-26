// Wykresy SVG rysowane wyłącznie z przekazanych danych. Dotknięcie elementu pokazuje dokładną wartość.
import { esc, zl, sum, dt, wday, dLong, dMon, dShort, view, WD, clamp, pct } from './core.js';
const W = () => Math.min(innerWidth, 560) - 68;
const tick = g => view.hide ? '•••' : Math.abs(g) >= 1e6 ? (g / 1e5).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + ' tys.' : String(Math.round(g / 100));
const nice = m => { if (m <= 0) return 10000; const p = 10 ** Math.floor(Math.log10(m)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(x => x * p).find(x => x >= m); };
const wrap = (svg, tip = 'Dotknij wykresu, aby zobaczyć wartość.', leg = '') => `<div class="chart">${leg}${svg}<p class="tip" aria-live="polite">${tip}</p></div>`;
export const legend = l => `<ul class="lg">${l.map(([n, c]) => `<li><i style="background:${esc(c)}"></i>${esc(n)}</li>`).join('')}</ul>`;
const grid = (w, h, top, lo = 0) => { const y = v => h - 22 - (v - lo) / (top - lo) * (h - 34), t = [...new Set([lo, lo < 0 ? 0 : (lo + top) / 2, top])]; return { y, s: t.map(v => `<line x1="0" x2="${w}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? 'ax' : 'gr'}"/><text x="0" y="${y(v) - 4}" class="tk">${tick(v)}</text>`).join('') }; };
const rect = (x, y, w, h, c, tip, r = 4) => { h = Math.max(h, 0); r = Math.min(r, w / 2, h); return `<path d="M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y + h}z" fill="${c}" ${tip ? `data-tip="${esc(tip)}"` : ''}/>`; };
const hit = (x, w, h, tip) => `<rect x="${x}" y="0" width="${w}" height="${h}" fill="transparent" data-tip="${esc(tip)}"/>`;

/* słupki: [{l, v, on, tip}] lub grupy [{l, vs:[..]}], kolory w cs */
export function bars(d, { h = 170, cs = ['var(--c1)'], names, line } = {}) {
  const w = W(), L = 34, vs = d.map(x => x.vs || [x.v]), top = nice(Math.max(...vs.flat(), line || 0, 1)), g = grid(w, h, top), st = (w - L) / d.length, n = vs[0]?.length || 1, bw = Math.min(26, (st - 4) / n - 2), ev = Math.ceil(d.length / Math.floor((w - L) / 34));
  const b = d.map((x, i) => { const x0 = L + st * i + (st - n * (bw + 2)) / 2; return vs[i].map((v, j) => rect(x0 + j * (bw + 2), g.y(Math.max(v, 0)), bw, g.y(0) - g.y(Math.max(v, 0)), d.some(z => z.on) && !x.on && n === 1 ? 'var(--c0)' : cs[j])).join('') + (i % ev === 0 ? `<text x="${L + st * (i + .5)}" y="${h - 6}" class="tl">${esc(x.l)}</text>` : '') + hit(L + st * i, st, h, x.tip || `${x.l}: ${vs[i].map((v, j) => (names ? names[j] + ' ' : '') + zl(v, 1)).join(', ')}`); }).join('');
  return wrap(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">${g.s}${b}${line ? `<line x1="${L}" x2="${w}" y1="${g.y(line)}" y2="${g.y(line)}" class="ref"/>` : ''}</svg>`, undefined, names ? legend(names.map((x, i) => [x, cs[i]])) : '');
}
/* skumulowane: [{l, parts:[..]}], keys [[nazwa, kolor]] */
export function stacked(d, keys, h = 190) {
  const w = W(), L = 34, top = nice(Math.max(...d.map(x => sum(x.parts, v => Math.max(0, v))), 1)), g = grid(w, h, top), st = (w - L) / d.length, bw = Math.min(30, st - 6);
  return wrap(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">${g.s}${d.map((x, i) => { let a = 0; const last = x.parts.findLastIndex(v => v > 0); return x.parts.map((v, j) => { if (v <= 0) return ''; const y1 = g.y(a), y0 = g.y(a += v); return rect(L + st * i + (st - bw) / 2, y0, bw, Math.max(1, y1 - y0 - 2), keys[j][1], '', j === last ? 4 : 0); }).join('') + `<text x="${L + st * (i + .5)}" y="${h - 6}" class="tl">${esc(x.l)}</text>` + hit(L + st * i, st, h, `${x.l}: ${x.parts.map((v, j) => [v, keys[j][0]]).filter(y => y[0] > 0).sort((p, q) => q[0] - p[0]).slice(0, 4).map(([v, n]) => `${n} ${zl(v, 1)}`).join(', ')}`); }).join('')}</svg>`, undefined, legend(keys));
}
/* linie: [{pts:[{d,v}], c, n, dash}] */
export function line(ser, { h = 180, fill, fmt = dLong } = {}) {
  const w = W(), all = ser.flatMap(s => s.pts), a = all.reduce((m, p) => p.d < m ? p.d : m, all[0].d), z = all.reduce((m, p) => p.d > m ? p.d : m, a), hi = nice(Math.max(...all.map(p => p.v), 1)), mn = Math.min(...all.map(p => p.v), 0), lo = mn < 0 ? -nice(-mn) : 0, g = grid(w, h, hi, lo), R = 6, L = 34, T = Math.max(1, dt(z) - dt(a)), x = d => L + (dt(d) - dt(a)) / T * (w - L - R);
  const P = s => s.pts.map((p, i) => (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + g.y(p.v).toFixed(1)).join(''), m = ser[0].pts, st = (w - L) / m.length;
  const S = `${g.s}${fill && ser.length > 2 ? `<path d="${P(ser[1])}${ser[2].pts.slice().reverse().map(p => 'L' + x(p.d).toFixed(1) + ' ' + g.y(p.v).toFixed(1)).join('')}z" class="band"/>` : ''}${ser.map(s => `<path d="${P(s)}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="4 4"' : ''}/>`).join('')}<circle cx="${x(m.at(-1).d)}" cy="${g.y(m.at(-1).v)}" r="4" fill="${ser[0].c}" class="dot"/>`;
  return wrap(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">${S}<text x="${L}" y="${h - 6}" class="tl st">${dShort(a)}</text><text x="${w}" y="${h - 6}" class="tl en">${dShort(z)}</text>${m.map((p, i) => hit(clamp(x(p.d) - st / 2, 0, w), st + 1, h, `${fmt(p.d)}: ${ser.map(s => (s.n && ser.length > 1 ? s.n.toLowerCase() + ' ' : '') + zl((s.pts[i] || s.pts.at(-1)).v, 1)).join(', ')}`)).join('')}</svg>`, undefined, ser.length > 1 ? legend(ser.map(s => [s.n, s.c])) : '');
}
export function donut(parts, mid, sub) {
  const tot = sum(parts, p => p.v) || 1, r = 62, c = 2 * Math.PI * r; let o = 0;
  return `<div class="chart don"><svg width="168" height="168" viewBox="0 0 168 168" role="img"><g transform="rotate(-90 84 84)">${parts.map(p => { const l = p.v / tot * c, s = `<circle cx="84" cy="84" r="${r}" fill="none" stroke="${esc(p.c)}" stroke-width="20" stroke-dasharray="${Math.max(0.5, l - (parts.length > 1 ? 2 : 0))} ${c}" stroke-dashoffset="${-o}" data-tip="${esc(`${p.n}: ${zl(p.v, 1)}, ${pct(p.v / tot)}`)}"/>`; o += l; return s; }).join('')}</g><text x="84" y="84" class="dm">${mid}</text><text x="84" y="102" class="ds">${sub}</text></svg><ul class="dl">${parts.map(p => `<li><i style="background:${esc(p.c)}"></i><span>${esc(p.n)}</span><b class="num">${pct(p.v / tot)}</b></li>`).join('')}</ul></div>`;
}
/* mapa cieplna: dni w wierszach tygodni */
export function heat(map, from, to, addD) {
  const max = Math.max(...Object.values(map), 1), c = []; for (let i = 0; i < wday(from); i++) c.push('<i></i>');
  for (let d = from, n = 0; d <= to && n < 400; d = addD(d, 1), n++) { const v = Math.max(0, map[d] || 0), k = v ? Math.ceil(Math.sqrt(v / max) * 5) : 0; c.push(`<i class="h${k}" data-tip="${esc(`${dLong(d)}: ${zl(v)}`)}">${d.slice(8) === '01' && n ? esc(dMon(d)) : +d.slice(8)}</i>`); }
  return `<div class="chart"><div class="heat">${WD.map(x => `<b>${x}</b>`).join('')}${c.join('')}</div><p class="tip" aria-live="polite">Im ciemniejsze pole, tym większe wydatki. Dotknij dnia, aby zobaczyć kwotę.</p></div>`;
}
/* poziome paski z etykietami */
export const hbars = (rows, max = Math.max(...rows.map(r => r.v), 1)) => rows.map(r => `<${r.a ? 'button' : 'div'} class="hb" ${r.a || ''}><span class="hl"><span class="t">${esc(r.n)}</span><span class="num">${r.t || zl(r.v, 1)}</span></span><span class="bar"><i style="width:${clamp(r.v / max, 0, 1) * 100}%;background:${esc(r.c || 'var(--c1)')}"></i></span></${r.a ? 'button' : 'div'}>`).join('');
