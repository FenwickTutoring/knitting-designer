// Decides the colour and texture of every single stitch, for the 3D view and the chart.
import { expand } from './plan.js';
import { circularMoves } from './circular.js';
import { layoutOf, movesIn } from './texture.js';

/** Resize square-pixel art to a grid of stitches (stitches are wider than they are tall). */
export function artToStitches(rows, gauge) {
  const h = Math.max(1, Math.round((rows.length * gauge.rows) / gauge.sts));
  return Array.from({ length: h }, (_, r) => rows[Math.min(rows.length - 1, Math.floor(((r + 0.5) * rows.length) / h))]);
}

/** Square-pixel art as a chest picture. Its size is kept in cm, so it stays the same size in any yarn. */
export const motifFromArt = (cells, gauge) => motifFrom(cells, (cells[0].length * 10) / gauge.sts, (cells.length * 10) / gauge.sts);
export const motifFrom = (cells, widthCm, heightCm) => ({ cells, widthCm, heightCm, drop: 0 });

/**
 * The design with its chest picture worked out in stitches for this yarn, and kept to a size that fits this chest.
 * With a plan, it is also kept to the room between the neck and the ribbing (shrunk = it had to be made smaller for that).
 */
export function withPicture(design, gauge, chest, plan) {
  const m = design.motif;
  if (!m?.cells?.length) return { ...design, motif: null };
  const most = Math.min(1, (chest * 0.3) / m.widthCm, (chest * 0.36) / m.heightCm);
  let fit = most, motif = pictureRows(m, fit, gauge);
  while (plan && fit > most * 0.2) { const { first, last } = motifRoom(plan, motif); if (first <= last) break; fit *= 0.95; motif = pictureRows(m, fit, gauge); }
  return { ...design, motif: { ...motif, shrunk: fit < most } };
}
function pictureRows(m, fit, gauge) {
  const w = Math.max(1, Math.round((m.widthCm * fit * gauge.sts) / 10)), h = Math.max(1, Math.round((m.heightCm * fit * gauge.rows) / 10));
  const pick = (i, n, from) => Math.min(from - 1, Math.floor(((i + 0.5) * from) / n));
  const rows = Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, s) => m.cells[pick(r, h, m.cells.length)][pick(s, w, m.cells[0].length)]));
  return { ...m, rows };
}

