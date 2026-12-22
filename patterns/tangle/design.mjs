// Tangle: tidy cable columns come apart, get tied in one big knot, and settle back into the same columns.
// Every strand is one unbroken line from neck to hem (and from shoulder to cuff on the sleeves).
const W = 3;                 // stitches in a strand

// A tidy column is 2 or 3 strands. lanes[k](i) is where strand k sits, side to side, at the i-th turn.
const PLAIT = [-1, 0, 1, 1, 0, -1];
const twist = (x, amp, step) => ({ x, step, lanes: [0, 1].map((k) => (i) => x + (((i + k) % 2 ? 1 : -1) * amp)) });
const rope = (x) => twist(x, 0.7, 2.6);
const diamond = (x) => twist(x, 2.2, 4.8);
const plait = (x) => ({ x, step: 2.2, lanes: [0, 1, 2].map((k) => (i) => x + PLAIT[(((i + k * 2) % 6) + 6) % 6] * 1.55) });

// The tidy parts of one piece of the jumper. Columns are listed left to right and must mirror each other.
// start: cm down where the column begins. loose: turns before it comes apart. tip: begin as a point, this far down.
// slant: how much lower the outer strand begins, so the cable grows out of the raglan line.
// The tidy part at the hem is the top part turned upside down about `middle`, and then carries on to the bottom.
function piece({ width, tall, middle, columns }) {
  const top = {}, hem = {}, opposite = {}, names = Object.keys(columns);
  for (const [c, { x, step, lanes, start, loose, tip, slant }] of Object.entries(columns)) lanes.forEach((_, k) => {
    const lane = lanes[lanes.length === 2 && x > 0 ? 1 - k : k];
    top[c + k] = Array.from({ length: loose + 1 }, (_, i) => [lane(i), start + i * step]);
    if (slant && Math.abs(lane(0)) > Math.abs(x)) top[c + k][0][1] += slant;
    if (tip) top[c + k].unshift([x + Math.sign(lane(0) - x) * 0.7, tip]);
  });
  names.forEach((c, n) => {
    const from = names[names.length - 1 - n], { step, start, loose, lanes } = columns[from], y = 2 * middle - start - loose * step;
    lanes.forEach((_, k) => {
      const lane = lanes.find((l) => Math.abs(l(loose) - top[from + k].at(-1)[0]) < 0.01), out = [];
      for (let i = 0; y + (i - 1) * step < tall; i++) out.push([-lane(loose - i), y + i * step]);
      hem[c + k] = out; opposite[c + k] = from + k;
    });
  });
  const ends = (parts, i) => Object.entries(parts).map(([id, p]) => ({ id, x: p.at(i)[0], y: p.at(i)[1] }));
  // A knot lists, for each strand, the tidy place it comes from, the one it goes to, and its sideways places on the way.
  const draw = (knot) => ({
    size: [width, tall], ground: 'p', fills: [], knobs: [],
    strands: knot.map(({ from, to, x }) => {
      const a = top[from], b = hem[to], y0 = a.at(-1)[1], gap = (b[0][1] - y0) / (x.length + 1);
      return { id: from, w: W, path: [...a, ...x.map((v, i) => [v, y0 + gap * (i + 1)]), ...b] };
    }),
  });
  return { draw, order: { tops: ends(top, -1), bots: ends(hem, 0), opposite, middle } };
}

export const body = piece({ width: 51, tall: 54, middle: 28.6, columns: {
  a: { ...rope(-17.1), start: 15.4, loose: 2, slant: 1.5 },
  b: { ...diamond(-11.7), start: 11.8, loose: 1, tip: 8.8 },
  c: { ...rope(-5.8), start: 0, loose: 7 },
  d: { ...plait(0), start: 0, loose: 8 },
  e: { ...rope(5.8), start: 0, loose: 7 },
  f: { ...diamond(11.7), start: 11.8, loose: 1, tip: 8.8 },
  g: { ...rope(17.1), start: 15.4, loose: 2, slant: 1.5 },
} });
export const arm = piece({ width: 35, tall: 59, middle: 33, columns: {
  a: { ...rope(-5.6), start: 9.4, loose: 6, slant: 1.5 },
  b: { ...plait(0), start: 2, loose: 9 },
  c: { ...rope(5.6), start: 9.4, loose: 6, slant: 1.5 },
} });

