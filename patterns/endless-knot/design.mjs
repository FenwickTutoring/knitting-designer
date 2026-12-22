// Endless Knot: every cable is tied into one great knot, and comes out again as the same cables at the hem.
// Sixteen strands, 3 stitches wide, hang from the neck as an open plait with three ropes on each side. In the middle they
// are pulled in to a tight woven heart. On each side four of them turn back on themselves, one curve inside the other.
// A slim rope follows the outline of the knot down each side.
//
// How it is drawn. PLACES are upright lanes for the strands, at half numbers from the middle: 0.5, 1.5 ... 7.5.
// LEVELS are heights where neighbours can cross: 0 is the middle of the knot, minus is above it. Two neighbours cross at
// every other level, except at the sides, where they are left alone. That is what makes the turning curves.
const ST = 51 / 130, ROUND = 54 / 161; // cm: one stitch across, one round down
const PLACES = 8, LEVELS = 6, BUNDLE = 4;
const MIDDLE = 85 * ROUND, LEVEL = 6 * ROUND; // cm: the middle of the knot, down from the neckband, and from one level to the next

// The columns above and below the knot: the places they feed, the stitches between their strands, the rounds from one
// crossing to the next, and which neighbours cross, in turn, going away from the knot. `top` and `hem` say how many
// stitches from the middle they hang.
const PLAIT = { at: [-1.5, -0.5, 0.5, 1.5], w: 3, gap: 5, twist: 6, swaps: [[1], [0, 2]], top: 0, hem: 0 };
const ROPE = { w: 3, gap: 3, twist: 8, swaps: [[0]] }, SLIM = { ...ROPE, w: 2, gap: 2 };
const ropes = [[2.5, 14, 15], [4.5, 23, 26], [6.5, 34, 37]].map(([p, top, hem]) => ({ ...ROPE, at: [p, p + 1], top, hem }));
const COLUMNS = [PLAIT, ...ropes, ...ropes.map((c) => ({ ...c, at: c.at.map((p) => -p).reverse(), top: -c.top, hem: -c.hem }))];

const smooth = (t) => { const s = Math.max(0, Math.min(1, t)); return s * s * (3 - 2 * s); };
const down = (level) => MIDDLE + level * LEVEL;
const start = (stitches) => Math.max(0, (stitches * ST - 6.2) / 0.74); // the height where the yoke is wide enough for a strand

/** Stitches from the middle to a place, at a level: even lanes, pulled in at the heart, swelling out at the side curves, and drawn in to the columns at both ends. */
function across(place, level) {
  const far = Math.abs(level), p = Math.abs(place), c = COLUMNS.find((q) => q.at.includes(place));
  const column = (level < 0 ? c.top : c.hem) + (c.at.indexOf(place) - (c.at.length - 1) / 2) * c.gap;
  const pull = 2.1 * Math.min(p, 0.875 * (7.5 - p)) * smooth(1.3 * (1 - far / LEVELS));
  const swell = 1.4 * Math.max(0, p - 3.5) * Math.cos((Math.PI / 8) * Math.min(far, BUNDLE));
  const lane = Math.sign(place) * (5 * p - pull + swell), t = smooth((far - 3) / (LEVELS - 2.5));
  return lane * (1 - t) + column * t;
}

/** Do the strands on both sides of `gap` cross at this level? They do inside five diamonds, one in the middle and four round it, and where the plait and the outer ropes join on. */
const crosses = (gap, level) => ['0,5', '1,6', '7,6'].includes(`${Math.abs(gap)},${Math.abs(level)}`)
  || [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([u, v]) => {
    const away = Math.abs(gap - u * BUNDLE) + Math.abs(level - v * BUNDLE);
    return away < BUNDLE && away % 2 === 1;
  });

