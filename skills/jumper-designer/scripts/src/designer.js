// Turns "who it's for + what yarn" into a plan (the exact stitch numbers).
import { nearestSize, sizeById, yarns } from './sizes.js';
import { BRAID_ROUNDS, expand, increaseRounds } from './plan.js';
import { bodyLayout, entrelacFor, mirrorOf, panelOf, sleeveLayout, stitchOf, yarnOf } from './texture.js';

export const defaultDesign = () => ({
  size: 'woman-M', measurements: {},          // measurements override the size table (cm)
  yarn: 'dk', needle: 4, sts: null, rows: null, // sts/rows null = use the typical tension for the yarn
  gaugeIn: null,                              // the stitch her tension was measured in (null = plain knitting)
  metresPerBall: null, balls: null,
  ease: 8, neck: 'crew', neckDepth: null, length: 'hip', bodyCm: null, sleeve: 'long', sleeveCm: null,
  rib: '2x2', increaseEvery: 2,
  colours: { main: '#4f7d7a', rib: null, contrast: '#f2e8d5' }, // contrast: second colour of a braid or two-colour entrelac
  // Stitch names from stitches.js. where: 'all' | 'body' | 'sleeves' | 'both' (body and sleeves). sides = the stitch either side of the front panel. times = how many of the front stitch side by side (null = what usually looks right).
  texture: { main: null, where: 'all', front: null, times: null, sides: null, back: true, sleeve: null, braid: 'none', twoColour: false },
  stripes: null,  // { where: 'all' | 'body' | 'sleeves', bands: [{ colour, rounds }] }
  motif: null,    // { rows: [[hex | null]], drop }   a picture on the chest
  band: null,     // { rows: [[hex | null]], where: 'chest' | 'hem' }   a repeat that runs right round
});

// cm: how tall the ribbing is, all of it, for a grown-up. fold: the top half folds down over the rest.
// depth: how far the front is cut below the back neck, as a share of the yoke. centre: share of the front cast on in one go at the bottom.
// Taken from published patterns: see research/shaped-necks.md.
const NECKS = {
  crew: { cm: 2.5, wide: 1 }, high: { cm: 6, wide: 0.97 }, wide: { cm: 2, wide: 1.25 },
  turtle: { cm: 19, wide: 0.97, fold: true }, funnel: { cm: 9, wide: 1.15 }, cowl: { cm: 22, wide: 1.3, fold: true },
  lowered: { cm: 2.5, wide: 1, depth: 0.34, centre: 0.5 }, scoop: { cm: 2.5, wide: 1.12, depth: 0.5, centre: 0.38 }, v: { cm: 2.5, wide: 1, depth: 0.66, centre: 0 },
};
export const isShapedNeck = (neck) => !!NECKS[neck]?.depth;
const EDGE = 2; // stitches cast on for each front edge of a shaped neck
const WIDER = 6; // the most a neck opening is ever widened to save increases, in cm
const SLEEVES = { short: 0.22, elbow: 0.5, 'three-quarter': 0.75, long: 1 };

/** Depth from the neckband to the underarm. Men's armhole figures already include the extra room. */
export const yokeDepthFor = (m) => m.armhole + (m.id.startsWith('man') ? 0 : 2.5);

export const measurementsOf = (design) => ({ ...sizeById(design.size), ...clean(design.measurements) });
const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)]));

/** The stitch that runs through the raglan as well, if she's chosen one that can. The tension is then measured in that stitch. */
export function yokeStitch(design) {
  const t = design.texture, s = t?.main && t.where === 'all' ? stitchOf(t.main) : null;
  return s?.yoke && !design.band && !design.motif && !(s.by === 2 && isShapedNeck(design.neck)) ? s : null;
}

