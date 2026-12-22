// The Gathering: cables fall from the neck, sweep in from both sides, are tied in one round knot in the middle of the
// body, and fan out again into plaits. Fine lines on both sides follow the outline of the knot, like ripples round a stone.
//
// The knot is four ribbons, and each ribbon is three cables running side by side. Two ribbons go straight through and
// cross in the middle. The other two bend out and back and make the ring round them. Upside down it is the same knot.

const WIDE = 51, TALL = 54;            // the back, in cm
const STITCH = WIDE / 128, ROUND = TALL / 161; // cm in a stitch and in a round
const W = 4;                           // stitches in a cable of the knot
const HALF = (W * STITCH) / 2;         // cm from the middle of a cable to its edge
const LINES = [-1, 0, 1];              // the three cables of a ribbon, counted from its middle

const MID = 27.5;                      // height of the middle of the knot
const COMBED = 15;                     // above and below MID: where the plaits end and begin
const ROPED = 1.1 - COMBED;             // where the ropes on the shoulders stop twisting
const TIGHT = 6 * STITCH, LOOSE = 1.95; // from one cable to the next: in the knot, and beside the plaits
const ACROSS = 5.2, DOWN = 4.6;        // from one crossing of the knot to the next
const RING = 9.4;                      // how far the ring reaches left and right

const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const steps = (a, b, size) => { const n = Math.ceil((b - a) / size); return Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)); };
const flip = (path) => path.map(([x, y, lean]) => [-x, y, -lean]);

/** A smooth curve through points [x, y, lean], where lean is cm sideways for each cm down. */
function curve(points) {
  return (y) => {
    const i = Math.max(1, Math.min(points.length - 1, points.findIndex((p) => p[1] >= y))), [x0, y0, a] = points[i - 1], [x1, y1, b] = points[i];
    const h = y1 - y0, t = (y - y0) / h;
    return x0 * (1 + 2 * t) * (1 - t) ** 2 + x1 * t * t * (3 - 2 * t) + h * (a * t * (1 - t) ** 2 - b * t * t * (1 - t));
  };
}

// ---------- the knot. Heights here are measured from its middle ----------
const LEAN = ACROSS / DOWN, BEND = 0.9 * LEAN;
const NECK = [4.1, 10.2], HEM = [4.6, 10.4]; // middles of the inner and outer ribbons, above and below the knot
/** A ribbon that crosses over at the top, bends round the far side and comes home: half of the ring. */
const bends = [[NECK[0], -COMBED, 0], [0, -2 * DOWN, -BEND], [-ACROSS, -DOWN, -BEND], [-RING, 0, 0], [-ACROSS, DOWN, BEND], [0, 2 * DOWN, BEND], [HEM[0], COMBED, 0]];
/** A ribbon that goes straight through from corner to corner. */
const through = [[NECK[1], -COMBED, 0], [1.8 * ACROSS, -2.1 * DOWN, -0.35], [ACROSS, -DOWN, -LEAN], [0, 0, -LEAN], [-ACROSS, DOWN, -LEAN], [-1.8 * ACROSS, 2.1 * DOWN, -0.35], [-HEM[1], COMBED, 0]];
const RIBBONS = { a: bends, b: flip(bends), c: through, d: flip(through) };
// [under, over, at]: which ribbon dives under which, and how many crossings below the middle.
// Follow any one of them and it goes over, under, over, under.
const DIVES = [['b', 'a', -2], ['c', 'b', -1], ['a', 'd', -1], ['d', 'c', 0], ['b', 'd', 1], ['c', 'a', 1], ['a', 'b', 2]];

const middle = Object.fromEntries(Object.entries(RIBBONS).map(([id, points]) => [id, curve(points)]));
const spacing = (y) => mix(TIGHT, LOOSE, ease((Math.abs(y) - 2 * DOWN) / (COMBED - 2 * DOWN)));
const half = (y) => spacing(y) + HALF;  // from the middle of a ribbon to its edge
const cableX = (ribbon, k, y) => middle[ribbon](y) + k * spacing(y);

