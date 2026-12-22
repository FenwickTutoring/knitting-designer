// A jumper with pictures drawn in cables. Works out every stitch of every round of every piece, from the neckband to the
// ribbing. The written pattern, the charts and the 3D model are all made from this one list, so they can't disagree.
//
// design.picture = { back, front, sleeve: drawings (see art.js), any can be left out;  ground: 'p' or 'k' for pieces without one;
//                    pull: { back, front, sleeve }  how much each piece draws in, if it has been measured (0.1 = 10% narrower) }
import { checkDrawing, compileArt, LIMITS, pullIn } from './art.js';
import { makePlan } from './designer.js';
import { expand } from './plan.js';
import { moveOf } from './knit.js';
import { makeFabric } from './garment.js';

const cableOf = (name) => moveOf(name)?.cable;
const keyOf = (name) => (name === 'left' || name === 'right' ? 'sleeve' : name);

/**
 * How many stitches a piece has on every round, counting from 1 after the round that places the markers.
 * `wide` is the room it fills, in plain stitches. sts is a little more, to make up for what the cables draw in.
 */
function countsFor(key, plan, e, pull) {
  const marker = plan.neckRounds, yoke = e.yoke.slice(marker), Y = yoke.length - 1, lower = key === 'sleeve' ? e.arm : e.body, below = lower.filter((r) => r.kind === 'plain').length;
  const wide = [], sts = [], share = key === 'sleeve' ? 1 : 0.5, want = (w) => w + 2 * Math.round((w * pull) / (1 - pull) / 2);
  for (let r = 0; r <= Y; r++) wide[r] = yoke[r][key];
  sts[0] = wide[0];
  // Extra stitches go in at the two edges, 1 a side at a time, on rounds that aren't raglan increases.
  for (let r = 1; r <= Y; r++) {
    const raglan = wide[r] - wide[r - 1];
    sts[r] = sts[r - 1] + (raglan || (sts[r - 1] + 2 <= want(wide[r]) && r > 1 ? 2 : 0));
  }
  const across = e.atSplit[key], pads = plan.underarm;
  for (let r = Y + 1; r <= Y + below; r++) wide[r] = lower[r - Y - 1].wide * share;
  // The rest of the extra stitches are cast on under the arm.
  const full = sts[Y] + pads + Math.max(0, want(across + pads) - sts[Y] - pads);
  for (let r = Y + 1; r <= Y + below; r++) sts[r] = full - Math.round((wide[Y + 1] - wide[r]) / 2) * 2;
  if (key === 'sleeve') { const gone = e.sleeveSts - lower[0].wide; for (let r = Y + 1; r <= Y + below; r++) sts[r] -= gone; }
  return { Y, below, rounds: Y + below, wide, sts, cast: full - sts[Y] };
}

function compilePiece(key, drawing, ground, plan, e, pull) {
  if (drawing) checkDrawing(drawing, key);
  const counts = countsFor(key, plan, e, pull), { Y, rounds, sts, cast } = counts, left = Math.floor(cast / 2), across = sts[Y + 1];
  // The columns that exist on a round. An odd number cast on under the arms puts the odd one on the right.
  const room = (r) => { const from = r <= Y ? left + (sts[Y] - sts[r]) / 2 : (across - sts[r]) / 2; return [from, from + sts[r]]; };
  const art = compileArt(drawing || { size: [1, 1], ground }, { rounds, across, room });
  const lines = [], blocked = new Set();
  /** Say which line is in the way of the shaping, once each. The jumper is still drawn, so there is something to look at. */
  const inTheWay = (u, r) => { const id = art.cells[r][u.at + (u.at < across / 2 ? u.n - 1 : 0)]?.strand?.id; if (blocked.has(id)) return; blocked.add(id); art.problems.push(`${id === undefined ? 'A puffed area' : `"${id}"`} is too close to the ${r <= Y ? 'raglan line' : 'edge, where the sleeve gets narrower,'} at y = ${((r * drawing.size[1]) / rounds).toFixed(1)}. Move it nearer the middle, or end it sooner.`); };
  for (let r = 1; r <= rounds; r++) {
    const units = art.rounds[r].units, [a, b] = room(r), more = (sts[r] - sts[r - 1]) / 2;
    let list = units.map((u) => ({ ...u }));
    if (r <= Y) { // the knit stitch beside each marker, and the new stitches just inside it
      const near = more > 0 ? [0, 1, -2, -1] : [0, -1], big = near.map((i) => list.at(i)).filter((u) => u.n !== 1);
      if (big.length) big.forEach((u) => inTheWay(u, r)); else {
        list[0].names = ['k']; list.at(-1).names = ['k'];
        if (more > 0) { const made = (u, name) => { u.names = [u.names[0] === 'p' ? 'm1p' : name]; }; made(list[1], 'm1l'); made(list.at(-2), 'm1r'); }
      }
    } else if (key === 'sleeve' && r > Y + 1) { // a knit stitch each side of the underarm line, and the decreases just inside them
      const big = [0, 1, -2, -1].map((i) => list.at(i)).filter((u) => u.n !== 1);
      if (big.length) big.forEach((u) => inTheWay(u, r)); else {
        list[0].names = ['k']; list.at(-1).names = ['k'];
        if (more < 0) { const p = list[2].names[0] === 'p'; list[1].names = [p ? 'p2tog' : 'k2tog']; list.at(-2).names = [p ? 'p2tog' : 'ssk']; }
      }
    }
    lines[r] = { units: list, from: a, to: b };
  }
  // have[r] = the stitches really on the needle after round r, counting the extra ones inside puffed areas.
  const have = [sts[0]];
  for (let r = 1; r <= rounds; r++) have[r] = lines[r].units.reduce((n, u) => n + u.names.reduce((m, name) => m + moveOf(name).makes, 0), 0);
  const pads = [Math.floor(cast / 2), Math.ceil(cast / 2)]; // cast on under each arm, in knitting order
  return { key, drawing: drawing || null, ...counts, have, pads, across, room, lines, art };
}