/** The strands of one cable, `x` stitches from the middle, crossing in turn from y1 to y2 (y2 above y1 works upward). One list of points each. */
function cable({ w, gap, twist, swaps }, count, x, y1, y2) {
  const order = Array.from({ length: count }, (_, i) => i), points = order.map(() => []), up = Math.sign(y2 - y1) * ROUND;
  const put = (y) => order.forEach((s, k) => points[s].push([(x + (k - (count - 1) / 2) * gap) * ST, y]));
  for (let y = y1 + (twist / 2 - w) * up, n = 0; (y2 - y) * up > 0.2; y += twist * up, n++) {
    if (Math.abs(y - y1) > 0.2) put(y);
    for (const i of swaps[n % swaps.length]) [order[i], order[i + 1]] = [order[i + 1], order[i]];
  }
  put(y2);
  return points;
}

/** Follow every strand from the neck, through the knot, to the hem. */
function knot() {
  const inPlace = new Map(), strands = [];
  for (const c of COLUMNS) {
    const above = cable(c, c.at.length, c.top, down(-LEVELS - 0.5), start(Math.abs(c.top) + 1.5));
    c.at.forEach((place, i) => {
      const s = { id: `s${strands.length}`, w: c.w, path: above[i].reverse(), weave: [] };
      strands.push(s); inPlace.set(place, s);
    });
  }
  // Down the knot, level by level: note where everyone is, then let the neighbours change places.
  for (let level = -LEVELS; level <= LEVELS + 1; level++) {
    for (const [place, s] of inPlace) s.weave.push([across(place, level - 0.5) * ST, down(level - 0.5)]);
    for (let gap = 1 - PLACES; gap < PLACES && level <= LEVELS; gap++) if (crosses(gap, level)) {
      const a = inPlace.get(gap - 0.5), b = inPlace.get(gap + 0.5);
      inPlace.set(gap - 0.5, b); inPlace.set(gap + 0.5, a);
    }
  }
  // Round off the corners, by moving each point a little towards its neighbours, twice.
  const rounded = ([x, y], i, p) => (p[i - 1] && p[i + 1] ? [(p[i - 1][0] + 2 * x + p[i + 1][0]) / 4, y] : [x, y]);
  for (const s of strands) s.path.push(...s.weave.map(rounded).map(rounded));
  for (const c of COLUMNS) {
    const below = cable(c, c.at.length, c.hem, down(LEVELS + 0.5), 54);
    c.at.forEach((place, i) => inPlace.get(place).path.push(...below[i]));
  }
  return strands.map(({ id, w, path }) => ({ id, w, path }));
}

/** A slim rope down one side (d = -1 left, 1 right), 5 stitches outside the knot all the way. */
function outline(d) {
  const beside = (y) => across(7.5, Math.max(-LEVELS, Math.min(LEVELS, (y - MIDDLE) / LEVEL))) + 5;
  return cable(SLIM, 2, 0, 55, 13.5).map((points, i) => ({
    id: `outline${d}${i}`, w: SLIM.w, path: points.reverse().map(([x, y]) => [d * (x + beside(y) * ST), y]),
  }));
}

// The sleeves: the same plait down the middle, with a rope and a slim rope on each side.
function sleeve() {
  const line = (id, c, count, x, y1) => cable(c, count, x, 60, y1).map((points, i) => ({ id: id + i, w: c.w, path: points.reverse() }));
  const side = (d) => [...line(`rope${d}`, ROPE, 2, d * 14, 8.5), ...line(`slim${d}`, SLIM, 2, d * 21, 11)];
  return { size: [35, 59], ground: 'p', strands: [...line('plait', PLAIT, 4, 0, 5), ...side(-1), ...side(1)] };
}

export default () => {
  const body = { size: [51, 54], ground: 'p', strands: [...knot(), ...outline(-1), ...outline(1)] };
  return { name: 'Endless Knot', size: 'woman-M', yarn: 'dk', colour: '#e6dcc4', picture: { ground: 'p', back: body, front: body, sleeve: sleeve() } };
};