/** Tension: her own swatch if given, otherwise what's typical for this yarn on these needles. */
export function gaugeOf(design) {
  const yarn = yarns[design.yarn];
  // Bigger needles make bigger stitches: stitch width follows needle size roughly in proportion to its square root.
  const typical = yarn.sts * Math.sqrt(yarn.needle / design.needle);
  const now = yokeStitch(design), plain = { w: 1, h: 1 }, { w, h } = now || plain, typed = Number(design.sts) || Number(design.rows);
  // If she measured it in one stitch and then chose another, work out what that swatch means for the new one.
  const moved = !!typed && (design.gaugeIn || null) !== (now?.id || null), was = moved ? stitchOf(design.gaugeIn || '') || plain : { w, h };
  const sts = Number(design.sts) ? (moved ? Math.round(design.sts * (was.w / w) * 2) / 2 : Number(design.sts)) : Math.round((typical / w) * 2) / 2;
  const rows = Number(design.rows) ? (moved ? Math.round(design.rows * (was.h / h)) : Number(design.rows)) : Math.round((sts * w * 1.36) / h);
  return { sts, rows, moved, estimated: moved || !Number(design.sts) || !Number(design.rows) };
}

/** Before she gives a new tension figure: turn any older one into the stitch on show now, so the two belong together. */
export function keepTension(design) {
  const g = gaugeOf(design);
  if (g.moved) { if (design.sts) design.sts = g.sts; if (design.rows) design.rows = g.rows; }
  design.gaugeIn = yokeStitch(design)?.id || null;
}

const roundTo = (n, m) => Math.max(m, Math.round(n / m) * m);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a * b) / gcd(a, b);

/**
 * Spread `body` and `sleeve` increases over `rounds`, never faster than `fastest`.
 * Quick increases first, slower ones at the end, which is what gives a raglan its gentle curve.
 */
export function scheduleIncreases(body, sleeve, rounds, fastest) {
  const total = Math.max(body, sleeve), both = Math.min(body, sleeve);
  let slow = fastest * 2, slowCount = 0;
  if (total > 0 && rounds > total * fastest) slowCount = Math.min(total, Math.floor((rounds - total * fastest) / fastest));
  if (slowCount > total / 2 && fastest === 1) slowCount = 0; // if she asks for every round, do just that
  const steps = [];
  for (let i = 0; i < total; i++) {
    const s = { every: i < total - slowCount ? fastest : slow, body: i < both || body > sleeve, sleeve: i < both || sleeve > body };
    const prev = steps.at(-1);
    if (prev && prev.every === s.every && prev.body === s.body && prev.sleeve === s.sleeve) prev.times++;
    else steps.push({ every: s.every, times: 1, body: s.body, sleeve: s.sleeve });
  }
  const used = steps.reduce((n, s) => n + s.every * s.times, 0);
  return { steps, plain: Math.max(0, rounds - used) };
}

/** Usual depth of a shaped neck, in cm below the back neck. */
export const neckDepthFor = (neck, m) => (isShapedNeck(neck) ? Math.round(NECKS[neck].depth * yokeDepthFor(m)) : null);

/** Stitches to pick up for the ribbed band of a shaped neck. */
export function neckBandStitches({ back, sleeve, times, rows, centre, gauge, rib }) {
  // Nine stitches for every ten stitches of length along each sloping edge.
  const along = Math.round(0.9 * Math.hypot(times, (rows * gauge.sts) / gauge.rows));
  // The point of a V is one knit stitch with the rib matching on both sides of it.
  const repeat = rib === '1x1' ? 2 : 4, spare = centre < 2 && rib !== '1x1' ? 3 : 0;
  return Math.max(1, Math.round((back + 2 * sleeve + 2 * along + Math.max(1, centre) - spare) / repeat)) * repeat + spare;
}

/** The front opening: how fast its edges grow inwards and when they join. `back` = stitches the front has to reach. */
export function shapeNeck(neck, back, sleeve, depthCm, maxRows, gauge, rib) {
  const rowCm = 10 / gauge.rows, odd = (n) => Math.floor((n - 1) / 2) * 2 + 1, round = !!NECKS[neck].centre;
  const missing = back - 2 * EDGE;
  let centre = missing % 2;
  if (round) { centre = Math.round(back * NECKS[neck].centre); if ((missing - centre) % 2) centre++; }
  let rows = Math.max(5, odd(Math.min(depthCm / rowCm, maxRows))), times = Math.max(0, (missing - centre) / 2), incs, start = 3;
  if (round) {
    // Straight at first, then an increase on every right-side row to curve in, and the rest cast on in the middle.
    const most = (rows - 3) / 2;
    if (times > most) { centre += 2 * (times - most); times = most; }
    start = rows - 2 * times;
    incs = times ? [{ every: 2, times }] : [];
  } else {
    // A V: spread the increases over the depth, slow ones first and quick ones last, all on right-side rows.
    // If there aren't enough rows above the underarms for them all, the rest are cast on, which makes the point a little flat.
    const most = (odd(maxRows) - 1) / 2;
    if (times > most) { centre += 2 * (times - most); times = most; }
    rows = Math.max(rows, 2 * times + 1);
    const gaps = Math.max(1, times - 1), room = rows - 3, fast = Math.max(2, 2 * Math.floor(room / gaps / 2)), slow = Math.max(0, Math.min(gaps, Math.floor((room - fast * gaps) / 2)));
    incs = [{ every: fast + 2, times: slow + (slow ? 1 : 0) }, { every: fast, times: times - slow - (slow ? 1 : 0) }].filter((s) => s.times > 0);
  }
  const bandSts = neckBandStitches({ back, sleeve, times, rows, centre, gauge, rib });
  return { rows, start, incs, centre, bandSts, bandRounds: Math.max(3, Math.round(NECKS[neck].cm / rowCm)) };
}

