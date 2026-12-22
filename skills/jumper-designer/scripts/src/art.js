// Turns a drawing into knitting. A drawing is lines ("strands"), filled areas and bobbles, in cm. What comes out is a
// list of moves for every round, in which each line has become a raised cable that really travels from stitch to stitch.
//
// drawing = {
//   size: [width, height]    the cm it was drawn for: x runs from -width/2 to width/2, y from 0 (neckband) to height (hem ribbing).
//                            It is stretched to fit the jumper, so one drawing works in every size and yarn.
//   ground: 'p'              what is behind everything: 'p' purl (cables stand out best), 'k' knit, or any fill below
//   strands: [{ id, path: [[x, y], ...], w, front, rope, sharp }]
//       path   where its middle goes, from top to bottom. y must increase: a strand can't turn back up.
//       w      stitches wide (2 is usual).  front = a higher number passes in front; the same number weaves over, under, over.
//       rope   twist an even strand round itself every so many rounds, like a rope (a minus number twists it the other way).  sharp = straight lines, no curves
//   fills: [{ shape, stitch, puff }]   later ones cover earlier ones
//       shape  { points: [[x, y], ...] } | { ellipse: [x, y, rx, ry] } | { between: [strandId, strandId] } | { rows: [y1, y2] }
//       stitch 'k' | 'p' | 'moss' | 'doubleMoss' | 'garter' | 'rib' | ['kkp', 'pkk'] (a tile, repeated)
//       puff   0.12 = knit 12% more stitches inside than there is room for, so it swells out from the fabric (stitch must be 'k', 0.2 at most)
//   knobs: [{ at: [x, y], size: 'big' | 'small' }]    bobbles
// }
import { crossingName } from './knit.js';

export const LIMITS = {
  travel: 2,      // most stitches a strand can move sideways on one cable round
  rest: 4,        // rounds before the same stitches can cross again (more for wide crossings: as many rounds as stitches)
  edge: 2,        // stitches kept clear beside a raglan line or side, for the increases (one more where a sleeve is shaped)
  widest: 8,      // most stitches in one crossing
  across: 4,      // most stitches a strand can be carried over or under in one crossing
  strand: 6,      // widest strand
  puff: 0.2,      // most extra stitches in a puffed area: more than this ruckles instead of swelling
};
const TILES = { k: ['k'], p: ['p'], moss: ['kp', 'pk'], doubleMoss: ['kp', 'kp', 'pk', 'pk'], garter: ['k', 'k', 'p', 'p'], rib: ['kkpp'] };
const tileOf = (stitch) => {
  const t = Array.isArray(stitch) ? stitch : TILES[stitch];
  if (!t || !t.every((row) => /^[kp]+$/.test(row))) throw new Error(`I don't know the fill "${stitch}". Use ${Object.keys(TILES).join(', ')}, or a tile such as ["kkp", "pkk"].`);
  return (c, r) => { const row = t[r % t.length]; return row[((c % row.length) + row.length) % row.length]; };
};

