// A "plan" is the handful of numbers that fully define a top-down raglan jumper.
// Everything goes through it: descriptions become plans, written patterns are read
// back into plans, and the 3D model and the instructions are both made from plans.
//
// plan = {
//   gauge: { sts, rows }           per 10 cm, in the main fabric of the yoke
//   castOn, neckRounds, rib        ribbed neckband; rib is '1x1' or '2x2'. neckRounds is 0 when the front neck is shaped.
//   neckFold                       how many of the neckRounds fold down over the rest (a turtleneck or cowl), or left out
//   split: { front, back, sleeve }  stitches between the 4 markers (sleeve = one sleeve)
//   frontNeck: null, or for a V or lowered neck (the yoke starts flat, with a gap at the front):
//     { rows      rows worked back and forth before joining into a round (an odd number, so it ends on the right side)
//       start     row of the first increase at the neck edges
//       incs      [{ every, times }]  those increases
//       centre    stitches cast on at the centre front when joining (0 or 1 makes a V)
//       bandSts, bandRounds }        the ribbed band picked up afterwards
//   yoke: [{ every, times, body, sleeve, by }]   e.g. every 2nd round, 25 times, on body and sleeves.
//                                  An increase round adds `by` stitches (normally 1) each side of each marker.
//   yokePlain                      plain rounds after the last increase
//   underarm                       stitches cast on under each arm
//   circular                       instead of `yoke`, for a circular yoke: see circular.js. split is then the counts when dividing.
//   body:   { rounds, hemRounds, shape }   shape: null, or waist shaping as [{ round, add }], stitches added (or taken away) at the sides
//   sleeve: { rounds, cuffRounds, decEvery, decTimes, decFrom, cuffSts }   decFrom = round of the first decrease, if it isn't decEvery
//   texture: null or { main: { stitch, where }, front: [], back: [], sleeve: [] }   see texture.js
//   braid: []                      any of 'hem', 'cuffs' (it hardly stretches, so never at the neck)
// }
import { circularYoke } from './circular.js';
import { bodyLayout, mainOn, sleeveLayout } from './texture.js';

export const RIB_WIDTH = 0.85; // ribbing pulls in to roughly this fraction of plain knitting
export const BRAID_ROUNDS = 3;
/** Fisherman's rib is so wide that ordinary ribbing over the same stitches pulls in more. */
export const ribWidth = (plan) => { const w = mainOn(plan, 'yoke')?.w || 1; return w > 1.1 ? 0.75 : RIB_WIDTH; };

/** How to wear a neck that folds over. */
export const foldNote = (plan) => plan.neckFold && `When it is worn, the top ${plan.neckFold} rounds fold down over the rest.`;
export const foldEdge = (plan) => (plan.neckFold ? ' and keep it loose, because this edge shows when the neck is folded and has to go over the head' : '');

/** One entry per yoke round: does this round increase the body and/or the sleeves, and by how many each side of a marker? */
export function increaseRounds(plan) {
  const rounds = [], rest = { body: false, sleeve: false, by: 0 };
  for (const step of plan.yoke) {
    for (let t = 0; t < step.times; t++) {
      rounds.push({ body: step.body, sleeve: step.sleeve, by: step.by || 1 });
      for (let i = 1; i < step.every; i++) rounds.push(rest);
    }
  }
  for (let i = 0; i < (plan.yokePlain || 0); i++) rounds.push(rest);
  return rounds;
}

/** Which rows (counted from 1, after the markers are placed) increase at the neck edges. */
export function neckIncreaseRows(neck) {
  // After the first one, `every` is the number of rows since the one before.
  const out = [];
  let at = neck?.start || 3;
  for (const step of neck?.incs || []) for (let t = 0; t < step.times; t++) { if (out.length) at += step.every; out.push(at); }
  return out;
}

/** Work the pattern on paper: the stitch count of every section on every round. */
export function expand(plan) {
  const { split, frontNeck: neck } = plan, braid = plan.braid || [];
  let { front, back, sleeve } = split;
  const yoke = plan.circular ? circularYoke(plan) : [], neckRows = neckIncreaseRows(neck);
  let gap = neck ? neck.centre + 2 * neckRows.length : 0; // stitches still missing at the centre front
  // front = stitches really on the needle. front + gap = how wide the front is, edge to edge.
  const push = (kind, more) => yoke.push({ front, back, sleeve, gap, total: front + back + 2 * sleeve, kind, open: !!neck && !more?.joined, ...more });

  if (!plan.circular) {
    for (let i = 0; i < plan.neckRounds; i++) push('rib');
    push('plain'); // the round that places the markers
  }
  increaseRounds(plan).forEach((inc, i) => {
    if (inc.body) { front += 2 * inc.by; back += 2 * inc.by; }
    if (inc.sleeve) sleeve += 2 * inc.by;
    if (neckRows.includes(i + 1)) { front += 2; gap -= 2; }
    if (neck && i === neck.rows) { front += neck.centre; gap = 0; }
    push('plain', { inc: inc.body || inc.sleeve, neckInc: neckRows.includes(i + 1), joined: !neck || i >= neck.rows });
  });

  // `wide` is the width in yoke stitches. Textured pieces can have more or fewer stitches in the same width.
  const bodySts = front + back + 2 * plan.underarm, sleeveSts = sleeve + plan.underarm;
  const atSplit = { front, back, sleeve, total: front + back + 2 * sleeve }, sizes = { atSplit, bodySts, sleeveSts };
  const bodyLay = bodyLayout(plan, sizes), sleeveLay = sleeveLayout(plan, sizes);

  const body = [];
  for (let i = 1, shaped = 0; i <= plan.body.rounds; i++) {
    for (const s of plan.body.shape || []) if (s.round === i) shaped += s.add;
    body.push({ total: bodyLay.sts + shaped, wide: bodySts + shaped, high: bodyLay.h, kind: 'plain' });
  }
  if (braid.includes('hem')) for (let i = 0; i < BRAID_ROUNDS; i++) body.push({ total: bodySts, wide: bodySts, high: 1, kind: 'braid' });
  for (let i = 0; i < plan.body.hemRounds; i++) body.push({ total: bodySts, wide: bodySts, high: 1, kind: 'rib' });

  const arm = [];
  let sts = sleeveLay.sts, decs = 0;
  const cuff = plan.sleeve.cuffSts, decFrom = plan.sleeve.decFrom || plan.sleeve.decEvery;
  for (let i = 1; i <= plan.sleeve.rounds; i++) {
    if (decs < plan.sleeve.decTimes && i >= decFrom && (i - decFrom) % plan.sleeve.decEvery === 0) { sts -= 2; decs++; }
    arm.push({ total: sts, wide: sleeveSts - 2 * decs * sleeveLay.scale, high: sleeveLay.h, kind: 'plain' });
  }
  if (braid.includes('cuffs')) for (let i = 0; i < BRAID_ROUNDS; i++) arm.push({ total: cuff, wide: cuff, high: 1, kind: 'braid' });
  for (let i = 0; i < plan.sleeve.cuffRounds; i++) arm.push({ total: cuff, wide: cuff, high: 1, kind: 'rib' });

  return { yoke, body, arm, ...sizes, bodyLay, sleeveLay };
}