const lower = (name) => name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
/** The stitch that covers a whole piece, and where it can really go. */
function chooseMain(design, notes) {
  const t = design.texture || {}, s = t.main ? stitchOf(t.main) : null;
  if (!s) return null;
  const say = (text) => notes.push({ level: 'warn', text }), name = s.name;
  let where = t.where;
  if (s.special) {
    if (design.band || design.motif) { say(`${name} and a ${design.band ? 'repeating band' : 'chest picture'} can’t share the body, so I left the ${lower(name)} out.`); return null; }
    if (['all', 'body'].includes(design.stripes?.where)) { say(`${name} is knitted block by block, not in rounds, so it can’t have stripes. I left the ${lower(name)} out.`); return null; }
    if (where !== 'body') say(`${name} goes round the body, below the armholes. The yoke and sleeves are plain.`);
    return { stitch: t.main, where: 'body' };
  }
  if (where !== 'sleeves' && (design.band || design.motif)) {
    say(`The ${design.band ? 'repeating band' : 'chest picture'} needs plain knitting behind it, so ${where === 'body' ? `I left the ${lower(name)} out` : `the ${lower(name)} is only on the sleeves`}.`);
    if (where === 'body') return null;
    where = 'sleeves';
  }
  if (where === 'all' && !yokeStitch(design)) {
    say(s.by === 2 ? `With a shaped neck, the ${lower(name)} starts below the armholes. The yoke is plain.` : `${name} can’t run through the raglan increases, so I put it on the body and sleeves and left the yoke plain.`);
    where = 'both';
  }
  return { stitch: t.main, where };
}

/** Can this stitch be a panel with plain knitting beside it? Not if its rounds are much shorter: it would pull the jumper up. */
export const canPanel = (id) => { const s = stitchOf(id); return !!s && !s.special && s.h >= 0.8 && s.h <= 1.12; };
/** Some repeats side by side. Cables get purl stitches between them, and the second half mirrors the first. */
const repeats = (id, times) => (stitchOf(id).gap ? Array.from({ length: times }, (_, i) => ({ id: i < Math.ceil(times / 2) ? id : mirrorOf(id), times: 1 })) : [{ id, times }]);