const KNOWN = { drawing: ['size', 'ground', 'strands', 'fills', 'knobs'], strand: ['id', 'path', 'w', 'front', 'rope', 'sharp'], fill: ['shape', 'stitch', 'puff'], shape: ['ellipse', 'points', 'between', 'rows'], bobble: ['at', 'size'] };
/** Refuse a drawing with slips in it, in plain words, instead of quietly leaving something out. */
export function checkDrawing(d, where) {
  const stop = (text) => { throw new Error(`${where}: ${text}`); }, numbers = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
  const known = (o, kind, what) => { if (!o || typeof o !== 'object' || Array.isArray(o)) stop(`${what} should look like { ${KNOWN[kind].join(', ')} }.`); for (const k of Object.keys(o)) if (!KNOWN[kind].includes(k)) stop(`${what} has "${k}", which I don't know. Use ${KNOWN[kind].join(', ')}.`); };
  known(d, 'drawing', 'the drawing');
  const number = (v, what) => { if (v !== undefined && !Number.isFinite(v)) stop(`${what} should be a number.`); };
  if (Array.isArray(d.ground) && !d.ground.length) stop('the ground has no stitches in it.');
  if (!numbers(d.size, 2) || d.size.some((v) => v <= 0)) stop('the drawing needs size: [width, height] in cm.');
  for (const k of ['strands', 'fills', 'knobs']) if (d[k] !== undefined && !Array.isArray(d[k])) stop(`${k} should be a list, in square brackets.`);
  const ids = new Set();
  (d.strands || []).forEach((s, i) => {
    const what = `strand "${s?.id ?? i + 1}"`; known(s, 'strand', what);
    if (!Array.isArray(s.path) || s.path.length < 2 || !s.path.every((p) => numbers(p, 2))) stop(`${what} needs a path of at least two points: [[x, y], [x, y]].`);
    if (s.w !== undefined && !(Number.isInteger(s.w) && s.w >= 1 && s.w <= LIMITS.strand)) stop(`${what} is ${s.w} stitches wide. A strand can be 1 to ${LIMITS.strand}. For something wider, use two strands with a fill between them.`);
    number(s.front, `front of ${what}`); number(s.rope, `rope of ${what}`);
    if (s.id !== undefined) { if (ids.has(String(s.id))) stop(`two strands are both called "${s.id}".`); ids.add(String(s.id)); }
  });
  (d.fills || []).forEach((f, i) => {
    const what = `fill ${i + 1}`, s = f?.shape; known(f, 'fill', what); known(s, 'shape', `the shape of ${what}`);
    if (Object.keys(s).length !== 1) stop(`the shape of ${what} should be just one of ${KNOWN.shape.join(', ')}.`);
    if (s.ellipse && !numbers(s.ellipse, 4)) stop(`the ellipse of ${what} should be [x, y, rx, ry].`);
    number(f.puff, `puff of ${what}`); if (Array.isArray(f.stitch) && !f.stitch.length) stop(`the stitch of ${what} is empty.`);
    if (s.rows && !(numbers(s.rows, 2) && s.rows[1] > s.rows[0])) stop(`the rows of ${what} should be [y1, y2], from top to bottom.`);
    if (s.points && !(s.points.length >= 3 && s.points.every((p) => numbers(p, 2)))) stop(`the points of ${what} should be at least three [x, y] pairs.`);
    if (s.between && !(Array.isArray(s.between) && s.between.length === 2)) stop(`between in ${what} should name two strands.`);
  });
  (d.knobs || []).forEach((k, i) => { known(k, 'bobble', `bobble ${i + 1}`); if (!numbers(k.at, 2)) stop(`bobble ${i + 1} needs at: [x, y].`); if (k.size && !['big', 'small'].includes(k.size)) stop(`bobble ${i + 1} can be "big" or "small".`); });
}

/** x at height y along a path: smooth curves through the points, or straight lines if `sharp`. */
export function along(path, y, sharp) {
  let i = 0;
  while (i < path.length - 2 && y > path[i + 1][1]) i++;
  const [x0, y0] = path[i], [x1, y1] = path[i + 1] || path[i], h = y1 - y0 || 1, t = Math.max(0, Math.min(1, (y - y0) / h));
  if (sharp || path.length < 3) return x0 + (x1 - x0) * t;
  const slope = (j) => { const a = path[Math.max(0, j - 1)], b = path[Math.min(path.length - 1, j + 1)]; return (b[0] - a[0]) / (b[1] - a[1] || 1); };
  const m0 = slope(i) * h, m1 = slope(i + 1) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * x0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * x1 + (t3 - t2) * m1;
}

export function inside(shape, x, y) {
  if (shape.ellipse) { const [cx, cy, rx, ry] = shape.ellipse; return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1; }
  if (shape.rows) return y >= shape.rows[0] && y < shape.rows[1];
  let hit = false;
  const p = shape.points || [];
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit;
  return hit;
}

/**
 * grid = { rounds, across, room(r) }: `across` columns at the widest; room(r) = [first, last + 1] columns that exist on round r (from 1).
 * Returns { rounds: [{ units }], misses, crossings }. A unit is { name, at, uses, makes } or a `run` of plain stitches.
 */