/** Turn a design with a picture into the finished list of stitches. Throws, in plain words, if it can't be knitted. */
export function pictureJumper(design) {
  const picture = design.picture, made = makePlan({ ...design, texture: null, motif: null, band: null, stripes: null }), { plan, measurements } = made;
  if (plan.frontNeck) throw new Error('A cable picture needs a round neck: choose crew, high, turtle, funnel, cowl or wide.');
  if (plan.yoke.some((s) => s.every < 2)) throw new Error('A cable picture needs its raglan increases no more often than every 2nd round.');
  const e = expand(plan), ground = picture.ground || 'k', pieces = {}, notes = [...made.notes], pull = {};
  for (const key of ['back', 'front', 'sleeve']) {
    const drawing = picture[key], own = picture.pull?.[key];
    let p = own ?? 0;
    pieces[key] = compilePiece(key, drawing, ground, plan, e, p);
    if (drawing && own === undefined) for (let i = 0; i < 3; i++) { // the extra stitches move the cables a little, so go round again
      const next = Math.min(0.2, pullIn(pieces[key].art.rounds, cableOf));
      if (Math.abs(next - p) < 0.004) break;
      p = next; pieces[key] = compilePiece(key, drawing, ground, plan, e, p);
    }
    pull[key] = p;
    for (const text of pieces[key].art.problems) notes.push({ level: 'bad', text: `${key}: ${text}` });
    for (const text of pieces[key].art.misses) notes.push({ level: 'warn', text: `${key}: ${text}` });
  }
  const jumper = { design, plan, measurements, gauge: made.gauge, lengths: made.lengths, e, pieces, notes, pull, ground };
  for (const p of Object.values(pieces)) p.edges = edgesOf(p);
  return jumper;
}

/**
 * Where every stitch sits, in plain stitches from the middle of its piece: edges[r] = the sides of the stitches on round r.
 * Stitches share the room evenly, except in a puffed area, where the extra ones are squeezed into the space they grew from.
 */
function edgesOf(p) {
  const all = [];
  for (let r = 0; r <= p.rounds; r++) {
    const wide = p.wide[r], unit = wide / p.sts[r], row = [-wide / 2];
    if (r === 0) for (let i = 0; i < p.sts[0]; i++) row.push(row.at(-1) + unit);
    else for (const u of p.lines[r].units) {
      const makes = u.names.reduce((n, m) => n + moveOf(m).makes, 0), step = (u.n * unit) / makes;
      for (let i = 0; i < makes; i++) row.push(row.at(-1) + step);
    }
    all.push(row);
  }
  return all;
}