/** Panels up the front, back and sleeves, cut down until they fit. room = the widest they may be, in stitches. */
function choosePanels(design, plan, room, notes) {
  const t = design.texture || {}, out = { front: [], back: [], sleeve: [] }, main = plan.texture?.main && stitchOf(plan.texture.main.stitch);
  const say = (text) => notes.push({ level: 'warn', text }), ok = (id) => (id && canPanel(id) ? id : null);
  const centre = ok(t.front), sides = ok(t.sides), arm = ok(t.sleeve);
  if (!centre && !sides && !arm) return out;
  const bodyMain = main && plan.texture.main.where !== 'sleeves', sleeveMain = main && plan.texture.main.where !== 'body';
  const clash = (on) => on && (main.special || main.by === 2 || main.h < 0.8);
  if ((centre || sides) && clash(bodyMain)) say(`${main.name} doesn’t mix with a panel, so I left the panel out.`);
  else if ((centre || sides) && design.band) say('The repeating band runs right round the body, so I left the panel out.');
  else if (centre || sides) {
    const fits = (list) => panelOf(plan, list).wide <= room.body, build = (n, side) => [...(side ? [{ id: side, times: 1 }] : []), ...(n ? repeats(centre, n) : []), ...(side ? [{ id: mirrorOf(side), times: 1 }] : [])];
    let list = null;
    const most = centre ? Math.max(1, Math.min(9, Math.round(Number(t.times)) || stitchOf(centre).panel)) : 0;
    for (const side of sides ? [sides, null] : [null]) for (let n = most; n >= (centre ? 1 : 0) && !list; n--) { const next = build(n, side); if (next.length && fits(next)) list = next; }
    if (!list) say(`The ${lower(stitchOf(centre || sides).name)} panel is too wide for this size, so I left it out. Try finer yarn or a narrower stitch.`);
    else {
      if (sides && centre && !list.some((p) => p.id === sides)) say(`There’s only room for the centre panel in this size, so I left out the ${lower(stitchOf(sides).name)} beside it.`);
      const across = list.filter((p) => p.id.replace('~', '') === centre).reduce((n, p) => n + p.times, 0);
      const wanted = centre === sides ? Number(t.times) + 2 : Number(t.times);
      if (Number(t.times) && wanted > across && across) say(`There’s only room for ${across} across the front in this size, not ${wanted}.`);
      if (design.motif) say('The picture is on the front, so the panel is only on the back.'); else out.front = list;
      if (t.back || design.motif) out.back = list;
      const short = list.map((p) => stitchOf(p.id)).find((s) => s.h < 0.88);
      if (short) say(`${short.name} has shorter rounds than plain knitting, so the panel may pull up a little. Stretch it gently when you dry the jumper.`);
    }
  }
  if (arm && clash(sleeveMain)) say(`${main.name} doesn’t mix with a panel, so I left the sleeve panel out.`);
  else if (arm) {
    const s = stitchOf(arm);
    let times = s.gap ? 1 : Math.max(1, Math.min(s.panel, Math.round(12 / s.width)));
    while (times > 1 && panelOf(plan, [{ id: arm, times }]).wide > room.sleeve) times--;
    if (panelOf(plan, [{ id: arm, times }]).wide > room.sleeve) say(`There isn’t room for a ${lower(s.name)} panel on this sleeve, so I left it out.`);
    else out.sleeve = [{ id: arm, times }];
  }
  return out;
}

/** Put the chosen stitches, panels and braids into a plan whose stitch counts are settled. */
export function addTextures(design, plan, main, sizes, notes) {
  const asIs = design.texture?.asIs && { asIs: true };
  plan.texture = { main, ...asIs };
  const across = sizes.atSplit.back, arm = sizes.atSplit.sleeve;
  const panels = choosePanels(design, plan, { body: across * 0.6, sleeve: Math.min(plan.sleeve.cuffSts - 4, arm * 0.7) }, notes);
  if (main || Object.values(panels).some((p) => p.length)) plan.texture = { main, ...panels, ...asIs }; else delete plan.texture;
  const edging = design.texture?.braid, braid = ['hem', 'cuffs'].filter((e) => edging === e || edging === 'both');
  if (braid.length) plan.braid = braid;
}

/** Fit a band of entrelac into the body, once its length is known. */
export function addEntrelac(plan, bodySts, twoColour) {
  const rounds = plan.body.rounds, ent = entrelacFor(plan, bodySts, rounds - 4);
  if (ent) plan.texture.entrelac = { ...ent, before: Math.max(1, rounds - ent.rounds - 2), twoColour: !!twoColour };
  return !!ent;
}
export const NO_ENTRELAC = { level: 'warn', text: 'There isn’t enough body for entrelac here, so I left it out. Make the body longer.' };

