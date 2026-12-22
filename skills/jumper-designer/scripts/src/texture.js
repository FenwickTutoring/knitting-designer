// Decides which stitch pattern goes where on the jumper, stitch by stitch.
//
// plan.texture = {
//   main:   null or { stitch: id, where: 'all' | 'body' | 'sleeves' | 'both' }   ('both' = body and sleeves, plain yoke)
//   front, back, sleeve: [{ id, times }]   a panel up the middle, side by side with purl stitches between
//   asIs:  true for somebody else's pattern: its stitch counts and tension already allow for the stitch patterns
//   entrelac: { n, blocks, tiers, rounds, before, twoColour }   when the main stitch is entrelac: a band of it on the body
// }
// An id ending in ~ is the mirror image, so a cable on the right can twist the opposite way to the one on the left.
//
// Width is counted two ways: `n` is real stitches, `wide` is how many stitches of the yoke's main fabric take up the same room.
// Cables pull in, so a panel gets a few extra stitches and the jumper stays the size it was designed to be.
import { stitches } from './stitches.js';
import { knitChart, moveOf, parseRound } from './knit.js';

const PURLS = 2; // purl stitches either side of each panel stitch
const swaps = Object.fromEntries([['k2tog', 'ssk'], ['k3tog', 'sssk'], ['rt', 'lt'], ['rtp', 'ltp'], ['rt3', 'lt3']].flatMap(([a, b]) => [[a, b], [b, a]]));
const mirrorMove = (m) => swaps[m] || (moveOf(m).cable ? m.replace(/[LR](?=P?C$)/, (s) => (s === 'L' ? 'R' : 'L')) : m);
export const mirrorRound = (line) => parseRound(line).toReversed().map((u) => { const m = u.moves.toReversed().map(mirrorMove); return m.length > 1 ? `(${m.join(' ')})` : m[0]; }).join(' ');

const ready = new Map();
/** A stitch from the library, mirrored if its id ends in ~, with its chart already knitted on paper. */
export function stitchOf(id) {
  if (!ready.has(id)) {
    const base = stitches[id.replace('~', '')];
    if (!base) return null;
    const chart = id.endsWith('~') ? base.chart.map(mirrorRound) : base.chart;
    ready.set(id, { ...base, id, chart, ...(chart && { rounds: knitChart(chart, base.width) }) });
  }
  return ready.get(id);
}
/** The chart as it's worked right across a piece, with the purl stitches that go between repeats. */
export function allOver(id) {
  const key = `${id}+`, s = stitchOf(id);
  if (!s?.gap) return s;
  if (!ready.has(key)) {
    const l = Math.floor(s.gap / 2), r = s.gap - l, side = (n) => (n ? `p${n}` : ''), chart = s.chart.map((c) => `${side(l)} ${c} ${side(r)}`.trim());
    ready.set(key, { ...s, id: key, chart, width: s.width + s.gap, gap: 0, rounds: knitChart(chart, s.width + s.gap) });
  }
  return ready.get(key);
}
const chartFor = (id) => (id.endsWith('+') ? allOver(id.slice(0, -1)) : stitchOf(id));

/** The id of the mirror image, or the same id if the stitch is symmetrical. */
export function mirrorOf(id) {
  const other = id.endsWith('~') ? id.slice(0, -1) : `${id}~`;
  return stitchOf(id).chart.join() === stitchOf(other).chart.join() ? id : other;
}

const covers = { body: ['all', 'body', 'both'], sleeve: ['all', 'sleeves', 'both'], yoke: ['all'] };
export const mainOn = (plan, part) => {
  const m = plan.texture?.main;
  if (!m || !covers[part].includes(m.where)) return null;
  const s = stitchOf(m.stitch), by = plan.yoke.some((y) => y.by === 2) ? s.by : 1;
  return plan.texture.asIs ? { ...s, by, w: 1, h: 1 } : s;
};
export const sameParity = (x, like) => { const n = Math.round(x); return (n - like) % 2 === 0 ? n : x > n ? n + 1 : n - 1; };