// A cable that dives stops 2 stitches short of the ribbon on top, which needs that room to move. Plain knitting carries
// it on from there, cut on the slant beside the ribbon, so the eye sees one cable passing underneath.
const STOP = 2.2 * STITCH, SHADOW = 1.5 * STITCH; // SHADOW: the thin dark line left beside the ribbon on top
const patches = [];
const patch = (x1, x2, y) => { const h = ROUND / 4; if (x2 - x1 > 0.1) patches.push({ stitch: 'k', shape: { points: [[x1, MID + y - h], [x2, MID + y - h], [x2, MID + y + h], [x1, MID + y + h]] } }); };

/** One cable of a ribbon, in the pieces that show between the places where it dives. */
function throughKnot(ribbon, k) {
  const over = (y) => DIVES.find(([low, , at]) => low === ribbon && Math.abs(y - at * DOWN) < DOWN)?.[1];
  const gap = (y) => (over(y) ? Math.abs(cableX(ribbon, k, y) - middle[over(y)](y)) - half(y) - HALF : 99);
  const pieces = [[]];
  for (const y of steps(-COMBED, COMBED, 0.1)) {
    if (gap(y) > STOP) pieces.at(-1).push([cableX(ribbon, k, y), MID + y]);
    else if (pieces.at(-1).length) pieces.push([]);
  }
  for (const y of steps(-COMBED, COMBED, ROUND / 2)) if (gap(y) < STOP + 1.4 * STITCH) {
    const x = cableX(ribbon, k, y), top = middle[over(y)](y), edge = half(y) + SHADOW;
    patch(x - HALF, Math.min(x + HALF, top - edge), y);
    patch(Math.max(x - HALF, top + edge), x + HALF, y);
  }
  return pieces.map((p) => p.filter((_, i) => i % 8 === 0 || i === p.length - 1));
}

// ---------- the tidy cables ----------
// n: strands. amp: cm from one place to the next. lane(k, i): the place of strand k at turn i. tall: cm for one turn.
const PLACES = [-1, 0, 1, 1, 0, -1];   // where a plait strand goes, turn by turn
const plait = { n: 3, amp: 1.85, tall: 3, lane: (k, i) => PLACES[(i + 2 * k) % 6] };
const twist = { n: 2, amp: 0.44, tall: 2.2, lane: (k, i) => ((i + k) % 2 ? 1 : -1) };

/** The strand that is in place `k` at height y1, followed to y2, which can be above it. */
function tidy({ n, amp, tall, lane }, x, k, y1, y2) {
  const me = Array.from({ length: n }, (_, j) => j).find((j) => lane(j, 0) === k), turns = Math.round(Math.abs(y2 - y1) / tall);
  return Array.from({ length: turns }, (_, i) => [x + lane(me, i + 1) * amp, mix(y1, y2, (i + 1) / turns)]);
}

/** The three cables of one ribbon from neck to hem. The inner ribbons start as plaits, the outer ones as three ropes. */
function ribbon(id) {
  return LINES.flatMap((k) => {
    const pieces = throughKnot(id, k), x = middle[id](-COMBED), extra = [];
    if (Math.abs(x) === NECK[0]) pieces[0].unshift(...tidy(plait, x, k, MID - COMBED, 0).reverse());
    else {
      extra.push(shoulderRope(id, k, x + k * LOOSE, Math.sign(x)));
      pieces[0] = pieces[0].filter(([, y]) => y > MID + ROPED);
      pieces[0].unshift([cableX(id, k, ROPED), MID + ROPED]);
    }
    pieces.at(-1).push(...tidy(plait, middle[id](COMBED), k, MID + COMBED, TALL));
    return [...extra, ...pieces.map((path, i) => ({ id: `${id}${k}.${i}`, w: W, path }))];
  });
}
/** A rope from the raglan line to where its cable sweeps in. Ropes start one whole twist apart, so their twists line up. */
function shoulderRope(id, k, x, side) {
  const end = cableX(id, k, ROPED);
  for (const y of steps(-ROUND, ROUND, ROUND / 2)) patch(end - HALF, end + HALF, y + ROPED); // joins the rope to its cable
  return { id: `${id}${k}.rope`, w: W, rope: 8 * side, path: [[x, 8.9 - 8 * ROUND * (1 - k * side)], [x, MID - COMBED], [end, MID + ROPED - 0.1]] };
}

