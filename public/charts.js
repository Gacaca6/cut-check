import { lifters, widen, weightIn, WINDOW, dayText } from './engine.js';
import { signed, load } from './advice.js';
const P = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
const area = (top, bottom) => `M${top.join('L')}L${[...bottom].reverse().join('L')}Z`;
const nice = span => [1, 2, 5, 10, 20].find(s => span / s <= 6) || 20;

/** Change in weight across, change in strength up. The bands are real lifters, the dot is you. */
export function fan(width, r, sex) {
  const W = Math.max(280, width), H = W < 520 ? 300 : 360, L = 46, R = 14, T = 30, B = 46;
  const dw = r.weight.change, xs = dw > 5 ? [-5, 15] : dw < -2.5 ? [-15, 5] : [-10, 10];
  const at = w => widen(lifters(sex, r.level.dots, r.gap, w), r.half || 0), pts = []; for (let w = xs[0]; w <= xs[1] + 1e-9; w += .5) pts.push([w, at(w)]);
  const lo = Math.min(...pts.map(p => p[1][0]), r.change) - 2, hi = Math.max(...pts.map(p => p[1][4]), r.change) + 2;
  const x = w => L + (w - xs[0]) / (xs[1] - xs[0]) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B), line = i => pts.map(([w, z]) => P(x(w), y(z[i])));
  const step = nice(hi - lo); let grid = ''; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid += `<line class="${v === 0 ? 'zero' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v === 0 ? '0' : signed(v)}</text>`;
  let ticks = ''; for (let v = xs[0]; v <= xs[1]; v += 5) ticks += `<text x="${x(v)}" y="${H - B + 18}" text-anchor="middle">${v === 0 ? '0' : signed(v)}</text>`;
  const shown = dw >= xs[0] && dw <= xs[1], left = x(dw) > W * .72, up = y(r.change) > H * .5 ? -14 : 24;
  const you = shown ? `<line class="drop" x1="${x(dw)}" x2="${x(dw)}" y1="${T}" y2="${H - B}"/><circle class="you" cx="${x(dw)}" cy="${y(r.change)}" r="7"/><text class="youtext" x="${x(dw) + (left ? -12 : 12)}" y="${y(r.change) + up}" text-anchor="${left ? 'end' : 'start'}">You ${signed(r.change)}</text>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Change in strength against change in body weight for real lifters. ${shown && r.range ? `At your weight change, 8 in 10 ended between ${signed(r.range.low)} and ${signed(r.range.high)}. You are at ${signed(r.change)}.` : ''}">
  <path class="b80" d="${area(line(4), line(0))}"/><path class="b50" d="${area(line(3), line(1))}"/>${grid}<path class="mid" d="M${line(2).join('L')}"/>${ticks}${you}
  <text class="axis" x="2" y="14">Change in strength</text><text class="axis" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">Change in body weight</text></svg>`;
}

/** Body weight over time with the two six-week blocks that are compared. */
export function weightChart(width, weights, r, unit) {
  const W = Math.max(280, width), H = 190, L = 46, R = 12, T = 22, B = 26, from = r.start - WINDOW - 7, to = r.end + 2, w = weights.filter(p => p.day >= from && p.day <= to); if (w.length < 2) return '';
  const lo = Math.min(...w.map(p => p.kg)) - 1, hi = Math.max(...w.map(p => p.kg)) + 1, x = d => L + (d - from) / (to - from) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const block = (a, b, t, kg) => `<rect class="block" x="${x(a)}" y="${T}" width="${x(b) - x(a)}" height="${H - T - B}"/><text x="${(x(a) + x(b)) / 2}" y="${T - 7}" text-anchor="middle">${t}</text><line class="avg" x1="${x(a)}" x2="${x(b)}" y1="${y(kg)}" y2="${y(kg)}"/>`;
  const ticks = [lo + 1, hi - 1].map(v => `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${load(v, unit).replace(/ .*/, '')}</text>`).join('');
  const month = d => new Date(dayText(Math.round(d)) + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Body weight from ${load(r.weight.before, unit)} to ${load(r.weight.now, unit)}, the middle weigh-in of each six weeks.">${block(r.start - WINDOW, r.start, 'Before', r.weight.before)}${block(r.end - WINDOW, r.end, 'Now', r.weight.now)}
  <path class="kg" d="M${w.sort((a, b) => a.day - b.day).map(p => P(x(p.day), y(p.kg))).join('L')}"/>${ticks}<text x="${L}" y="${H - 6}">${month(from)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${month(to)}</text></svg>`;
}