/** A panel: how many real stitches, and the room they take up. `like` keeps it dead centre (odd in odd, even in even). */
export function panelOf(plan, list, like = 0) {
  if (!list?.length) return null;
  const fabric = mainOn(plan, 'yoke')?.w || 1, parts = [{ id: 'p', n: PURLS }];
  for (const { id, times } of list) parts.push({ id, n: stitchOf(id).width * times + (stitchOf(id).extra || 0) }, { id: 'p', n: PURLS });
  if (plan.texture.asIs) { // their counts already include the panel; an extra purl keeps it central
    const n = parts.reduce((a, p) => a + p.n, 0), odd = Math.abs(n - like) % 2;
    parts.at(-1).n += odd;
    return { parts: parts.map((p) => ({ ...p, wide: p.n, phase: 0 })), n: n + odd, wide: n + odd };
  }
  const n = parts.reduce((a, p) => a + p.n, 0), room = parts.reduce((a, p) => a + p.n * (stitchOf(p.id)?.w || 1), 0) / fabric;
  // Never narrower than half its stitches or wider than twice: it has to be possible to increase or decrease into it in one round.
  const wide = Math.min(sameParity(room, like), sameParity(n * 2, like));
  return { parts: parts.map((p) => ({ ...p, wide: (p.n * wide) / n, phase: 0 })), n, wide };
}

/** Row of the yoke (counted from 1, after the markers) on which a panel begins: as soon as the section is wide enough. */
export function panelStart(plan, yokeRows, key, panel) {
  const markers = yokeRows.findIndex((r) => r.kind === 'plain'); // the round that places the markers
  for (let i = markers + 3; i < yokeRows.length; i += 2) { // odd rows only, so cables fall on the right side while the yoke is flat
    const row = yokeRows[i], before = yokeRows[i - 1];
    if ((key !== 'front' || !before.open) && before[key] >= panel.wide + 6) return i - markers;
  }
  return null; // too wide for the yoke: starts after dividing
}

const plainPart = (n, wide = n) => ({ id: 'k', n, wide, phase: 0 });
/** A stretch of the main fabric, starting `phase` stitches into the chart. */
function mainPart(main, n, wide, phase) {
  if (!main) return plainPart(n, wide);
  const s = allOver(main.id);
  return { id: s.id, n, wide, main: true, phase: ((phase % s.width) + s.width) % s.width };
}
/**
 * One section between two raglan lines, which is `width` stitches at its widest point so far.
 * `out` = extra stitches beyond its left and right edges (negative = inside). The main pattern is centred on the section
 * or runs outwards from the panel, so its columns stay in line as the section grows.
 * `soon` = a panel that starts further down: its place in the middle is kept plain until then.
 */
function section(main, panel, width, out, wides, soon, tidy) {
  if (main && soon) {
    const n = out.map((o) => (width - soon.wide) / 2 + o);
    return n[0] > 0 ? [mainPart(main, n[0], n[0], -n[0]), plainPart(soon.wide), mainPart(main, n[1], n[1], 0)] : [plainPart(width + out[0] + out[1])];
  }
  const middle = width - (panel?.wide || 0), left = Math.floor(middle / 2), n = panel ? [left + out[0], middle - left + out[1]] : [middle + out[0] + out[1]];
  const wide = wides || n, s = main && allOver(main.id);
  // Fisherman's rib grows 2 at a time from its edge stitches, so there the columns are counted from the edge.
  const start = !main ? 0 : main.by === 2 ? -out[0] : tidy && width % s.width === 0 ? 0 : Math.floor(s.width / 2) - Math.floor(width / 2) - out[0];
  if (!panel) return [mainPart(main, n[0], wide[0], start)];
  return [mainPart(main, n[0], wide[0], -n[0]), ...panel.parts, mainPart(main, n[1], wide[1], 0)].filter((p) => p.n > 0);
}

/** Stitches needed to fill `wide` with the main pattern when the yoke is plain: whole repeats if that is close enough. */
function fill(main, wide, asIs) {
  if (asIs) return wide;
  const s = allOver(main.id), exact = wide / main.w, whole = Math.max(1, Math.round(exact / s.width)) * s.width;
  return Math.abs(whole - exact) <= exact * 0.04 ? whole : Math.round(exact);
}
const pads = (plan) => [Math.floor(plan.underarm / 2), Math.ceil(plan.underarm / 2)];