/** The moves of one round for the drawing: [{ name, was, now }], as fabric.js wants them. r counts from 1. */
export function movesOn(p, r) {
  const before = p.edges[r - 1], after = p.edges[r], [first, last] = r === p.Y + 1 ? p.pads : [0, 0], out = [];
  let used = 0, made = 0;
  for (const u of p.lines[r].units) for (const name of u.names) {
    const m = moveOf(name), now = after.slice(made, made + m.makes + 1);
    if (made < first || made >= p.have[r] - last) { out.push({ name, was: now, now }); made += m.makes; continue; } // cast on under the arm
    const was = before.slice(used, used + m.uses + 1); used += m.uses; made += m.makes;
    out.push({ name, was: was.length > 1 || !m.uses ? was : now, now, raised: u.raised });
  }
  return out;
}

/** How far each puffed area swells out, in cm: [{ round, x, wide, lift }] with x and wide in plain stitches. */
export function swells(p, gauge) {
  const out = [], st = 10 / gauge.sts;
  for (let r = 1; r <= p.rounds; r++) {
    let at = 0;
    for (const u of p.lines[r].units) {
      const makes = u.names.reduce((n, m) => n + moveOf(m).makes, 0);
      if (u.puff) {
        const x1 = p.edges[r][at], x2 = p.edges[r][at + makes], extra = u.puff.now / u.n;
        // A strip a share `extra` longer than its gap bows out by width x sqrt(3/8 x extra). Real fabric also spreads
        // sideways, and is held in above and below, so only about half of that is drawn.
        out.push({ round: r, x: (x1 + x2) / 2, wide: x2 - x1, lift: 0.5 * (x2 - x1) * st * Math.sqrt(0.375 * extra) });
      }
      at += makes;
    }
  }
  // Fabric changes shape gently, so blend each round with the few above and below it.
  return out.map((s) => {
    const near = out.filter((q) => Math.abs(q.round - s.round) <= 4 && Math.abs(q.x - s.x) < s.wide / 2), mean = (k) => near.reduce((n, q) => n + q[k], 0) / near.length;
    return { ...s, x: mean('x'), wide: mean('wide'), lift: (mean('lift') * near.length) / 9 };
  });
}

/** The jumper's fabric for the 3D view: the very stitches the pattern is written from. */
export function pictureFabric(jumper, design) {
  const { plan, pieces, gauge } = jumper, base = makeFabric(plan, design), marker = plan.neckRounds;
  const humps = Object.fromEntries(Object.entries(pieces).map(([k, p]) => { const by = []; for (const s of swells(p, gauge)) (by[s.round] ??= []).push(s); return [k, by]; }));
  /** Which round of its piece is round r of a panel? null = ribbing. */
  const roundOf = (panel, r) => {
    if (panel.part === 'band') return null;
    const p = pieces[keyOf(panel.name)], n = panel.part === 'yoke' ? r - marker : p.Y + 1 + r;
    return n < 0 || n > p.rounds ? null : n;
  };
  function movesAt(panel, r, half) {
    const n = roundOf(panel, r), p = pieces[keyOf(panel.name)];
    if (n === null) return base.movesAt(panel, r, half);
    const own = n ? movesOn(p, n) : p.edges[0].slice(1).map((x, i) => ({ name: 'k', was: [p.edges[0][i], x], now: [p.edges[0][i], x] }));
    const from = own[0].now[0], to = own.at(-1).now.at(-1), edge = (x) => ({ name: 'k', was: [x, x + 1], now: [x, x + 1] });
    if (panel.part === 'yoke') return [edge(from - 2), edge(from - 1), ...own, edge(to), edge(to + 1)]; // so no gap shows along the raglan lines
    const beside = (x) => ({ name: p.drawing?.ground === 'k' || (!p.drawing && jumper.ground === 'k') ? 'k' : 'p', was: [x, x + 1], now: [x, x + 1] });
    return [beside(from - 1), ...own, beside(to)];
  }
  function swellAt(panel, x, round) {
    const n = roundOf(panel, Math.round(round - 0.5));
    let up = 0;
    if (n !== null) for (const s of humps[keyOf(panel.name)][n] || []) { const u = (2 * (x - s.x)) / s.wide; if (Math.abs(u) < 1) up = Math.max(up, s.lift * (1 - u * u)); }
    return up;
  }
  const past = ({ part }) => (part === 'band' ? {} : part === 'yoke' ? { below: 6 } : { above: 6 });
  return { ...base, movesAt, swellAt, past, lowLight: true, textured: true, fine: false, entrelac: null };
}
export { keyOf, LIMITS };