export function makeFabric(plan, design) {
  const e = expand(plan), yokeLen = e.yoke.length, neck = plan.neckRounds, layout = layoutOf(plan, e), pad = Math.floor(plan.underarm / 2);
  const { main, rib } = design.colours, stripes = design.stripes, motif = design.motif, band = design.band;
  const stripeRound = stripes ? stripes.bands.flatMap((b) => Array(Math.max(1, b.rounds)).fill(b.colour)) : null;
  const ribRepeat = plan.rib === '1x1' ? 2 : 4;
  const kindAt = (panel, r) => (panel.part === 'band' ? 'rib' : { yoke: e.yoke, body: e.body, sleeve: e.arm }[panel.part][r]?.kind);
  const isRib = (panel, r) => kindAt(panel, r) === 'rib';
  const bandAt = band && (band.where === 'hem' ? plan.body.rounds - band.rows.length - 2 : 2);
  const motifTop = motif && motifStart(plan, motif, yokeLen);

  function colourAt(panel, s, r) {
    if (isRib(panel, r)) return rib || main;
    if (kindAt(panel, r) === 'braid') return Math.floor(s) & 1 ? design.colours.contrast || main : main;
    const round = panel.part === 'yoke' ? r : yokeLen + r; // rounds counted from the neck
    if (motif && panel.name === 'front' && panel.part !== 'sleeve') {
      const row = motif.rows[round - motifTop], c = row?.[Math.floor(s + row.length / 2)];
      if (c) return c;
    }
    if (band && panel.part === 'body') {
      const row = band.rows[r - bandAt];
      if (row) {
        // Count stitches right round the body so the repeat runs on unbroken from front to back.
        const at = panel.name === 'front' ? s : s + e.bodySts / 2, c = row[((Math.floor(at) % row.length) + row.length) % row.length];
        if (c) return c;
      }
    }
    // The yoke is one continuous round over body and sleeves, so it can only be striped as a whole.
    if (stripes?.where === 'all') return stripeRound[(round - neck) % stripeRound.length];
    if (stripes && stripes.where === (panel.part === 'sleeve' ? 'sleeves' : panel.part)) return stripeRound[r % stripeRound.length];
    return main;
  }
  /** Knit or purl in the ribbing. Round a V the rib is counted from the point, which is always a knit stitch. */
  function purlAt(s) { return ((s % ribRepeat) + ribRepeat) % ribRepeat >= ribRepeat / 2; }
  const pointed = plan.frontNeck && plan.frontNeck.centre < 2;
  const bandPurl = (s) => (pointed ? ((Math.floor(plan.frontNeck.bandSts / 2 - Math.abs(s + 0.5)) % ribRepeat) + ribRepeat) % ribRepeat < ribRepeat / 2 : purlAt(s));

  const cells = (from, to, name) => { const out = []; for (let s = Math.floor(from); s < to; s++) out.push({ name: typeof name === 'function' ? name(s) : name, was: [s, s + 1], now: [s, s + 1] }); return out; };
  const spread = ({ start, parts }, shift = 0) => {
    const out = []; let x = start + shift;
    for (const p of parts) {
      const k = p.wide / p.n, at = (v) => x + v * k;
      for (const m of movesIn(p)) out.push({ name: m.name, was: m.was.map(at), now: m.now.map(at) });
      x += p.wide;
    }
    return out;
  };
  /** Every move worked on round r of a panel, from s = -half to half (in yoke stitches from its middle). */
  function movesAt(panel, r, half) {
    const kind = kindAt(panel, r);
    if (panel.part === 'yoke' && plan.circular) return circularMoves(plan, e.yoke, panel.name, r, half);
    if (panel.part === 'band') return cells(-half, half, (s) => (bandPurl(s) ? 'p' : 'k'));
    // Round the body the rib is counted from the middle of the front, so it runs on unbroken across the sides.
    const from = panel.part === 'body' && panel.name === 'back' ? e.bodySts / 2 : 0;
    if (kind === 'rib') return cells(-half, half, (s) => (purlAt(s + from) ? 'p' : 'k'));
    if (kind === 'braid') { const top = (panel.part === 'body' ? e.body : e.arm).findIndex((x) => x.kind === 'braid'); return cells(-half, half, ['k', 'a', 'b'][r - top]); }
    const strip = layout.strip(panel.part, panel.name, r);
    if (!strip) return cells(-half, half, 'k');
    const own = spread(strip), first = strip.start, last = first + strip.parts.reduce((n, p) => n + p.wide, 0);
    if (panel.part === 'yoke') return [...cells(first - 2, first - 0.01, 'k').map((m) => slide(m, first)), ...own, ...cells(0, 2, 'k').map((m) => slide(m, last, 0))];
    // Round a tube the neighbouring stitches show at both edges.
    const round = (panel.part === 'body' ? e.body : e.arm)[r].wide, other = panel.part === 'body' ? layout.strip('body', panel.name === 'front' ? 'back' : 'front', r) : strip;
    const step = panel.part === 'body' ? round / 2 : round;
    const near = (m) => m.now.at(-1) > -half - 1 && m.now[0] < half + 1;
    return [...spread(other, -step).filter((m) => near(m) && m.now.at(-1) <= first + 0.01), ...own, ...spread(other, step).filter((m) => near(m) && m.now[0] >= last - 0.01)];
  }
  /** Line a run of whole stitches up so it ends (or starts) exactly at the edge of the knitting. */
  function slide(m, edge, from) { const d = from === undefined ? edge - Math.floor(edge - 0.01) - 1 : edge; const move = (x) => x + d; return { ...m, was: m.was.map(move), now: m.now.map(move) }; }

  const t = plan.texture, textured = !!(t && (t.main || t.front?.length || t.back?.length || t.sleeve?.length)) || !!plan.braid?.length || !!plan.circular;
  return { colourAt, movesAt, textured, fine: !!plan.circular, halfBody: e.bodySts / 2, entrelac: t?.entrelac && { n: t.entrelac.n, tiers: t.entrelac.tiers, top: t.entrelac.before, wide: e.bodySts / t.entrelac.blocks, tierRounds: t.entrelac.rounds / (t.entrelac.tiers + 1), contrast: t.entrelac.twoColour ? design.colours.contrast : null } };
}

/** Which chart stitch (from 1) the body round begins on, so that the band is centred on the front. */
export function bandFirstStitch(plan, band) {
  const e = expand(plan), n = band.rows[0].length;
  return ((((Math.floor(-e.atSplit.back / 2) + e.bodySts / 2) % n) + n) % n) + 1;
}

/** Round (counted from the cast-on) where the chest picture begins. */
export function motifStart(plan, motif, yokeLen = expand(plan).yoke.length) {
  const { first, last } = motifRoom(plan, motif, yokeLen);
  return Math.max(first, Math.min(Math.round(yokeLen * 0.62) + (motif.drop || 0), last));
}
/** The highest and lowest rounds the chest picture can begin on. */
function motifRoom(plan, motif, yokeLen = expand(plan).yoke.length) {
  // Low enough that the front is joined below a V, and already as wide as the picture.
  const e = expand(plan), width = motif.rows[0].length + 4, fits = e.yoke.findIndex((r) => !r.open && r.gap === 0 && r.front >= width);
  return { first: Math.max(plan.neckRounds + 1, fits < 0 ? yokeLen : fits), last: yokeLen + plan.body.rounds - motif.rows.length - 1 };
}
