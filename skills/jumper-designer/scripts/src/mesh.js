// Turns the stitch counts of every round into a net of points joined by threads.
// Each thread's natural length comes from the gauge, so the shape is never drawn by hand:
// if a round has too many stitches, the net simply has too much fabric there and must ruffle.

import { ribWidth } from './plan.js';
import { ellipseFor } from './body.js';

/** Pick rounds spaced about `step` cm apart, always keeping the first and last. */
function sampleRounds(count, rowHeight, step) {
  const n = Math.max(2, Math.round((count * rowHeight) / step) + 1);
  return [...new Set(Array.from({ length: n }, (_, i) => Math.round((i * count) / (n - 1))))];
}

/**
 * Stitch count at a round, averaged over its neighbours. Shaping happens in sudden steps of a stitch,
 * but the fabric's edge is a ramp; a staircase would be longer than the ramp and pucker for no reason.
 */
function smoothed(rounds, r, count) {
  const mid = Math.min(r, rounds.length - 1), reach = Math.min(3, mid, rounds.length - 1 - mid);
  let sum = 0;
  for (let i = mid - reach; i <= mid + reach; i++) sum += count(rounds[i]);
  return sum / (2 * reach + 1);
}

/** Height in cm from the top of a piece to each round (one more entry than rounds). Textured rounds can be taller or shorter. */
function heights(rounds, rh) {
  const y = [0];
  for (const r of rounds) y.push(y.at(-1) + rh * (r.high || 1));
  return y;
}