/** Blocks for a band of entrelac. A block is a square standing on its point, much wider than its n stitches; see research/entrelac.md. */
export function entrelacFor(plan, bodySts, rounds) {
  const { sts, rows } = plan.gauge, k = 0.95 * 2 * Math.sqrt(sts / rows), cm = 10 / sts;
  let best = null;
  for (let n = 5; n <= 10; n++) {
    const blocks = Math.max(3, Math.round(bodySts / (k * n))), off = Math.abs((blocks * n * k) / bodySts - 1), tier = 0.95 * n * Math.sqrt(rows / sts);
    const tiers = Math.floor((rounds / tier - 2) / 2) * 2 + 1; // an odd number, so the yarn ends where the round began
    // Blocks about 7 cm across look right on a jumper.
    const score = off * 12 + Math.abs(n * k * cm - 7) / 7;
    if (tiers >= 1 && blocks * n < bodySts && (!best || score < best.score)) best = { n, blocks, tiers, rounds: Math.round((tiers + 1) * tier), score };
  }
  if (best) delete best.score;
  return best;
}

/** Height of a round compared with plain knitting: an average, because a panel and what's beside it have to share their rounds. */
const heightOf = (parts) => parts.reduce((n, p) => n + p.wide * (chartFor(p.id)?.h || 1), 0) / parts.reduce((n, p) => n + p.wide, 0);
/** Yarn used by a round compared with a plain round of the same size. */
export const yarnOf = (parts) => parts.reduce((n, p) => n + p.wide * (chartFor(p.id)?.yarn || 1), 0) / parts.reduce((n, p) => n + p.wide, 0);

/** The body below the armholes: front and back halves, in real stitches. */
export function bodyLayout(plan, { atSplit, bodySts }) {
  const main = mainOn(plan, 'body'), plainYoke = plan.texture?.main?.where !== 'all', pad = pads(plan), halves = {};
  for (const key of ['front', 'back']) {
    const across = atSplit[key], wide = across + plan.underarm, panel = main?.special ? null : panelOf(plan, plan.texture?.[key], across), start = -across / 2 - pad[0];
    if (main && !main.special && plainYoke) {
      const rest = wide - (panel?.wide || 0), n = panel ? 2 * fill(main, rest / 2, plan.texture.asIs) : fill(main, rest, plan.texture.asIs);
      halves[key] = { parts: section(main, panel, n + (panel?.wide || 0), [0, 0], panel ? [rest / 2, rest / 2] : [rest], null, true), n: n + (panel?.n || 0), wide, panel, start: -wide / 2 };
    } else halves[key] = { parts: section(main?.special ? null : main, panel, across, pad), n: wide + (panel ? panel.n - panel.wide : 0), wide, panel, start };
  }
  return { ...halves, sts: halves.front.n + halves.back.n, h: main && !main.special && plainYoke && !plan.texture.asIs ? heightOf([...halves.front.parts, ...halves.back.parts]) : 1 };
}

export function sleeveLayout(plan, { atSplit, sleeveSts }) {
  const main = mainOn(plan, 'sleeve'), plainYoke = plan.texture?.main?.where !== 'all', panel = panelOf(plan, plan.texture?.sleeve, atSplit.sleeve);
  const rest = sleeveSts - (panel?.wide || 0), n = main && plainYoke ? Math.max(1, Math.round(rest / main.w)) : rest;
  return { main, panel, sts: n + (panel?.n || 0), scale: rest / n, h: main && plainYoke && !plan.texture.asIs ? heightOf([mainPart(main, n, rest, 0), ...(panel?.parts || [])]) : 1 };
}

