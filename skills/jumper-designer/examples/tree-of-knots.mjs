// Tree of knots: eight thick strands run unbroken from the crown, through a braided trunk, into the roots.
// Only the right half is written down; the left half is its mirror image.

// Eight places across: 0-3 on the left, 4-7 on the right. Each row lists what happens on the right:
//   x34: y            the two middle strands cross at [0, y]
//   x45, x56, x67     the strands in those two places cross at that point
//   4, 5, 6, 7        the strand in that place just passes through a point
const TREE = [
  { x45: [4, 4.9], 6: [11.2, 7.8] },                                  // tops of the arches
  { x34: 8.4, x56: [8, 12.2], 7: [14, 13.6] },
  { x45: [4.2, 16.2], x67: [11.8, 17.4] },
  { x34: 20.4, x56: [7.4, 21.8], 7: [11, 21] },
  { x45: [3, 25], 6: [6.4, 25.4], 7: [8.4, 24.8] },
  { x34: 28.2, x56: [2.8, 28.6], 7: [4.9, 28.8] },
  { x45: [1.25, 30.4], x67: [3.8, 30.6] },                            // the trunk
  { x34: 32.4, x56: [2.55, 32.4], 7: [4.4, 32.4] },
  { x45: [1.25, 34.3], x67: [3.8, 34.3] },
  { x34: 36.2, x56: [2.55, 36.2], 7: [4.5, 36.2] },
  { x45: [1.5, 38.3], 6: [4.1, 38.4], 7: [6.2, 38.8] },               // the roots
  { x34: 41, x56: [4.2, 42], 7: [9.6, 42.6] },
  { x45: [2.9, 45], 6: [7.8, 45], 7: [10.6, 45.2] },
  { x34: 48.6, x67: [10.8, 48] },
  { 4: [3.2, 51.2], x56: [6.6, 51.6], 7: [14.6, 51.8] },
  { 4: [4.4, 54], 5: [4.8, 54], 6: [8.8, 54], 7: [17, 54] },
];

function weave(id, rows, n, w) {
  const at = Array.from({ length: n }, (_, i) => i); // which strand sits in each place
  const path = at.map(() => []);
  const put = (p, [x, y]) => { path[at[p]].push([x, y]); path[at[n - 1 - p]].push([-x, y]); };
  const swap = (a, b) => { [at[a], at[b]] = [at[b], at[a]]; };
  rows.forEach((row, r) => {
    for (const [key, v] of Object.entries(row)) {
      if (typeof v === 'number') { put(n / 2, [0, v]); swap(n / 2 - 1, n / 2); continue; }
      const places = key.replace('x', '').split('').map(Number);
      for (const p of places) put(p, v);
      if (places.length === 2 && r > 0) { swap(...places); swap(n - 1 - places[0], n - 1 - places[1]); }
    }
  });
  return path.map((p, i) => ({ id: id + i, path: p, w }));
}

// A leaf from its tip to its stalk (either end may be the top one), fattest nearer the stalk.
function leaf(id, [x1, y1], [x2, y2], fat, w = 1) {
  const T = [0, .1, .25, .4, .6, .8, .92, 1];
  const side = s => T.map(t => [x1 + (x2 - x1) * t + s * fat * Math.sin(Math.PI * t ** 1.3), y1 + (y2 - y1) * t]);
  return {
    strands: [-1, 1].map(s => {
      const path = side(s);
      return { id: id + (s < 0 ? '<' : '>'), path: y1 < y2 ? path : path.reverse(), w };
    }),
    fill: { shape: { between: [id + '<', id + '>'] }, stitch: 'k', puff: 0.12 },
  };
}
const pair = (id, [x1, y1], [x2, y2], fat) => [leaf(id, [x1, y1], [x2, y2], fat), leaf(id + 'm', [-x1, y1], [-x2, y2], fat)];
const berries = list => list.flatMap(([x, y]) => (x ? [x, -x] : [0]).map(x => ({ at: [x, y], size: 'big' })));