export function buildMesh(expanded, plan, body) {
  const RIB = ribWidth(plan);
  const spacing = 1.15 * Math.max(0.55, Math.min(1, body.chest / 94)); // cm between points: a finer net for a smaller person
  const sw = 10 / plan.gauge.sts, rh = 10 / plan.gauge.rows;
  const { yoke, body: bodyRounds, arm } = expanded;
  const pos = [], links = [], panels = [];
  const node = (p) => pos.push(p[0], p[1], p[2]) / 3 - 1;
  const widthScale = (kind) => (kind === 'rib' ? RIB : 1);
  const at = (rounds, r) => rounds[Math.min(r, rounds.length - 1)];

  const last = yoke[yoke.length - 1];
  const cols = (sts) => Math.max(5, Math.round((sts * sw) / spacing) + 1);
  const Ms = cols(last.sleeve), neck = plan.frontNeck;
  let Mf = cols(last.front);
  const K = Math.max(1, Math.round((plan.underarm * sw) / 2 / spacing));

  // A V or lowered neck leaves a hole in the front: its edges run down columns `il` and `ir` until row `joinRow`.
  const across = (y) => y.front + (y.gap || 0), openRows = yoke.filter((y) => y.open).length, joinRow = openRows;
  let hole = null;
  if (neck) {
    const wide = across(yoke[joinRow - 1]), centre = Math.max(1, neck.centre);
    let n = Math.max(1, Math.round(((Mf - 1) * centre) / wide));
    if ((Mf - 1 - n) % 2) Mf++;
    hole = { il: (Mf - 1 - n) / 2, ir: (Mf - 1 + n) / 2, centre };
  }

  // ---- starting positions: a loose guess that the simulation then settles ----
  const [neckA, neckB] = ellipseFor((yoke[0].total + (yoke[0].gap || 0)) * sw * RIB, 1.15);
  const fold = plan.neckFold || 0; // the rounds that fold down over the neck are drawn as a second layer, further on
  const yokeDepth = (yoke.length - fold) * rh;
  const [bodyA, bodyB] = ellipseFor(expanded.bodySts * sw, 1.4);
  const armR = (expanded.sleeveSts * sw) / (2 * Math.PI);
  const pitY = Math.min(body.joint[1] - body.armR, -yokeDepth * 0.72);
  const lerp = (a, b, t) => a + (b - a) * t;
  const armPoint = (side, along, turn, r) => {
    // turn 0 = top of the arm, positive = towards the back
    const d = body.armDir, up = [-d[1], d[0]];
    const c = Math.cos(turn) * r, s = -Math.sin(turn) * r;
    return [side * (body.joint[0] + d[0] * along + up[0] * c), body.joint[1] + d[1] * along + up[1] * c, body.joint[2] + s];
  };
  const armStart = Math.max(3, armR * 0.9);
  // Angles on the body ellipse where the front meets the sleeves.
  const edgeAngle = (1 - plan.underarm / (expanded.bodySts / 2)) * (Math.PI / 2);
  const armEdge = Math.PI * (1 - plan.underarm / expanded.sleeveSts);

  function yokeStart(panel, s, t) {
    const n = { ...yoke[0], front: across(yoke[0]) }, tot = n.front + n.back + 2 * n.sleeve;
    const share = { front: (n.front) / tot, back: (n.back) / tot, sleeve: (n.sleeve) / tot };
    const centre = { front: 0, left: 0.5 * share.front + 0.5 * share.sleeve, back: 0.5, right: -(0.5 * share.front + 0.5 * share.sleeve) }[panel];
    const w = panel === 'front' ? share.front : panel === 'back' ? share.back : share.sleeve;
    const a = 2 * Math.PI * (centre + (s * w) / 2);
    const top = [neckA * Math.sin(a), 0.5, neckB * Math.cos(a)];
    let end;
    if (panel === 'front') { const q = s * edgeAngle; end = [bodyA * Math.sin(q), pitY, bodyB * Math.cos(q)]; }
    else if (panel === 'back') { const q = Math.PI + s * edgeAngle; end = [bodyA * Math.sin(q), pitY, bodyB * Math.cos(q)]; }
    else end = armPoint(panel === 'left' ? 1 : -1, armStart, (panel === 'left' ? s : -s) * armEdge, armR);
    return [lerp(top[0], end[0], t), lerp(top[1], end[1], t) + Math.sin(t * Math.PI) * 3, lerp(top[2], end[2], t)];
  }

  // ---- yoke: front, left sleeve, back, right sleeve, seen from outside, left to right ----
  const order = ['front', 'left', 'back', 'right'];
  const key = (p) => (p === 'left' || p === 'right' ? 'sleeve' : p);
  const colsOf = (p) => (key(p) === 'sleeve' ? Ms : Mf);
  const yRows = sampleRounds(yoke.length - fold, rh, spacing).map((r) => r + fold);
  const foldEnd = fold ? yRows.reduce((b, r, i) => (i > 0 && Math.abs(r - 2 * fold) < Math.abs(yRows[b] - 2 * fold) ? i : b), 1) : 0;
  if (fold) yRows[foldEnd] = 2 * fold; // a row of points where the folded layer ends
  if (hole) { // a row of points exactly where the front joins up
    const near = yRows.reduce((b, r, i) => (i > 0 && i < yRows.length - 1 && Math.abs(r - joinRow) < Math.abs(yRows[b] - joinRow) ? i : b), 1);
    yRows[near] = joinRow;
  }
  /** Positions across a yoke panel at round r, in stitches from its middle. NaN inside the hole. */
  function yokeXs(p, r) {
    const wide = (y) => (p === 'front' ? across(y) : y[key(p)]);
    const M = colsOf(p), half = (plan.circular ? wide(at(yoke, r)) : smoothed(yoke, r, wide)) / 2; // a circular yoke is smooth already
    if (p !== 'front' || !hole || r > joinRow) return Array.from({ length: M }, (_, c) => ((2 * c) / (M - 1) - 1) * half);
    const upper = yoke.slice(0, joinRow), edge = Math.max(hole.centre, r === joinRow ? 0 : smoothed(upper, r, (y) => y.gap)) / 2;
    return Array.from({ length: M }, (_, c) => {
      if (c <= hole.il) return -half + ((half - edge) * c) / hole.il;
      if (c >= hole.ir) return edge + ((half - edge) * (c - hole.ir)) / (M - 1 - hole.ir);
      return r < joinRow ? NaN : -edge + (2 * edge * (c - hole.il)) / (hole.ir - hole.il);
    });
  }
  /** Is there a hole in the fabric between columns c1 and c2 at these rounds? */
  const inHole = (p, r1, r2, c1, c2) => hole && p.name === 'front' && p.part === 'yoke' && Math.min(r1, r2) < joinRow && c1 < hole.ir && c2 > hole.il;
  const grids = Object.fromEntries(order.map((p) => [p, []]));
  for (const r of yRows) {
    const t = (r - fold) / (yoke.length - fold);
    const ring = order.map((p) => { const xs = yokeXs(p, r), M = colsOf(p); return xs.map((x, c) => (c === M - 1 ? null : Number.isNaN(x) ? -1 : node(yokeStart(p, x / xs[M - 1], t)))); });
    ring.forEach((ids, i) => { ids[ids.length - 1] = ring[(i + 1) % 4][0]; });
    order.forEach((p, i) => grids[p].push(ring[i]));
  }
  for (const p of order) {
    panels.push({ name: p, part: 'yoke', ids: grids[p], rows: yRows.map((r) => ({ round: r, y: r * rh, scale: widthScale(at(yoke, r).kind), xs: yokeXs(p, r), ...(hole && p === 'front' && r < joinRow && { open: hole.ir }) })) });
  }

  // ---- underarm stitches: one shared row of new points on each side ----
  const pit = { left: [], right: [] };
  for (const side of ['left', 'right']) {
    const sign = side === 'left' ? 1 : -1;
    for (let i = 1; i < 2 * K; i++) {
      const q = Math.PI / 2 + ((i - K) / K) * (Math.PI / 2 - edgeAngle);
      pit[side].push(node([sign * bodyA * Math.sin(q), pitY - 1, bodyB * Math.cos(q)]));
    }
  }

  // ---- everything below the split: two body panels and two sleeves ----
  function lower(name, part, rounds, topRow, topXs, place, seamWith) {
    const rows = sampleRounds(rounds.length, rh, spacing).filter((r, i) => i === 0 || r > 0);
    const n = topRow.length, topW = topXs[n - 1], ys = heights(rounds, rh);
    const startSts = part === 'body' ? expanded.bodySts : expanded.sleeveSts;
    const ids = [topRow], meta = [{ round: 0, y: 0, scale: widthScale(rounds[0].kind), xs: topXs }];
    for (const r of rows.slice(1)) {
      const round = at(rounds, r), grow = smoothed(rounds.filter((x) => x.kind === round.kind), round.kind === 'rib' ? 0 : r, (x) => x.wide) / startSts;
      const row = topXs.map((x, c) => (c === n - 1 ? null : node(place(x / topW, ys[r]))));
      ids.push(row);
      meta.push({ round: r, y: ys[r], scale: widthScale(round.kind), xs: topXs.map((x) => x * grow) });
    }
    const panel = { name, part, ids, rows: meta };
    panels.push(panel);
    if (seamWith === 'self') for (const row of ids.slice(1)) row[n - 1] = row[0];
    return panel;
  }
  const extend = (xs, extra) => { // add the underarm half on both sides of a panel's bottom row
    const e = xs[xs.length - 1];
    const add = Array.from({ length: K }, (_, i) => e + (extra * (i + 1)) / K);
    return [...add.map((v) => -v).reverse(), ...xs, ...add];
  };
  const bottom = (p) => grids[p][grids[p].length - 1];
  const bottomXs = (p) => panels.find((q) => q.name === p && q.part === 'yoke').rows.at(-1).xs;
  const ua = plan.underarm / 2;
  // pit.left runs front -> back; pit.right runs front -> back too.
  const frontTop = [...pit.right.slice(0, K).reverse(), ...bottom('front'), ...pit.left.slice(0, K)];
  const backTop = [...pit.left.slice(K - 1), ...bottom('back'), ...pit.right.slice(K - 1).reverse()];
  const bodyPlace = (offset) => (s, d) => {
    const q = offset + s * (Math.PI / 2);
    return [bodyA * Math.sin(q), pitY - d, bodyB * Math.cos(q)];
  };
  const f = lower('front', 'body', bodyRounds, frontTop, extend(bottomXs('front'), ua), bodyPlace(0));
  const b = lower('back', 'body', bodyRounds, backTop, extend(bottomXs('back'), ua), bodyPlace(Math.PI));
  f.ids.forEach((row, i) => { if (i) { row[row.length - 1] = b.ids[i][0]; b.ids[i][b.ids[i].length - 1] = row[0]; } });

  for (const side of ['left', 'right']) {
    const sign = side === 'left' ? 1 : -1;
    // Left sleeve runs front -> back seen from outside; right sleeve runs back -> front.
    const near = side === 'left' ? pit.left.slice(0, K).reverse() : pit.right.slice(K - 1);
    const far = side === 'left' ? pit.left.slice(K - 1).reverse() : pit.right.slice(0, K);
    const top = [...near, ...bottom(side), ...far];
    const start = armR, end = Math.max(body.wristR + 0.6, (arm.at(-1).wide * sw * RIB) / (2 * Math.PI));
    const len = heights(arm, rh).at(-1);
    lower(side, 'sleeve', arm, top, extend(bottomXs(side), ua),
      (s, d) => armPoint(sign, armStart + d, sign * s * Math.PI, lerp(start, end, d / len)), 'self');
  }

  // ---- the neckband, picked up around the opening of a shaped neck ----
  const flat = [];
  if (hole) {
    const M = Mf, top = 0, J = yRows.indexOf(joinRow), g = grids.front, mid = Math.floor((hole.il + hole.ir + 1) / 2);
    // Round the opening from the centre front: up the wearer's left edge, over the shoulder, across the back, and down again.
    const ring = [
      ...g[J].slice(mid, hole.ir), ...Array.from({ length: J }, (_, i) => g[J - i][hole.ir]), ...g[top].slice(hole.ir, M - 1),
      ...['left', 'back', 'right'].flatMap((p) => grids[p][top].slice(0, -1)),
      ...g[top].slice(0, hole.il), ...Array.from({ length: J }, (_, i) => g[i][hole.il]), ...g[J].slice(hole.il, mid),
    ];
    // The point of the jumper just inside each of those, so that the band can be kept flat instead of flipping over.
    const inside = [
      ...g[J + 1].slice(mid, hole.ir), ...Array.from({ length: J }, (_, i) => g[J - i][hole.ir + 1]), ...g[1].slice(hole.ir, M - 1),
      ...['left', 'back', 'right'].flatMap((p) => grids[p][1].slice(0, -1)),
      ...g[1].slice(0, hole.il), ...Array.from({ length: J }, (_, i) => g[i][hole.il - 1]), ...g[J + 1].slice(hole.il, mid),
    ];
    ring.push(ring[0]);
    const at3 = (id) => pos.slice(id * 3, id * 3 + 3), along = [0];
    for (let i = 1; i < ring.length; i++) along.push(along[i - 1] + Math.max(0.05, Math.hypot(...at3(ring[i]).map((v, k) => v - at3(ring[i - 1])[k]))));
    const rows = sampleRounds(neck.bandRounds, rh, spacing), point = neck.centre < 2;
    // At the point of a V, 2 stitches are decreased on every round.
    const sts = (r) => neck.bandSts - (point ? 2 * (neck.bandRounds - r) : 0);
    const inward = ring.map((id) => { const [x, , z] = at3(id); return z > 0 ? [-Math.sign(x) * Math.min(0.8, Math.abs(x) / 8), 0.7, 0] : [0, 1, 0]; });
    const ids = rows.map((r) => (r === neck.bandRounds ? ring : ring.map((id, c) => (c === ring.length - 1 ? null : node(at3(id).map((v, k) => v + inward[c][k] * (neck.bandRounds - r) * rh))))));
    ids.forEach((row) => { row[row.length - 1] = row[0]; });
    inside.forEach((id, i) => { for (const [k, r] of rows.slice(0, -1).entries()) flat.push([ids[k][i], id, Math.hypot(...at3(id).map((v, q) => v - at3(ring[i])[q])) + (neck.bandRounds - r) * rh]); });
    panels.push({ name: 'neck', part: 'band', ids, rows: rows.map((r) => ({ round: r, y: r * rh, scale: RIB, xs: along.map((a) => (a / along.at(-1) - 0.5) * sts(r)) })) });
  }

  // ---- the folded layer of a turtleneck or cowl: it hangs just outside the layer it covers ----
  const follow = [];
  if (fold) {
    const ring = (r) => order.flatMap((p) => grids[p][r].slice(0, -1));
    const along = order.flatMap((p) => { const xs = yokeXs(p, fold), before = order.slice(0, order.indexOf(p)).reduce((s, q) => s + yoke[0][key(q)], 0); return xs.slice(0, -1).map((x) => x + xs.at(-1) + before - plan.castOn / 2); });
    const ids = yRows.slice(0, foldEnd + 1).map((r, i) => {
      const under = ring(i); if (!i) return [...under, under[0]];
      const row = under.map((id) => { const over = node(pos.slice(id * 3, id * 3 + 3)); follow.push([over, id, 0.7 + 0.05 * (r - fold) * rh]); return over; });
      return [...row, row[0]];
    });
    panels.push({ name: 'neck', part: 'band', follows: true, ids, rows: yRows.slice(0, foldEnd + 1).map((r) => ({ round: r - fold, y: (r - fold) * rh, scale: RIB, xs: [...along, along[0] + plan.castOn] })) });
  }

  // ---- threads ----
  const D = (p, r1, c1, r2, c2) => {
    const a = p.rows[r1], q = p.rows[r2];
    const scale = (a.scale + q.scale) / 2;
    if ((p.part === 'body' || p.part === 'sleeve' || plan.circular) && r1 !== r2) {
      // Below the armholes the pieces are tubes, so columns run straight down the tube. In a circular yoke they fan out evenly.
      const across = c1 === c2 ? 0 : ((Math.abs(a.xs[c1] - a.xs[c2]) + Math.abs(q.xs[c1] - q.xs[c2])) / 2) * sw * scale;
      return Math.hypot(across, a.y - q.y);
    }
    return Math.hypot((a.xs[c1] - q.xs[c2]) * sw * scale, a.y - q.y);
  };
  const link = (a, b, rest, stiff, type) => { if (a !== b) links.push([a, b, rest, stiff, type]); };
  for (const [a, b, rest] of flat) link(a, b, rest, 0.4, 1);
  for (const p of panels) {
    if (p.follows) continue;
    const R = p.ids.length, C = p.ids[0].length;
    const tie = (r1, c1, r2, c2, stiff, type) => {
      if (r2 >= R || c2 >= C || c2 < 0 || p.ids[r1][c1] < 0 || p.ids[r2][c2] < 0) return;
      if (inHole(p, p.rows[r1].round, p.rows[r2].round, Math.min(c1, c2), Math.max(c1, c2))) return;
      link(p.ids[r1][c1], p.ids[r2][c2], D(p, r1, c1, r2, c2), stiff, type);
    };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      tie(r, c, r, c + 1, 1, 0);
      tie(r, c, r + 1, c, 1, 0);
      if (c + 1 < C) { tie(r, c, r + 1, c + 1, 0.4, 0); tie(r, c + 1, r + 1, c, 0.4, 0); }
      const doubled = fold > 0 && p.part === 'yoke' && p.rows[r].round <= 2 * fold; // two layers bend less easily than one
      tie(r, c, r, c + 2, doubled ? 0.7 : 0.1, 1);
      if (doubled) { tie(r, c, r, c + 4, 0.5, 1); tie(r, c, r + 3, c, 0.3, 1); }
      tie(r, c, r + 2, c, 0.15, 1);
      // Sleeves hang in long soft folds, so resist short crinkles along them.
      if (p.part === 'sleeve') for (const k of [4, 7]) tie(r, c, r + k, c, 0.2, 1);
    }
  }
  // The jumper is seamless, so the fabric is just as springy where two panels meet.
  for (const p of panels) for (const q of panels) {
    if (p.part !== q.part || p.ids[1].at(-1) !== q.ids[1][0]) continue;
    p.ids.forEach((row, r) => {
      const other = q.ids[r], C = row.length;
      if (row.at(-1) !== other[0]) return;
      const bend = (c, d, stiff) => { if (row[C - 1 - c] >= 0 && other[d] >= 0) link(row[C - 1 - c], other[d], D(p, r, C - 1 - c, r, C - 1) + D(q, r, 0, r, d), stiff, 1); };
      bend(1, 1, 0.3); bend(2, 2, 0.15);
    });
  }
  return { neckRows: yRows.filter((r) => r <= plan.neckRounds).length, pos: Float32Array.from(pos), links, follow, panels, stitchWidth: sw, rowHeight: rh };
}