export function compileArt(drawing, grid) {
  const { rounds, across, room } = grid, [width, height] = drawing.size;
  const X = (x) => across / 2 + (x * across) / width, Y = (y) => (y * rounds) / height; // cm -> columns and rounds
  const xOf = (c) => ((c + 0.5 - across / 2) * width) / across, yOf = (r) => ((r - 0.5) * height) / rounds;
  /** The columns lines may use around round r: clear of the edges on this round and the next few. */
  const clear = (r) => { const near = [r - 1, r, r + 1, r + 2, r + 3].map((q) => room(Math.max(1, Math.min(rounds, q)))); const [a, b] = [Math.max(...near.map((q) => q[0])), Math.min(...near.map((q) => q[1]))], edge = LIMITS.edge + (near.at(-1)[1] - near.at(-1)[0] < near[0][1] - near[0][0] ? 1 : 0); return [a + edge, b - edge]; };
  const ground = tileOf(drawing.ground || 'p'), misses = [], problems = [];

  // ---------- where each strand would like to be on every cable round (the odd ones) ----------
  const strands = (drawing.strands || []).map((s, i) => {
    const w = s.w || 2, id = s.id ?? `strand ${i + 1}`;
    if (!(s.path?.length >= 2)) throw new Error(`Strand "${id}" needs at least two points.`);
    s.path.forEach((p, k) => { if (k && p[1] <= s.path[k - 1][1]) throw new Error(`Strand "${id}" goes back up at point ${k + 1}. Every point must be lower than the one before (y must increase). Split it into two strands that meet.`); });
    if (s.rope && w % 2) throw new Error(`Strand "${id}" is a rope, so its width must be even.`);
    if (s.rope && Math.abs(s.rope) < w) throw new Error(`Strand "${id}" twists every ${Math.abs(s.rope)} rounds, which is too tight to knit. Use ${w} or more.`);
    const odd = (n) => 2 * Math.round((n - 1) / 2) + 1;
    const from = Math.max(1, odd(Y(s.path[0][1]) + 1)), to = Math.min(rounds, odd(Y(s.path.at(-1)[1])));
    const want = [];
    if (from > rounds || to < from) problems.push(`"${id}" is off the page or too short to see: y runs from 0 to ${height}.`);
    for (let r = from; r <= to; r += 2) { const [a, b] = clear(r); want.push(Math.max(a, Math.min(b - w, X(along(s.path, (r * height) / rounds, s.sharp)) - w / 2))); }
    // Too steep to follow? Share the difference between arriving early and arriving late.
    const most = Math.min(LIMITS.travel, LIMITS.widest - w), ahead = [...want], behind = [...want], cap = (v, near) => Math.max(near - most, Math.min(near + most, v));
    for (let k = 1; k < want.length; k++) ahead[k] = cap(want[k], ahead[k - 1]);
    for (let k = want.length - 2; k >= 0; k--) behind[k] = cap(want[k], behind[k + 1]);
    return { id, w, from, to, most, front: s.front, rope: Math.abs(s.rope || 0), ropeLeft: s.rope < 0, want: want.map((_, k) => (ahead[k] + behind[k]) / 2), ideal: want.map((_, k) => X(along(s.path, ((from + 2 * k) * height) / rounds, s.sharp)) - w / 2), crossed: -99, twisted: from, last: null, at: null, off: 0, offAt: 0 };
  });
  const target = (s, r) => s.want[Math.max(0, Math.min(s.want.length - 1, (r - s.from) / 2))];
  const middle = (s, r) => target(s, r) + s.w / 2;

  // ---------- follow them down ----------
  const place = []; // place[r] = where the strands are on round r
  const moves = []; // moves[r] = crossings worked on round r
  const tooWide = new Set(), fits = (a, b) => a.w + b.w <= LIMITS.widest && Math.max(a.w, b.w) <= LIMITS.across;
  let on = [], crossings = 0;
  for (let r = 1; r <= rounds; r++) {
    moves[r] = [];
    if (r % 2 === 0) { on = on.filter((s) => s.to >= r); place[r] = on.map((s) => ({ s, at: s.at })); continue; }
    on = on.filter((s) => s.to >= r).sort((a, b) => a.at - b.at);
    const [lo, hi] = clear(r);

    const step = on.map((s) => Math.max(-s.most, Math.min(s.most, Math.round(target(s, r) - s.at))));
    const swap = new Array(on.length).fill(false); // swap[i]: strand i crosses the one to its right
    const nudge = new Array(on.length).fill(0);
    for (let i = 0; i + 1 < on.length; i++) {
      const a = on[i], b = on[i + 1], gap = b.at - a.at - a.w;
      if (middle(a, r) - middle(b, r) < 0.75) continue; // still in order
      if (gap <= 1 && !fits(a, b)) { tooWide.add(`${a.id}|${b.id}`); continue; }
      if (gap === 0) {
        if (!swap[i - 1] && rested(a, b, r)) swap[i] = true;
      } else { step[i] = Math.max(step[i], Math.min(a.most, gap)); step[i + 1] = Math.min(step[i + 1], -Math.min(b.most, gap)); nudge[i] = nudge[i + 1] = 1; }
    }
    on.forEach((s, i) => { if (swap[i] || swap[i - 1]) step[i] = 0; });
    // Nobody may use the same stitches: shorten steps until all the moves fit side by side.
    for (let changed = true; changed;) {
      changed = false;
      on.forEach((s, i) => {
        while (step[i] < 0 && s.at + step[i] < lo) { step[i]++; changed = true; }
        while (step[i] > 0 && s.at + s.w + step[i] > hi) { step[i]--; changed = true; }
      });
      for (let i = 0; i + 1 < on.length; i++) {
        if (swap[i]) continue;
        const a = on[i], b = on[i + 1];
        while (a.at + a.w + Math.max(0, step[i]) > b.at + Math.min(0, step[i + 1])) {
          if (step[i] <= 0 && step[i + 1] >= 0) throw new Error(`Strands "${a.id}" and "${b.id}" overlap at round ${r}.`);
          const needA = Math.abs(target(a, r) - a.at) * (step[i] > 0 ? 1 : 0), needB = Math.abs(target(b, r) - b.at) * (step[i + 1] < 0 ? 1 : 0);
          if (step[i] > 0 && (step[i + 1] >= 0 || needA <= needB)) step[i]--; else step[i + 1]++;
          changed = true;
        }
      }
    }
    /** Will this strand cross a neighbour before a twist would have rested? */
    const crossesSoon = (i) => [[i - 1, i], [i, i + 1]].some(([p, q]) => on[p] && on[q] && middle(on[p], r + on[p].w + on[q].w) - middle(on[q], r + on[p].w + on[q].w) >= 0.75);
    // Work the moves.
    on.forEach((s, i) => {
      if (swap[i]) {
        const b = on[i + 1], over = inFront(s, b);
        moves[r].push({ at: s.at, n: s.w + b.w, name: over ? crossingName(s.w, b.w, 'L') : crossingName(b.w, s.w, 'R') });
        s.last = over ? 'over' : 'under'; b.last = over ? 'under' : 'over';
        s.crossed = b.crossed = s.twisted = b.twisted = r; b.at = s.at; s.at += b.w; crossings++;
      } else if (step[i] && !swap[i - 1]) {
        const d = step[i], n = Math.abs(d), from = d > 0 ? s.at : s.at + d;
        moves[r].push({ at: from, n: s.w + n, name: (purl) => crossingName(s.w, n, d > 0 ? 'L' : 'R', purl), behind: d > 0 ? [s.at, s.at + n] : [s.at + s.w - n, s.at + s.w] });
        s.at += d;
      } else if (s.rope && !swap[i - 1] && !crossesSoon(i) && r - s.twisted >= s.rope && r + 2 < s.to) {
        moves[r].push({ at: s.at, n: s.w, name: crossingName(s.w / 2, s.w / 2, s.ropeLeft ? 'L' : 'R') }); s.twisted = r; crossings++;
      }
    });
    // New strands begin. Ones that start at the same spot sit side by side.
    const born = strands.filter((s) => s.from <= r && s.to >= r + 2 && !s.born && !problems.length).sort((a, b) => middle(a, r) - middle(b, r) || middle(a, r + 6) - middle(b, r + 6));
    for (let i = 0; i < born.length;) {
      let j = i + 1, w = born[i].w, mid = middle(born[i], r) * born[i].w;
      while (j < born.length && middle(born[j], r) - born[j].w / 2 < middle(born[j - 1], r) + born[j - 1].w / 2) { mid += middle(born[j], r) * born[j].w; w += born[j].w; j++; }
      const apart = (a, b, q) => { const d = middle(a, q) - middle(b, q); return Math.abs(d) > 0.2 ? d : 0; };
      const group = born.slice(i, j).sort((a, b) => apart(a, b, r) || apart(a, b, r + 6) || apart(a, b, r + 14));
      let at = Math.round(mid / w - w / 2);
      const [a, b] = clear(r), free = (x) => x >= a && x + w <= b && on.every((s) => s.at + s.w <= x || s.at >= x + w) && moves[r].every((m) => m.at + m.n <= x || m.at >= x + w);
      const shift = [0, -1, 1, -2, 2, -3, 3, -4, 4].find((d) => free(at + d));
      if (shift === undefined) { for (const s of group) s.why ??= [r, `There is no room for ${group.map((s) => `"${s.id}"`).join(' and ')} to start at y = ${((r * height) / rounds).toFixed(1)} cm: ${at < a || at + w > b ? `lines can only reach from x = ${xOf(a).toFixed(1)} to ${xOf(b).toFixed(1)} there` : 'other strands are in the way'}.`]; i = j; continue; } // try again 2 rounds lower
      at += shift;
      for (const s of group) { s.born = r; s.at = at; at += s.w; on.push(s); }
      i = j;
    }
    on.sort((a, b) => a.at - b.at);
    const next = room(Math.min(rounds, r + 1));
    for (const s of on) if (s.at < next[0] + LIMITS.edge || s.at + s.w > next[1] - LIMITS.edge) { problems.push(`"${s.id}" runs off the edge of the knitting at y = ${((r * height) / rounds).toFixed(0)}: there isn't room for all the lines there. End it sooner or move the lines beside it.`); s.to = -1; }
    on.forEach((s) => { const off = Math.abs(s.at - s.ideal[(r - s.from) / 2]); if (off > s.off) { s.off = off; s.offAt = r; } });
    place[r] = on.map((s) => ({ s, at: s.at }));
  }
  for (const pair of tooWide) { const [a, b] = pair.split('|'); problems.push(`"${a}" and "${b}" should cross, but they are too wide. Lines that cross can be ${LIMITS.across} stitches wide at most.`); }
  for (const s of strands) if (!s.born && !problems.length) problems.push(s.why?.[1] || `"${s.id}" is too short to see.`); else if (((s.born - s.from) * height) / rounds > 2) misses.push(`${s.why[1]} It starts at y = ${((s.born * height) / rounds).toFixed(1)} instead.`);
  for (const s of strands) if (s.off > 3.5) {
    const [a, b] = clear(s.offAt), x = s.ideal[(s.offAt - s.from) / 2], start = `"${s.id}" ends up ${((s.off * width) / across).toFixed(1)} cm from where it was drawn at y = ${((s.offAt * height) / rounds).toFixed(0)}. `;
    misses.push(start + (x < a - 1 || x + s.w > b + 1 ? `It is drawn off the knitting there: lines can only reach from x = ${xOf(a).toFixed(1)} to ${xOf(b).toFixed(1)}. Move it in, or start it lower.` : `It moves sideways too fast there, or other lines are in the way: spread that part over more height (for a braid, raise tall), or move the others.`));
  }

  /** Have both strands been knitted straight for long enough to cross? */
  function rested(a, b, r) { return r - Math.max(a.crossed, b.crossed, a.rope ? a.twisted : -99, b.rope ? b.twisted : -99) >= Math.max(LIMITS.rest, a.w + b.w); }
  /** Which of two crossing strands goes in front: a higher `front`, or else whichever's turn it is. */
  function inFront(a, b) {
    if ((a.front ?? 0) !== (b.front ?? 0)) return (a.front ?? 0) > (b.front ?? 0);
    const wants = (s) => (s.last === 'over' ? -1 : s.last === 'under' ? 1 : 0);
    if (wants(a) !== wants(b)) return wants(a) > wants(b);
    return wants(a) === 0 ? true : a.crossed <= b.crossed;
  }

  // ---------- what every other stitch is ----------
  const byId = new Map(strands.map((s) => [String(s.id), s]));
  const fills = (drawing.fills || []).map((f) => {
    if (f.shape?.between) for (const id of f.shape.between) if (!byId.has(String(id))) throw new Error(`A fill is between "${f.shape.between.join('" and "')}", but there is no strand "${id}".`);
    if (f.puff && f.stitch !== 'k') throw new Error('Only a knit fill ("k") can be puffed.');
    if (f.puff > LIMITS.puff) throw new Error(`A puff of ${f.puff} is too much: the fabric would ruckle. Use ${LIMITS.puff} at most.`);
    return { ...f, tile: tileOf(f.stitch) };
  });
  const spots = (r) => new Map(place[r].map(({ s, at }) => [String(s.id), [at, at + s.w]]));
  const covers = (f, c, r, spot) => {
    if (!f.shape.between) return inside(f.shape, xOf(c), yOf(r));
    const [a, b] = f.shape.between.map((id) => spot.get(String(id)) || spot.get([...spot.keys()].find((k) => k.replace(/\.\d+(?='*$)/, '') === String(id)))); // behind() cuts "o<" into "o<", "o<.2"...
    return !!a && !!b && c >= Math.min(a[1], b[1]) && c < Math.max(a[0], b[0]);
  };
  const cells = []; // cells[r][c] = { stitch, strand, fill }
  for (let r = 1; r <= rounds; r++) {
    const [a, b] = room(r), row = cells[r] = [], spot = spots(r);
    for (let c = a; c < b; c++) {
      let stitch = ground(c, r), fill = null;
      for (const f of fills) if (covers(f, c, r, spot)) { stitch = f.tile(c, r); fill = f; }
      row[c] = { stitch, fill, strand: null };
    }
  }
  // An area that shows for only one round, a stitch or two wide, looks like a mistake: give those stitches to the area around them.
  for (let r = 2; r < rounds; r++) for (let c = room(r)[0], end = c; c < room(r)[1]; c = end) {
    const f = cells[r][c].fill; for (end = c + 1; end < room(r)[1] && cells[r][end].fill === f;) end++;
    const around = cells[r - 1][c]?.fill;
    if (end - c <= 3 && around !== undefined && around !== f && Array.from({ length: end - c }, (_, i) => c + i).every((x) => cells[r - 1][x]?.fill === around && cells[r + 1][x]?.fill === around)) for (let x = c; x < end; x++) cells[r][x] = { stitch: (around ? around.tile : ground)(x, r), fill: around, strand: null };
  }
  for (let r = 1; r <= rounds; r++) for (const { s, at } of place[r]) for (let c = at; c < at + s.w; c++) if (cells[r][c]) { cells[r][c].stitch = 'k'; cells[r][c].strand = s; }

  // ---------- bobbles ----------
  for (const k of drawing.knobs || []) {
    const r0 = 2 * Math.floor(Y(k.at[1]) / 2) + 1, c0 = Math.floor(X(k.at[0])), name = k.size === 'small' ? 'mbs' : 'mb';
    const ok = (c, r) => r >= 1 && r <= rounds && c >= clear(r)[0] && c < clear(r)[1] && cells[r][c] && !cells[r][c].strand && !cells[r][c].knob && cells[r][c - 1] && cells[r][c + 1] && !cells[r][c - 1].knob && !cells[r][c + 1].knob && moves[r].every((m) => c < m.at || c >= m.at + m.n);
    const at = [[0, 0], [1, 0], [-1, 0], [0, 2], [0, -2], [1, 2], [-1, 2], [1, -2], [-1, -2], [2, 0], [-2, 0]].find(([dc, dr]) => ok(c0 + dc, r0 + dr));
    if (at) cells[r0 + at[1]][c0 + at[0]].knob = name; else misses.push(`There was no room for the bobble at ${k.at.map((v) => v.toFixed(1)).join(', ')}.`);
  }

  // ---------- puffed areas: where they are on each round, and how many extra stitches they hold ----------
  const puffs = fills.filter((f) => f.puff > 0).map((f) => {
    const runs = [];
    for (let r = 1; r <= rounds; r++) {
      let best = null, start = null;
      const [a, b] = clear(r), free = (c) => { const x = cells[r][c]; return x && c >= a && c < b && x.fill === f && !x.strand && !x.knob && moves[r].every((m) => c < m.at || c >= m.at + m.n); };
      for (let c = 0; c <= across; c++) { if (free(c)) start ??= c; else if (start !== null) { if (!best || c - start > best[1] - best[0]) best = [start, c]; start = null; } }
      runs[r] = best && best[1] - best[0] >= 6 ? best : null;
    }
    // The longest unbroken stretch of rounds that keeps some columns in common.
    let most = null;
    for (let r = 1, from = null, common = null; r <= rounds + 1; r++) {
      const next = runs[r] && (common ? [Math.max(common[0], runs[r][0]), Math.min(common[1], runs[r][1])] : runs[r]);
      if (next && next[1] - next[0] >= 4) { from ??= r; common = next; } else { if (from && (!most || r - from > most[1] - most[0])) most = [from, r]; from = runs[r] ? r : null; common = runs[r]; }
    }
    const extra = new Array(rounds + 2).fill(0);
    if (most) {
      const [from, to] = most, size = (r) => runs[r][1] - runs[r][0], rate = (r) => Math.max(2, Math.floor(size(r) / 6)); // at most 1 new stitch for every 6 on a round
      const aim = (r) => 2 * Math.round((size(r) * f.puff) / 2);
      for (let r = from; r < to; r++) { if (r === from) { extra[r] = 0; continue; } const most = r % 2 ? extra[r - 1] + rate(r) : extra[r - 1]; extra[r] = Math.min(aim(r), most); if (r % 2 === 0) extra[r] = extra[r - 1]; }
      let after = 0; // and down again in time to be gone at the bottom
      for (let r = to - 1; r >= from; r--) { if (extra[r] > after) extra[r] = after; if (r % 2) after = extra[r] + rate(r); else after = Math.max(after, extra[r]); }
      for (let r = from + 1; r < to; r++) if (r % 2 === 0) extra[r] = extra[r - 1];
    }
    return { runs, extra };
  });

  // ---------- write the moves of each round in order ----------
  const out = [];
  for (let r = 1; r <= rounds; r++) {
    const [a, b] = room(r), units = [], row = cells[r], starts = new Map(moves[r].map((m) => [m.at, m]));
    const puffAt = new Map();
    for (const p of puffs) if (p.runs[r] && (p.extra[r] || p.extra[r - 1])) puffAt.set(p.runs[r][0], { to: p.runs[r][1], was: p.extra[r - 1] || 0, now: p.extra[r] });
    for (let c = a; c < b;) {
      const m = starts.get(c), p = puffAt.get(c);
      if (m) {
        const purl = m.behind && Array.from({ length: m.n }, (_, i) => c + i).filter((x) => x >= m.behind[0] && x < m.behind[1] && row[x]?.stitch === 'p').length * 2 > m.behind[1] - m.behind[0];
        units.push({ at: c, n: m.n, names: [typeof m.name === 'function' ? m.name(purl) : m.name] }); c += m.n;
      } else if (p) {
        units.push({ at: c, n: p.to - c, puff: p, names: puffed(p.to - c + p.was, p.now - p.was) }); c = p.to;
      } else { units.push({ at: c, n: 1, names: [row[c].knob || row[c].stitch], raised: !!row[c].strand }); c++; }
    }
    out[r] = { units };
  }
  return { rounds: out, cells, misses, problems, crossings, strands: strands.map(({ id, off }) => ({ id, off })) };
}

/** Knit across `n` stitches, adding (or taking away) `change` of them, evenly spread. Returns the names of the moves. */
export function puffed(n, change) {
  const out = [], many = Math.abs(change);
  if (!change) return Array(n).fill('k');
  const plain = change > 0 ? n : n - 2 * many; // a k2tog uses 2
  if (plain < 0) throw new Error('Too many decreases in one round of a puffed area.');
  for (let i = 0; i <= many; i++) {
    const k = Math.floor(((i + 1) * plain) / (many + 1)) - Math.floor((i * plain) / (many + 1));
    for (let j = 0; j < k; j++) out.push('k');
    if (i < many) out.push(change > 0 ? 'm1' : 'k2tog');
  }
  return out;
}

/**
 * How much narrower crossings make a piece (0.1 = 10%). A crossing of n stitches pulls in proportion to n squared:
 * 0.28 for knit over knit, 0.12 for knit over purl, per stitch of fabric. Fitted to the published sizes of 15 cables
 * in stitches.js; it lands within 0.06 for most of them and is only a starting point. A swatch settles it.
 */
export const pullIn = (rounds, cable, from = 1, to = rounds.length - 1) => {
  let pull = 0, stitches = 0;
  for (let r = from; r <= to; r++) for (const u of rounds[r].units) {
    stitches += u.n;
    const c = u.names.length === 1 && cable(u.names[0]);
    if (c) pull += (c.purl ? 0.12 : 0.28) * (c.front + c.mid + c.back) ** 2;
  }
  return stitches ? pull / stitches : 0;
};