// The knots were laid out by a small search: many random tangles were tried, keeping the ones with the most crossings,
// smooth lines and room between them. Each is the same if you turn it upside down, which keeps the chaos balanced.
const BACK = /*BACK*/[
  { from: 'a0', to: 'c1', x: [-18.8, -17.5, -14.7, -11.8, -9, -7.3] },
  { from: 'a1', to: 'd0', x: [-14.7, -12.2, -9.3, -6.3, -3.5, -1.6] },
  { from: 'b0', to: 'a0', x: [-11.3, -14.4, -17.6, -20.3, -20.6, -19.2] },
  { from: 'b1', to: 'd2', x: [-12.2, -9.9, -6.6, -3.4, 0, 0.9] },
  { from: 'c0', to: 'a1', x: [-6.5, -8.2, -9.4, -10.4, -11.8, -14.4] },
  { from: 'c1', to: 'b1', x: [-4.3, -2.4, -4.4, -6.8, -9.1, -12.2] },
  { from: 'd0', to: 'g1', x: [1.6, 3.5, 6.3, 9.3, 12.2, 14.7] },
  { from: 'd1', to: 'd1', x: [-2.6, -4.5, -1.8, 1.8, 4.5, 2.6] },
  { from: 'd2', to: 'f1', x: [-0.9, 0, 3.4, 6.6, 9.9, 12.2] },
  { from: 'e0', to: 'b0', x: [2.9, -0.2, -0.8, -2.4, -4.3, -7.2] },
  { from: 'e1', to: 'g0', x: [7.3, 9, 11.8, 14.7, 17.5, 18.8] },
  { from: 'f0', to: 'c0', x: [7.2, 4.3, 2.4, 0.8, 0.2, -2.9] },
  { from: 'f1', to: 'e1', x: [12.2, 9.1, 6.8, 4.4, 2.4, 4.3] },
  { from: 'g0', to: 'f0', x: [19.2, 20.6, 20.3, 17.6, 14.4, 11.3] },
  { from: 'g1', to: 'e0', x: [14.4, 11.8, 10.4, 9.4, 8.2, 6.5] },
]/*END*/;
const FRONT = /*FRONT*/[
  { from: 'a0', to: 'b0', x: [-19.2, -20.5, -19.9, -17.2, -14.2, -11.3] },
  { from: 'a1', to: 'c0', x: [-14.4, -11.6, -9.4, -7.4, -5.5, -4.7] },
  { from: 'b0', to: 'a1', x: [-7.7, -5.6, -6.6, -9.2, -12.3, -14.9] },
  { from: 'b1', to: 'd2', x: [-11.7, -8.2, -4.9, -3.3, -2.6, 0.7] },
  { from: 'c0', to: 'e0', x: [-3.4, -1, 0.6, -0.6, 1, 3.4] },
  { from: 'c1', to: 'a0', x: [-7.4, -9.2, -12, -15, -17.8, -18.9] },
  { from: 'd0', to: 'c1', x: [0.2, -2, -5.3, -7.9, -9.7, -8.3] },
  { from: 'd1', to: 'b1', x: [2.2, 2, -1.2, -4.7, -8.4, -11.8] },
  { from: 'd2', to: 'f1', x: [-0.7, 2.6, 3.3, 4.9, 8.2, 11.7] },
  { from: 'e0', to: 'g1', x: [4.7, 5.5, 7.4, 9.4, 11.6, 14.4] },
  { from: 'e1', to: 'd0', x: [8.3, 9.7, 7.9, 5.3, 2, -0.2] },
  { from: 'f0', to: 'g0', x: [11.3, 14.2, 17.2, 19.9, 20.5, 19.2] },
  { from: 'f1', to: 'd1', x: [11.8, 8.4, 4.7, 1.2, -2, -2.2] },
  { from: 'g0', to: 'e1', x: [18.9, 17.8, 15, 12, 9.2, 7.4] },
  { from: 'g1', to: 'f0', x: [14.9, 12.3, 9.2, 6.6, 5.6, 7.7] },
]/*END*/;
const SLEEVE = /*SLEEVE*/[
  { from: 'a0', to: 'b1', x: [-8.2, -8, -4.4, -0.7] },
  { from: 'a1', to: 'b2', x: [-2.3, 1.9, 4.4, 2.5] },
  { from: 'b0', to: 'a0', x: [2.2, -0.9, -5.1, -7.6] },
  { from: 'b1', to: 'c0', x: [0.7, 4.4, 8, 8.2] },
  { from: 'b2', to: 'c1', x: [-2.5, -4.4, -1.9, 2.3] },
  { from: 'c0', to: 'b0', x: [7.6, 5.1, 0.9, -2.2] },
  { from: 'c1', to: 'a1', x: [3.6, 1.4, -1.4, -3.6] },
]/*END*/;

export default () => ({
  name: 'Tangle', size: 'woman-M', yarn: 'dk', colour: '#e6dcc4',
  picture: { ground: 'p', back: body.draw(BACK), front: body.draw(FRONT), sleeve: arm.draw(SLEEVE) },
});
