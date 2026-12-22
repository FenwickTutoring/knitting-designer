// A circular yoke: instead of four raglan lines, whole rounds of increases spread evenly right round the neck.
//
// plan.circular = [{ times, chart: [lines] }]   the yoke's rounds in order, after the neckband, in the language of knit.js.
//   Each line is worked `times` times round. It may add stitches ('k2 m1'), which a stitch pattern in the library may not.
// The first stitch of a round is at the centre back. plan.split then says how the last round is shared out.
import { moveOf, parseRound } from './knit.js';

// Blocking (wetting and shaping) lets knitted stitches settle narrower or wider than the tension square, but only so far.
const NARROWEST = 0.68, WIDEST = 1.15;

/** Knit the yoke on paper: every round as { total, moves: [{ name, was, now }] }, positions in stitches from the start of the round. */
export function ringRounds(plan) {
  let have = plan.castOn;
  return plan.circular.flatMap(({ times, chart }) => chart.map((line) => {
    const names = parseRound(line).flatMap((u) => u.moves), moves = [];
    let used = 0, made = 0;
    for (let t = 0; t < times; t++) for (const name of names) {
      const m = moveOf(name), count = (from, n) => Array.from({ length: n + 1 }, (_, i) => from + i);
      moves.push({ name, was: count(used, m.uses), now: count(made, m.makes) });
      used += m.uses; made += m.makes;
    }
    if (used !== have) throw new Error(`A yoke round uses ${used} stitches, but there are ${have}: ${line}`);
    have = made;
    return { total: made, moves };
  }));
}

/**
 * How wide each round lies once blocked, in stitches of the tension square. A round of increases adds its stitches all at once,
 * but the fabric evens itself out into a smooth cone, as far as the stitches can give. Think of a string pulled tight between
 * "as narrow as they go" and "as wide as they go". If there are more stitches than can settle, the extra stays and ruffles in 3D.
 */
export function blockedWidths(totals, neck) {
  const end = totals.length - 1, w = totals.map((_, i) => neck + ((totals[end] - neck) * (i + 1)) / (end + 1));
  w[end] = totals[end];
  const fit = (x, i) => Math.max(totals[i] * NARROWEST, Math.min(totals[i] * WIDEST, x));
  for (let pass = 0, moved = 1; moved > 0.001 && pass < 20000; pass++) {
    moved = 0;
    for (let i = 0; i < end; i++) { const next = fit(((i ? w[i - 1] : neck) + w[i + 1]) / 2, i); moved = Math.max(moved, Math.abs(next - w[i])); w[i] = next; }
  }
  return w;
}

/** The yoke rows for expand(). front, back and sleeve are each section's share of the round; `ring` is all of it. */
export function circularYoke(plan) {
  const { front, back, sleeve } = plan.split, all = front + back + 2 * sleeve, rounds = ringRounds(plan), widths = blockedWidths(rounds.map((r) => r.total), plan.castOn);
  const row = (kind, total, ring, more) => ({ front: (ring * front) / all, back: (ring * back) / all, sleeve: (ring * sleeve) / all, gap: 0, total, ring, kind, open: false, joined: true, ...more });
  const ribbing = Array.from({ length: plan.neckRounds }, () => row('rib', plan.castOn, plan.castOn, { moves: null }));
  return [...ribbing, ...rounds.map((r, i) => row('plain', r.total, widths[i], { moves: r.moves, inc: r.total !== (i ? rounds[i - 1].total : plan.castOn) }))];
}

/** Where a piece's middle is, as a share of the round from the centre back. Seen from outside the order is back, right sleeve, front, left sleeve. */
const middleOf = ({ front, back, sleeve }, name) => ({ back: 0, front: 0.5, right: (back + sleeve) / 2 / (front + back + 2 * sleeve), left: 1 - (back + sleeve) / 2 / (front + back + 2 * sleeve) })[name];

/** The moves of yoke round r that show on one piece, in stitches from its middle, out to `half` each side. */
export function circularMoves(plan, yoke, name, r, half) {
  const y = yoke[r], above = yoke[r - 1] || y, middle = middleOf(plan.split, name), out = [];
  const place = (row, turn) => (u) => (u / row.total + turn - middle) * row.ring;
  const rib = (_, i) => ({ name: i % (plan.rib === '1x1' ? 2 : 4) < (plan.rib === '1x1' ? 1 : 2) ? 'k' : 'p', was: [i, i + 1], now: [i, i + 1] });
  const moves = y.moves || Array.from({ length: y.total }, rib);
  for (const turn of [-1, 0, 1]) { // the round has no ends, so look one turn either way too
    const now = place(y, turn), was = place(above, turn);
    for (const m of moves) if (now(m.now.at(-1)) > -half - 1 && now(m.now[0]) < half + 1) out.push({ name: m.name, was: m.was.map(was), now: m.now.map(now) });
  }
  return out;
}