/** The rope down the middle. It tucks behind the knot, cut to fit the V between the ribbons, and comes out below it. */
function core() {
  const clear = (x, y) => Math.min(...Object.values(middle).map((m) => Math.abs(x - m(y)) - half(y)));
  for (const y of steps(-COMBED, COMBED, ROUND / 2)) if (Math.abs(y) > 2 * DOWN) for (const x of [-1.5, -0.5, 0.5, 1.5].map((s) => s * STITCH)) if (clear(x, y) > SHADOW) patch(x - STITCH / 2, x + STITCH / 2, y);
  return [[0, MID - COMBED + 0.5], [MID + COMBED - 0.5, TALL]].map(([y1, y2], i) => ({ id: `core${i}`, w: 4, rope: 6, path: [[0, y1], [0, y2]] }));
}

// ---------- the lines beside the knot. The nearest follows its outline, and each one further out is calmer ----------
const SIDES = [0, 1, 2, 3, 4, 5];
const outline = steps(-COMBED, COMBED, 0.25).map((y) => [y, Math.max(...Object.values(middle).map((m) => m(y))) + half(y)]);
/** The outline of the knot, averaged over about `blur` cm up and down. */
function soft(y, blur) {
  let sum = 0, all = 0;
  for (const [q, x] of outline) { const much = Math.exp(-(((q - y) / blur) ** 2) / 2); sum += much * x; all += much; }
  return sum / all;
}
const besideX = (i, y) => mix(soft(y, 0.7), soft(y, 3), i / 6) + 1.2 + 4 * STITCH * i;
const pairX = (i) => 14.6 + 2.9 * Math.floor(i / 2); // at the hem they twist into ropes, two by two
function beside(i) {
  const start = (x) => (x + HALF - 6.8) / 0.7; // the height where the raglan line lets a line in
  const line = steps(-COMBED, COMBED, 1).map((y) => [besideX(i, y), MID + y]).filter(([x, y]) => y >= start(x)), [x, y] = line[0], from = start(x);
  const up = from < y - 1 ? [[x, from], [x, mix(from, y, 0.6)]] : [];
  return { id: `s${i}`, w: 2, path: [...up, ...line, ...tidy(twist, pairX(i), i % 2 ? 1 : -1, MID + COMBED + 1, TALL)] };
}
/** Moss stitch under the arm, where there are no lines. */
const mossSide = { stitch: 'moss', shape: { points: [...steps(-7, COMBED, 1).map((y) => [besideX(5, y) + 0.4, MID + y]), [pairX(5) + 1.8, MID + COMBED + 1], [pairX(5) + 1.8, TALL], [27, TALL], [27, MID - 7]] } };

// ---------- the sleeves: the same plait and ropes, straight down the arm ----------
const LONG = 59;
const column = (id, kind, places, x, y1, w) => places.map((k) => ({ id: `${id}${k}`, w, path: [[x + k * kind.amp, y1], ...tidy(kind, x, k, y1, LONG)] }));

export default ({ both }) => {
  patches.length = 0;
  const strands = [core(), ...Object.keys(RIBBONS).map(ribbon), both(SIDES.map(beside))];
  const body = { size: [WIDE, TALL], ground: 'p', strands, fills: [...both([mossSide]), ...patches] };
  const ropes = [column('r', twist, [-1, 1], 4.4, 5.2, 2), column('q', twist, [-1, 1], 7, 9, 2), column('t', twist, [-1, 1], 9.6, 13, 2)];
  const sleeve = { size: [35, LONG], ground: 'p', strands: [column('p', plait, LINES, 0, 2.4, W), both(ropes)] };
  return { name: 'The Gathering', size: 'woman-M', yarn: 'dk', colour: '#e6dcc4', picture: { ground: 'p', back: body, front: body, sleeve } };
};