export function makePlan(design) {
  const m = measurementsOf(design), gauge = gaugeOf(design);
  const perCm = gauge.sts / 10, rowsPerCm = gauge.rows / 10;
  const neck = NECKS[design.neck], notes = [];
  const near = nearestSize(m.id.split('-')[0], m.chest);
  if (near.id !== m.id && Math.abs(m.chest - sizeById(m.id).chest) > 7) notes.push({ level: 'warn', text: `A ${m.chest} cm chest is nearer ${near.label}. Choose that size too, so that the sleeves and yoke fit, then type the chest in again.` });
  const main = chooseMain(design, notes), through = main?.where === 'all' ? stitchOf(main.stitch) : null, by = through?.by || 1;
  const rib = by === 2 ? '1x1' : design.rib, ribRepeat = rib === '1x1' ? 2 : 4;
  if (rib !== design.rib) notes.push({ level: 'warn', text: `${through.name} runs straight out of 1x1 rib, so the ribbing is 1x1.` });

  // Neck: divided so each sleeve top is about a third of the back.
  // Fisherman's rib narrows a lot at the ribbing, so it needs a wider neck, and an odd number of stitches in every section.
  let castOn = roundTo(m.opening * neck.wide * (by === 2 ? 1.12 : 1) * perCm, by === 2 ? 4 : ribRepeat);
  let sleeve0 = Math.max(by === 2 ? 3 : 2, Math.round((castOn / 2) * 0.23));
  if (by === 2 ? sleeve0 % 2 === 0 : (castOn / 2 - sleeve0) % 1) sleeve0++;
  let front0 = castOn / 2 - sleeve0;

  // Body and sleeve targets at the underarm.
  const repeat = design.band ? lcm(ribRepeat, design.band.rows[0].length) : ribRepeat;
  const bodySts = roundTo((m.chest + design.ease) * perCm, lcm(repeat, 2 * by));
  const armEase = Math.max(2, Math.min(12, 3 + design.ease * 0.45));
  const sleeveTarget = (m.upperArm + armEase) * perCm;

  const yokeRounds = Math.round(yokeDepthFor(m) * rowsPerCm);
  const asked = Math.max(1, Math.round(design.increaseEvery) || 2);
  // Adding 2 at a time in a stitch with short rounds: go slower, so the yoke still widens at the same rate.
  const every = by === 2 ? 2 * Math.round((asked * by * through.w) / through.h / 2) : asked;
  const maxIncreases = Math.floor(yokeRounds / Math.max(2, every));

  // Underarm: about 4% of the body (typical of published patterns), more if that saves the increases from being rushed.
  let underarm = Math.max(2, Math.round(bodySts * 0.04));
  const bodyIncreases = (u) => (bodySts / 2 - u - front0) / (2 * by);
  while (bodyIncreases(underarm) % 1) underarm++;
  // Still too many increases for the depth? Published patterns for bigger sizes share the difference out:
  // a wider underarm (up to about 8%), then a slightly deeper yoke, then a slightly wider neck.
  const roomy = maxIncreases + Math.floor((3 * rowsPerCm) / Math.max(2, every));
  while (bodyIncreases(underarm) > maxIncreases && underarm + 2 * by <= bodySts * 0.08) underarm += 2 * by;
  const step = 4 * by, usual = castOn;
  while (asked <= 2 && bodyIncreases(underarm) > roomy && castOn + step - usual <= WIDER * perCm) { castOn += step; front0 += step / 2; }
  if (castOn - usual > 2 * perCm) notes.push({ level: 'warn', text: `The neck is ${Math.round((castOn - usual) / perCm)} cm bigger round than usual, to make room for the increases in this size.` });
  const bodyInc = Math.max(0, bodyIncreases(underarm));
  const sleeveInc = Math.max(0, Math.round((sleeveTarget - underarm - sleeve0) / (2 * by)));

  const needed = Math.max(bodyInc, sleeveInc) * every;
  if (needed - yokeRounds > 0.7 * rowsPerCm) notes.push({ level: 'warn', text: `To keep the increases to ${every === 2 ? 'every 2nd round' : `every ${every} rounds`}, the yoke is ${((needed - yokeRounds) / rowsPerCm).toFixed(1)} cm deeper than usual for this size.` });
  // A deeper yoke starts the body and sleeves lower down, so take the extra off their length.
  const deeper = Math.max(0, needed - yokeRounds) / rowsPerCm;
  const { steps, plain } = scheduleIncreases(bodyInc, sleeveInc, Math.max(yokeRounds, needed), every);
  if (by > 1) steps.forEach((s) => { s.by = by; });

  const hemCm = m.chest < 70 ? 4 : 5;
  const bodyCm = Number(design.bodyCm) || Math.max(hemCm + 4, -deeper + { cropped: m.toHip * 0.7, hip: m.toHip, tunic: m.toHip + (m.chest < 80 ? 8 : 13) }[design.length]);
  const hemRounds = Math.round(hemCm * rowsPerCm);
  const sleeveCm = Number(design.sleeveCm) || Math.max(5, m.sleeve * SLEEVES[design.sleeve] - deeper), share = Number(design.sleeveCm) ? sleeveCm / m.sleeve : SLEEVES[design.sleeve];
  const cuffRounds = Math.max(2, Math.round(Math.min(share < 0.6 ? 2.5 : hemCm, sleeveCm / 2) * rowsPerCm));
  const sleeveSts = sleeve0 + 2 * by * sleeveInc + underarm;
  const armThere = m.upperArm + (m.wrist - m.upperArm) * Math.min(1, sleeveCm / m.sleeve);
  const cuffSts = Math.min(roundTo((armThere + (share < 0.6 ? armEase : 5)) * perCm, ribRepeat), Math.floor(sleeveSts / ribRepeat) * ribRepeat);

  const short = neck.cm > 6 ? Math.min(1, m.neck / 35) : 1; // a child's tall neck is shorter
  const neckRounds = Math.max(3, Math.round(neck.cm * short * rowsPerCm));
  const plan = {
    gauge: { sts: gauge.sts, rows: gauge.rows }, rib,
    castOn, neckRounds, ...(neck.fold && { neckFold: Math.floor(neckRounds / 2) }),
    split: { front: front0, back: front0, sleeve: sleeve0 },
    yoke: steps, yokePlain: plain, underarm, sleeve: { cuffSts },
  };
  // What the jumper really measures, including everything she left to the usual.
  const lengths = { neckDepthCm: null, deepestNeckCm: null, bodyCm: Math.round(bodyCm), sleeveCm: Math.round(sleeveCm) };
  if (neck.depth) {
    const asked = Number(design.neckDepth), frontNeck = shapeNeck(design.neck, front0, sleeve0, asked || neckDepthFor(design.neck, m), Math.max(yokeRounds, needed) - 2, gauge, rib);
    const deep = frontNeck.rows / rowsPerCm, half = Math.round(deep * 2) / 2;
    Object.assign(lengths, { neckDepthCm: half, deepestNeckCm: Math.floor((Math.max(yokeRounds, needed) - 2) / rowsPerCm) });
    if (asked && deep > asked + 0.7) notes.push({ level: 'warn', text: `The neck needs to be ${half} cm deep, because its edges can only grow by a stitch every 2nd row.` });
    if (asked && deep < asked - 1) notes.push({ level: 'warn', text: `The deepest neck this yoke has room for is ${half} cm, because it has to join above the underarms.` });
    if (design.neck === 'v' && frontNeck.centre > 1) notes.push({ level: 'warn', text: `The yoke is too shallow for a sharp V, so the bottom of it is ${frontNeck.centre} stitches wide.` });
    Object.assign(plan, { castOn: front0 + 2 * sleeve0 + 2 * EDGE, neckRounds: 0, split: { front: 2 * EDGE, back: front0, sleeve: sleeve0 }, frontNeck });
  }

  // Textures. Panels are chosen last because they have to fit the finished sizes.
  const across = front0 + 2 * by * bodyInc, sizes = { atSplit: { front: across, back: across, sleeve: sleeveSts - underarm }, bodySts, sleeveSts };
  addTextures(design, plan, main, sizes, notes);
  const braid = plan.braid || [];

  // Some stitches have shorter rounds than plain knitting, so they need more of them.
  const bodyLay = bodyLayout(plan, sizes), sleeveLay = sleeveLayout(plan, sizes);
  let bodyRounds = Math.max(4, Math.round((Math.round(bodyCm * rowsPerCm) - hemRounds - (braid.includes('hem') ? BRAID_ROUNDS : 0)) / bodyLay.h));
  const sleeveRounds = Math.max(4, Math.round((Math.round(sleeveCm * rowsPerCm) - cuffRounds - (braid.includes('cuffs') ? BRAID_ROUNDS : 0)) / sleeveLay.h));
  if (design.band && bodyRounds < design.band.rows.length + 4) {
    notes.push({ level: 'warn', text: `The body is ${((design.band.rows.length + 4 - bodyRounds) / rowsPerCm).toFixed(1)} cm longer, so that the repeating band fits.` });
    bodyRounds = design.band.rows.length + 4;
  }
  // Taper most of the way in decrease rounds, and let the cuff take up the last few stitches.
  let decTimes = Math.max(0, Math.floor(((sleeveSts - cuffSts) * (share < 0.6 ? 1 : 0.75)) / sleeveLay.scale / 2));
  const decEvery = Math.max(2, Math.floor(sleeveRounds / Math.max(1, decTimes)));
  decTimes = Math.min(decTimes, Math.floor(sleeveRounds / decEvery));
  plan.body = { rounds: bodyRounds, hemRounds };
  plan.sleeve = { rounds: sleeveRounds, cuffRounds, decEvery, decTimes, cuffSts };
  if (main && stitchOf(main.stitch).special && !addEntrelac(plan, bodySts, design.texture.twoColour)) {
    const without = makePlan({ ...design, texture: { ...design.texture, main: null } });
    return { ...without, notes: [NO_ENTRELAC, ...without.notes] };
  }
  return { plan, notes, gauge, measurements: m, lengths };
}

