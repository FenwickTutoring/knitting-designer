// Impossible Knot. Four traditional plaits at the neck open out into broad ribbons of three cords each, and are plaited again
// at the hem. In between, the two middle ribbons cross, swing right out and come back, which makes one huge solid diamond
// frame. The two outer ribbons run dead straight through it as an open-corded X.
// The trick: one arm of the X lies in front of the frame at both ends, and the other lies behind the frame at both ends.
// Yet in the middle, the arm that is behind the frame passes in front of the arm that is in front of it.
// The knot is the same upside down, so each frame ribbon's partner is that ribbon given a half-turn.

const TALL = 54, MID = TALL / 2;   // cm, neckband to hem
const FRAME = 14.2;                // middle of the back to each corner of the frame
const INNER = 2.9, OUTER = 10;     // how far from the middle the two inner and two outer plaits hang
const BOLD = 2.15, FINE = 1.85;    // from one cord to the next in the frame, and in the X
const GAP = 0.45;                  // dark line left where a ribbon dives under another

// ---------- small tools ----------
const spin = (points) => points.map(([x, y]) => [-x, TALL - y]).reverse(); // a half-turn about the middle of the back
const flip = (points) => points.map(([x, y]) => [-x, y]);                  // left to right
const spun = (list) => list.map((s) => ({ ...s, id: `${s.id}*`, path: spin(s.path) }));
const between = (path, y1, y2) => path.filter(([, y]) => y >= y1 && y <= y2);

// Follow straight lines through these points, but sweep round the corners: each spot is the average of the line just above and below it.
function sweep(points, reach = 1.3) {
  const on = (y) => {
    if (y <= points[0][1]) return points[0][0];
    const i = points.findIndex((p) => p[1] >= y);
    if (i < 0) return points.at(-1)[0];
    const [[a, b], [c, d]] = [points[i - 1], points[i]];
    return a + ((c - a) * (y - b)) / (d - b);
  };
  const top = points[0][1], n = Math.ceil((points.at(-1)[1] - top) / 0.7);
  return Array.from({ length: n + 1 }, (_, i) => {
    const y = top + ((points.at(-1)[1] - top) * i) / n;
    let sum = 0;
    for (let k = -10; k <= 10; k++) sum += on(y + (reach * k) / 10);
    return [sum / 21, y];
  });
}

// ---------- the ribbons ----------
// Where a line `o` cm to the right of a ribbon's middle goes. The slanting parts are at 45 degrees.
const frameLine = (o) => sweep([[o - INNER, 0], [o - INNER, MID - FRAME - INNER], [o + FRAME, MID], [o - INNER, MID + FRAME + INNER], [o - INNER, TALL]]);
const crossLine = (o) => sweep([[o - OUTER, 0], [o - OUTER, MID - OUTER], [o + OUTER, MID + OUTER], [o + OUTER, TALL]]);

// Which lane each cord of a three-cord plait is in, turn by turn, counting away from the knot.
const LANES = [[0, 0, 1, 2, 2, 1], [1, 2, 2, 1, 0, 0], [2, 1, 0, 0, 1, 2]];
const plait = (k, x, near, far) => { // from the height next to the knot to the neck or hem
  const turns = Math.round(Math.abs(far - near) / 2.1);
  return Array.from({ length: turns + 1 }, (_, i) => [x + (LANES[k][i % 6] - 1) * 1.6, near + ((far - near) * i) / turns]);
};
// The back is narrow at the neck: a cord can only start once the raglan seam has made room for it.
const fits = ([x, y]) => Math.abs(x) < 5.9 + 0.78 * y;
// Three cords: a plait at x1 from the top to `open`, then the ribbon, then a plait at x2 from `close` to the hem.
const ribbon = (id, line, lane, x1, x2, top, open) => LANES.map((_, k) => ({
  id: id + k, w: 3,
  path: [...plait(k, x1, open, top).reverse().filter(fits), ...between(line((k - 1) * lane), open + 0.6, TALL - open - 0.6), ...plait(k, x2, TALL - open, TALL)],
}));
// The area a ribbon covers between two heights; `half` is how far it reaches each side of its middle.
const area = (line, y1, y2, half) => ({ points: [...between(line(-half), y1, y2), ...between(line(half), y1, y2).reverse()] });