/** Everything the drawing and the instructions need to know about one jumper's textures. */
export function layoutOf(plan, e) {
  const markers = e.yoke.findIndex((r) => r.kind === 'plain'), rows = e.yoke.length - markers - 1, texture = plan.texture || {}, starts = {};
  for (const key of ['front', 'back', 'sleeve']) {
    const panel = panelOf(plan, texture[key], e.atSplit[key]);
    if (panel) starts[key] = panelStart(plan, e.yoke, key, panel) ?? rows + 2; // no room in the yoke: the dividing round sets it up
  }
  const yokeMain = mainOn(plan, 'yoke'), pad = pads(plan);
  /**
   * The stitches of one round of one piece, left to right as worn: { start, parts: [{ id, n, wide, phase, row }] }.
   * start is measured in yoke stitches from the middle of the piece. r counts from the top of that part.
   * Returns null for ribbing, braids and the marker round.
   */
  function strip(part, name, r) {
    // Row 0 of the main stitch is the plain round that changes to the right number of stitches for it.
    const key = name === 'left' || name === 'right' ? 'sleeve' : name, rowed = (parts, row, panelRow) => parts.map((p) => (p.main && row === 0 ? { ...plainPart(p.n, p.wide), main: true, row, phase: p.phase } : { ...p, row: p.main ? row : panelRow }));
    if (part === 'yoke') {
      const y = e.yoke[r], row = r - markers; // row 1 is the first after the markers
      if (row < 1) return null;
      const width = y[key] + (key === 'front' ? y.gap : 0), coming = starts[key] <= rows ? panelOf(plan, texture[key], e.atSplit[key]) : null, panel = row >= starts[key] ? coming : null;
      return { start: -width / 2, parts: rowed([plainPart(1), ...section(yokeMain, panel, width, [-1, -1], null, panel ? null : coming), plainPart(1)], row, row - starts[key] + 1) };
    }
    const round = part === 'body' ? e.body[r] : e.arm[r];
    if (round.kind !== 'plain') return null;
    const row = texture.main?.where === 'all' ? rows + r + 1 : r, panelRow = rows + r + 2 - starts[key];
    if (part === 'body') return { start: e.bodyLay[key].start, parts: rowed(e.bodyLay[key].parts, row, panelRow) };
    // Sleeve decreases eat into the pattern at the underarm, half from each side.
    const { main, panel, scale, sts } = e.sleeveLay, gone = (sts - round.total) / 2;
    if (texture.main?.where === 'all' || !main) {
      return { start: -e.atSplit.sleeve / 2 - pad[0] + gone, parts: rowed(section(main, panel, e.atSplit.sleeve, [pad[0] - gone, pad[1] - gone]), row, panelRow) };
    }
    const n = sts - (panel?.n || 0), left = Math.floor(n / 2) - gone, right = n - Math.floor(n / 2) - gone, wide = panel ? [left * scale, right * scale] : [(left + right) * scale];
    return { start: -((panel?.wide || 0) / 2 + left * scale), parts: rowed(section(main, panel, n + (panel?.wide || 0), [-gone, -gone], wide), row, panelRow) };
  }
  return { markers, rows, starts, strip };
}

/** What a move looks like when it can't be worked because some of its stitches aren't there: plain knit or purl. */
function restOf(unit) {
  const kinds = unit.moves.flatMap(({ name }) => {
    const m = moveOf(name);
    if (m.cable) { const { front, mid, back, left, purl } = m.cable, b = purl ? 'p' : 'k'; return [...Array(left ? front : back).fill(left || mid ? 'k' : b), ...Array(mid).fill(b), ...Array(left ? back : front).fill(left && !mid ? b : 'k')]; }
    return Array(m.uses).fill(name[0] === 'p' || name === 'rtp' ? 'p' : 'k');
  });
  return kinds;
}

/**
 * One part of a round -> the moves to draw: [{ name, was, now }], where the numbers are positions across the part (0 to n).
 * A cable, bobble or eyelet is only worked when all its stitches are inside the part.
 */
export function movesIn(part) {
  const s = chartFor(part.id), out = [];
  if (!s) { for (let i = 0; i < part.n; i++) out.push({ name: part.id, was: [i, i + 1], now: [i, i + 1] }); return out; }
  const units = s.rounds[(((part.row - 1) % s.rounds.length) + s.rounds.length) % s.rounds.length];
  for (let shift = -part.phase; shift < part.n; shift += s.width) for (const u of units) {
    const from = u.from + shift, to = u.to + shift;
    if (to <= 0.001 || from >= part.n - 0.001) continue;
    if (from >= -0.001 && to <= part.n + 0.001) { for (const m of u.moves) out.push({ name: m.name, was: m.was.map((x) => x + shift), now: m.now.map((x) => x + shift), unit: u }); continue; }
    const rest = restOf(u), step = (to - from) / rest.length;
    rest.forEach((name, i) => { const a = from + i * step; if (a >= -0.001 && a + step <= part.n + 0.001) out.push({ name, was: [a, a + step], now: [a, a + step] }); });
  }
  return out;
}