/**
 * Do the increases come too quickly for the fabric to lie smoothly?
 * Follows the yoke down, adding up fabric that arrives faster than this body can use. Slower rounds use it up again,
 * so a short quick burst is fine but a long one isn't, wherever it comes in the yoke.
 *   share: the worst surplus compared with the full width of the yoke.   from, to: where it builds up, in cm below the neckband.
 */
export function yokeFullness(plan, m) {
  const stCm = 10 / plan.gauge.sts, rowCm = 10 / plan.gauge.rows, rounds = increaseRounds(plan);
  const ring = plan.circular && expand(plan).yoke.filter((y) => y.kind === 'plain').map((y) => y.ring);
  const added = ring ? ring.map((w, i) => (w - (i ? ring[i - 1] : plan.castOn)) * stCm) : rounds.map((r) => ((r.body ? 4 : 0) + (r.sleeve ? 4 : 0)) * r.by * stCm), total = added.reduce((a, b) => a + b, 0);
  // cm of width gained per cm of depth. Up to 6 lies smoothly on anyone in the 3D model. Large bodies need more than that:
  // from the neck out to the chest and both arms.
  const limit = Math.max(6, (m.chest + 2 * m.upperArm - m.neck) / yokeDepthFor(m));
  let surplus = 0, start = 0, worst = { surplus: 0, from: 0, to: 0 };
  added.forEach((cm, i) => {
    if (surplus === 0) start = i;
    surplus = Math.max(0, surplus + cm - limit * rowCm);
    if (surplus > worst.surplus) worst = { surplus, from: start * rowCm, to: (i + 1) * rowCm };
  });
  return { share: worst.surplus / (ring ? ring.at(-1) * stCm : 2 * (plan.split.back + plan.split.sleeve) * stCm + total), from: worst.from, to: worst.to };
}