function knot(behind) {
  const cut = (strands, ...shapes) => shapes.reduce((list, shape) => list.flatMap((s) => behind([s], shape, GAP).map((p, i) => ({ ...p, id: `${s.id}${'abc'[i]}` }))), strands);
  const turned = (shape, how) => ({ points: how(shape.points) });
  const openFrame = MID - FRAME - INNER - 0.6, openCross = MID - OUTER - 1;

  const right = ribbon('right', frameLine, BOLD, -INNER, -INNER, 0, openFrame), left = spun(right);
  const under = ribbon('under', crossLine, FINE, -OUTER, OUTER, 3.4, openCross), over = under.map((s) => ({ ...s, id: s.id.replace('under', 'over'), path: flip(s.path) }));

  const bold = 1.5 * BOLD - 0.15, fine = 1.5 * FINE - 0.15; // half as wide as each ribbon
  const all = area(frameLine, openFrame + 2, TALL - openFrame - 2, bold);
  const upperRight = area(frameLine, openFrame + 1, MID, bold), lowerLeft = turned(upperRight, spin); // these win where the frame crosses itself
  const underArea = area(crossLine, 0, TALL, fine), overArea = turned(underArea, flip), centre = area(crossLine, MID - 6, MID + 6, fine);
  const strands = [
    ...cut(right, overArea, lowerLeft), ...cut(left, overArea, upperRight),
    ...cut(under, all, turned(all, spin)), ...cut(over, centre),
  ];

  // The frame is solid: smooth knitting between its cords. Each piece first clears a dark edge round itself where it passes over another.
  const solid = (y1, y2) => area(frameLine, y1, y2, BOLD), knit = (shape) => ({ stitch: 'k', shape }), purl = (shape) => ({ stitch: 'p', shape });
  const top = solid(openFrame + 2.2, MID), bottom = solid(MID, TALL - openFrame - 5.4), clear = area(frameLine, openFrame + 1, MID - 5, bold + 0.45);
  const acrossFrame = area(crossLine, MID - 10.6, MID - 3.6, fine);
  const fills = [
    ...[bottom, turned(bottom, spin)].map(knit), ...[clear, turned(clear, spin)].map(purl), ...[top, turned(top, spin)].map(knit),
    purl(turned(acrossFrame, flip)), purl(turned(turned(acrossFrame, flip), spin)),
  ];
  const inside = { points: [[0, MID - FRAME], [FRAME, MID], [0, MID + FRAME], [-FRAME, MID]] };
  return { strands, fills, covers: [all, turned(all, spin), underArea, overArea, inside] };
}

export default ({ rope, braid, both, mirror, behind }) => {
  const { strands, fills, covers } = knot(behind);

  // A small diamond echoes each of the four windows.
  const window = (id, x, y, r = 2.35) => [
    { id: `${id}>`, w: 2, sharp: true, path: [[x + 0.45, y - r], [x + r, y], [x + 0.45, y + r]] },
    { id: `${id}<`, w: 2, sharp: true, path: [[x - 0.45, y - r], [x - r, y], [x - 0.45, y + r]] },
  ];
  const d = FRAME / 2, spots = [[0, MID - d], [0, MID + d], [-d, MID], [d, MID]];
  const windows = spots.flatMap(([x, y], i) => window(`w${i}`, x, y));
  const seeds = spots.map((_, i) => ({ stitch: 'moss', shape: { between: [`w${i}<`, `w${i}>`] } }));

  // Ropes hang behind the knot, thick and thin in turn, right round the sides.
  const shoulder = (x) => Math.max(1, 1.62 * x - 10);
  const hang = (x, w) => rope(`rope${x}`, x, shoulder(x), TALL, { w, every: w * 2 });
  const ropes = covers.reduce((list, shape) => behind(list, shape, 0.6), both([hang(6.5, 2), hang(14.4, 4), hang(16.9, 2), hang(19.3, 4), hang(21.8, 2), hang(23.8, 2)]));

  const back = { size: [51, TALL], ground: 'p', strands: [...strands, ...windows, ...ropes], fills: [...fills, ...seeds] };
  // The front is the back in a looking-glass: the other arm of the X wins.
  const front = { ...back, strands: mirror(back.strands), fills: mirror(back.fills) };

  const sleeve = {
    size: [35, 59], ground: 'p',
    strands: [...braid('p', 0, 1.8, 59, { n: 3, wide: 4, tall: 12.6, w: 3 }), ...both([rope('r', 4.3, 5.5, 59, { w: 4, every: 8 }), rope('t', 6.8, 13, 59, { w: 2, every: 4 }), rope('u', 9.2, 18, 46, { w: 4, every: 8 })])],
  };
  return { name: 'Impossible Knot', size: 'woman-M', yarn: 'dk', colour: '#e6dcc4', picture: { ground: 'p', back, front, sleeve } };
};
