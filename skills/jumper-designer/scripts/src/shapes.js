// Ready-made parts for cable drawings, so a design file can stay short. Everything is in cm; y goes down from the neckband.
import { along, inside } from './art.js';

/** The same lines, areas and bobbles reflected left to right. Ids get an apostrophe. */
export const mirror = (list) => list.flat(Infinity).map((q) => {
  if (q.path) return { ...q, ...(q.id !== undefined && { id: `${q.id}'` }), path: q.path.map(([x, y]) => [-x, y]), ...(q.rope && { rope: -q.rope }) };
  if (q.at) return { ...q, at: [-q.at[0], q.at[1]] };
  const { ellipse: e, points: p, between: b, rows } = q.shape;
  return { ...q, shape: e ? { ellipse: [-e[0], e[1], e[2], e[3]] } : p ? { points: p.map(([x, y]) => [-x, y]) } : b ? { between: b.map((id) => `${id}'`).reverse() } : { rows } };
});
export const both = (list) => [...list.flat(Infinity), ...mirror(list)];

/** A closed outline made of two strands, `id<` and `id>`, that part at the top and meet at the bottom. A cable can't go flat, so one that is wide for its height comes out nearer a diamond. */
export function ring(id, [x, y, rx, ry], more = {}) {
  const side = (s) => [-1, -0.85, -0.62, -0.3, 0, 0.3, 0.62, 0.85, 1].map((t) => [x + s * Math.min(Math.max(0.3, rx * Math.sqrt(1 - t * t)), (t < 0 ? -0.2 : 0.3) + 1.2 * ry * (1 - Math.abs(t))), y + t * ry]);
  return [{ id: `${id}<`, path: side(-1), ...more }, { id: `${id}>`, path: side(1), ...more }];
}
/** The two lines of a leaf, flame or petal: `id<` and `id>` start at `tip`, bulge, and end at the points `left` and `right`. One starts 1.4 cm below the other, so the tip is sharp. */
export function tongue(id, tip, left, right, { belly = 1, lean = 0, ...more } = {}) {
  const [x, y] = tip, at = (end, t) => y + (end[1] - y) * t;
  return [
    { id: `${id}<`, path: [[x, y], [x - 0.8 + lean * 0.6, at(left, 0.25)], [left[0] - belly, at(left, 0.6)], left], ...more },
    { id: `${id}>`, path: [[x + 0.6, y + Math.min(1.4, (right[1] - y) * 0.15)], [x + 0.8 + lean, at(right, 0.25)], [right[0] + belly, at(right, 0.6)], right], ...more },
  ];
}
/** A rope cable: one even strand twisted round itself every `every` rounds. */
export const rope = (id, x, y1, y2, { w = 4, every = 6, ...more } = {}) => [{ id, w, rope: every, path: [[x, y1], [x, y2]], ...more }];
/** `n` strands (3 = plait, 4 or more = basket weave) weaving between y1 and y2. wide = cm from the first to the last, tall = cm for a full weave; a wide, open weave needs to be taller. */
export function braid(id, x, y1, y2, { n = 3, wide = n * 0.9, tall = n * 2.8, ...more } = {}) {
  const spot = (t) => { const u = ((t % 2) + 2) % 2; return (u < 1 ? u : 2 - u) - 0.5; }, steps = Math.max(2, Math.round(((y2 - y1) / tall) * 2 * n));
  return Array.from({ length: n }, (_, k) => ({ id: `${id}${k + 1}`, sharp: true, path: Array.from({ length: steps + 1 }, (_, i) => [x + wide * spot(i / n + (2 * k + 0.5) / n), y1 + ((y2 - y1) * i) / steps]), ...more }));
}
/** Cut away the parts of these strands that pass behind a shape ({ ellipse } or { points }), stopping `gap` cm short of it. */
export function behind(strands, shape, gap = 0.8) {
  const hidden = (x, y) => [[0, 0], [gap, 0], [-gap, 0], [0, gap], [0, -gap]].some(([i, j]) => inside(shape, x + i, y + j));
  return strands.flat(Infinity).flatMap((s) => {
    const top = s.path[0][1], end = s.path.at(-1)[1], steps = Math.ceil((end - top) / 0.25), pieces = [[]];
    for (let i = 0; i <= steps; i++) { const y = top + ((end - top) * i) / steps, x = along(s.path, y, s.sharp); if (hidden(x, y)) { if (pieces.at(-1).length) pieces.push([]); } else pieces.at(-1).push([x, y]); }
    return pieces.filter((p) => p.length > 5).map((p, i) => ({ ...s, id: i ? `${s.id}.${i + 1}` : s.id, path: p.filter((_, k) => k % 4 === 0 || k === p.length - 1) }));
  });
}