/** Everything worth knowing before casting on. level: 'bad' | 'warn' | 'ok' */
export function checkPlan(plan, m, design = {}) {
  const out = [], e = expand(plan), rowCm = 10 / plan.gauge.rows, stCm = 10 / plan.gauge.sts;
  const say = (level, text) => out.push({ level, text });

  const { front, back, sleeve } = plan.split, split = front + back + 2 * sleeve;
  const has = plan.circular ? e.yoke.at(-1).total : plan.castOn;
  if (split !== has) say('bad', plan.circular ? `The yoke ends with ${has} stitches but ${split} are shared out between the body and sleeves.` : `The marker sections add up to ${split} stitches but ${plan.castOn} are cast on.`);

  if (plan.frontNeck && e.atSplit.front !== e.atSplit.back) say('warn', `The front reaches ${e.atSplit.front} stitches and the back ${e.atSplit.back}, so the neck shaping doesn't quite fill the front.`);

  // Limits set by settling 33 different yokes in 3D: smooth ones score under 0.1, and increasing every round scores 0.23 or more.
  const { share, from, to } = yokeFullness(plan, m), where = `between about ${Math.round(from)} and ${Math.round(to)} cm below the neckband`;
  if (share > 0.22) {
    say('bad', `The yoke will bunch up. The increases are too close together ${where}. Increasing every 2nd round there is the usual fix.`);
  } else if (share > 0.1) {
    say('warn', `The yoke may ruffle a little. The increases come quickly ${where}. Tick “Highlight folds” to see it on the 3D view.`);
  } else if (plan.yoke.length || plan.circular) say('ok', 'The increases are spaced well, so the yoke should lie smoothly.');

  // A circular yoke usually has a wide neck that starts lower down, so the usual raglan depths don't apply to it.
  const ideal = yokeDepthFor(m), yokeCm = plan.circular ? ideal : increaseRounds(plan).length * rowCm;
  if (yokeCm < ideal - 2.5) say('warn', `The yoke is ${yokeCm.toFixed(0)} cm deep; about ${ideal.toFixed(0)} cm is usual for this size, so it may pull under the arms.`);
  else if (yokeCm > ideal + 5) say('warn', `The yoke is ${yokeCm.toFixed(0)} cm deep; about ${ideal.toFixed(0)} cm is usual for this size, so the underarms may sit low.`);

  const chest = e.bodySts * stCm, arm = e.sleeveSts * stCm;
  say(chest < m.chest - 5 ? 'warn' : 'ok', `Chest: ${chest.toFixed(0)} cm around, on a ${m.chest} cm body (${chest >= m.chest ? `${(chest - m.chest).toFixed(0)} cm of room` : `${(m.chest - chest).toFixed(0)} cm of stretch`}).`);
  if (arm < m.upperArm) say('warn', `The sleeve is ${arm.toFixed(0)} cm around at the top, tighter than the ${m.upperArm} cm upper arm.`);
  // The tightest necks in published in-the-round patterns are about 1/1.6 of the head they go over.
  if ((plan.frontNeck?.bandSts || plan.castOn) * stCm * 1.6 < m.head) say('warn', `The neck may be tight over the head (${m.head} cm). Use a very stretchy cast-on, or choose a wider neck.`);
  if ((e.arm.findLast((r) => r.kind === 'plain')?.wide ?? 0) < plan.sleeve.cuffSts - 0.5) say('warn', 'The sleeve decreases leave fewer stitches than the cuff needs, so check the sleeve instructions.');
  if (plan.underarm > e.bodySts * 0.1) say('warn', `The underarm cast-on is wide (${(plan.underarm * stCm).toFixed(0)} cm), so there will be extra fabric there.`);
  const ribRepeat = plan.rib === '1x1' ? 2 : 4;
  for (const [n, what] of [[plan.frontNeck ? 0 : plan.castOn, 'neckband'], [e.bodySts, 'hem'], [plan.sleeve.cuffSts, 'cuff']]) {
    if (n % ribRepeat) say('warn', `The ${what} has ${n} stitches, which doesn't divide evenly into ${plan.rib} rib.`);
  }
  if (design.yarn && design.needle) {
    const [lo, hi] = yarns[design.yarn].needles;
    if (design.needle < lo - 0.5 || design.needle > hi + 0.5) say('warn', `${design.needle} mm needles are unusual for ${yarns[design.yarn].name} (normally ${lo} to ${hi} mm).`);
  }
  return out;
}