function back(both) {
  const leaves = [
    leaf('top', [0, 0.8], [0, 6.6], 1.5),
    leaf('mid', [0, 11.2], [0, 17.8], 1.9),
    ...pair('a', [4.6, -0.4], [4, 4.6], 1.3),
    ...pair('b', [8.6, 2.2], [11, 7.5], 1.4),
    ...pair('c', [4.8, 7.8], [3.9, 13.4], 1.4),
    ...pair('d', [9.4, 14.6], [7.4, 20.2], 1.4),
    ...pair('e', [10.9, 33], [12.8, 27.4], 1.6),
    ...pair('f', [17.2, 35.8], [17, 29.4], 1.7),
    ...pair('g', [22.6, 33.2], [20.8, 27.6], 1.5),
    ...pair('h', [22.6, 21.4], [20.2, 25.8], 1.2),
  ];
  const twigs = both([
    { id: 'D1', w: 2, path: [[12.3, 7.8], [14.6, 11.5], [17, 16], [17.1, 18.6], [14.8, 22], [12.8, 24.6], [12.8, 27.2]] },
    { id: 'D2', w: 2, path: [[15.1, 13.6], [17.1, 18.6], [19.6, 21.6], [18.2, 25.2], [17, 27], [17, 29.2]] },
    { id: 'D3', w: 2, path: [[13, 18.6], [14.8, 22], [18.2, 25.2], [20.8, 27.4]] },
    { id: 'R1', w: 3, path: [[6, 35.4], [8.2, 38.6], [12.2, 43], [16.9, 48.2], [23, 54]] },
    { id: 'R2', w: 3, path: [[14.2, 43.2], [16.4, 46], [16.9, 48.2], [14.6, 51.8], [12.8, 54]] },
  ]);
  return {
    size: [51, 54], ground: 'p',
    strands: [...weave('t', TREE, 8, 3), ...twigs, ...leaves.flatMap(l => l.strands)],
    fills: leaves.map(l => l.fill),
    knobs: berries([[0, 24], [7.6, 7.4], [11.4, 12.6], [3.9, 21], [17.2, 22]]),
  };
}

// The front: a sapling. One slim braid from the neck to the hem, with a leaf to each side in turn.
function front() {
  const rows = [{ x23: [2.6, 6.8] }, { x12: 9.6, 3: [4.2, 9.6] }, { x23: [2.2, 13.1] }];
  let y = 13;
  for (let i = 0; i < 14; i++) { y += 1.9; rows.push(i % 2 ? { x23: [1.4, y] } : { x12: y, 3: [2.1, y] }); }
  rows.push({ x12: 41.6, 3: [3.6, 42] }, { x23: [3, 45.4] }, { x12: 49, 3: [7, 49] }, { 2: [3.4, 54], 3: [11, 54] });
  const leaves = [
    leaf('top', [0, 1.6], [0, 7], 1.4),
    ...pair('u', [6, 0.8], [2.9, 6.5], 1.3),
  ];
  const strands = weave('s', rows, 4, 3), knobs = [];
  [15, 21.5, 28, 34.5].forEach((y, i) => {
    const s = i % 2 ? -1 : 1;
    leaves.push(leaf('L' + i, [s * 9.4, y - 3.5], [s * 5.4, y + 3], 1.7));
    strands.push({ id: 'S' + i, w: 2, path: [[s * 5.3, y + 3.2], [s * 3.2, y + 6]] });
    knobs.push({ at: [s * -5, y + 1.4], size: 'big' });
  });
  return { size: [51, 54], ground: 'p', strands: [...strands, ...leaves.flatMap(l => l.strands)], fills: leaves.map(l => l.fill), knobs };
}

// The sleeves: the same slim braid, with leaves up both sides.
function sleeve(braid) {
  const leaves = [13, 22, 31, 40, 49].flatMap((y, i) => { const s = i % 2 ? -1 : 1; return [leaf('L' + i, [s * 6.4, y - 4], [s * 3.2, y + 3], 1.6)]; });
  return { size: [35, 59], ground: 'p', strands: [...braid('v', 0, 0, 59, { n: 3, wide: 2.7, tall: 8.4 }), ...leaves.flatMap(l => l.strands)], fills: leaves.map(l => l.fill) };
}

export default ({ both, braid }) => ({
  name: 'Tree of knots', size: 'woman-M', yarn: 'dk', colour: '#dfd3bb',
  picture: { ground: 'p', back: back(both), front: front(), sleeve: sleeve(braid) },
});