/** Rough yarn need in metres: [likely, safe to buy]. */
export function yarnNeeded(plan) {
  const e = expand(plan), stCm = 10 / plan.gauge.sts, rowCm = 10 / plan.gauge.rows, t = plan.texture;
  const yoke = t?.main?.where === 'all' ? stitchOf(t.main.stitch) : { h: 1, yarn: 1 };
  const area = (rows) => rows.reduce((n, r) => n + (r.wide ?? r.total) * stCm * (r.high ?? 1) * rowCm, 0); // square cm
  const { front, back, main, panel, sts, scale } = { ...e.bodyLay, ...e.sleeveLay }, entrelac = t?.entrelac ? 1 + (0.15 * t.entrelac.rounds) / e.body.length : 1;
  const armYarn = yarnOf([{ id: main?.id || 'k', wide: (sts - (panel?.n || 0)) * scale }, ...(panel?.parts || [])]), bodyYarn = yarnOf([...front.parts, ...back.parts]) * entrelac;
  const cm2 = area(e.yoke) * yoke.yarn + area(e.body) * bodyYarn + 2 * area(e.arm) * armYarn;
  // One stitch uses about 4.2 stitch-widths of yarn. Published patterns allow roughly 1.5 times that.
  const metres = cm2 * plan.gauge.rows * yoke.h * 0.0042;
  return { likely: Math.round(metres * 1.1), safe: Math.round(metres * 1.5) };
}
