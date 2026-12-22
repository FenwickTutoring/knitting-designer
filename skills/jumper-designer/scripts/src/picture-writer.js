// Writes out a jumper with cable pictures. Every round of a pictured piece is spelled out with its stitch count, so nothing is
// left to "work in pattern". proof.js reads these words back and knits them, so keep the two in step.
import { foldEdge, foldNote } from './plan.js';
import { moveOf } from './knit.js';
import { keyOf, pictureJumper } from './picture.js';
import { pullIn } from './art.js';
import { usNeedles } from './sizes.js';

const cm = (n) => `${Math.round(n * 2) / 2} cm`;
const both = (n) => `${cm(n)} (${(Math.round(n / 1.27) / 2)} in)`, needle = (n) => `${n} mm${usNeedles[n] ? ` (US ${usNeedles[n]})` : ''}`;
const names = { back: 'Back', front: 'Front', sleeve: 'Sleeve' };
const nth = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : /ch$/.test(word) ? 'es' : 's'}`;

/** ['k','k','p','2/1LPC'] -> 'k2, p1, 2/1 LPC'. Groups that repeat are said once: '(k1, p1) x6'. */
export function say(moves) {
  let words = [];
  for (const m of moves) { const last = words.at(-1); if (last && last.m === m && (m === 'k' || m === 'p')) last.n++; else words.push({ m, n: 1 }); }
  words = words.map(({ m, n }) => (m === 'k' || m === 'p' ? `${m}${n}` : moveOf(m).abbr));
  const out = [];
  for (let i = 0; i < words.length;) {
    let best = null;
    for (let len = 1; len <= 6; len++) {
      let times = 1;
      while (i + (times + 1) * len <= words.length && words.slice(i + times * len, i + (times + 1) * len).every((w, j) => w === words[i + j])) times++;
      if (times >= (len === 1 ? 2 : 3) && (!best || times * len > best.times * best.len)) best = { len, times };
    }
    if (best) { out.push(best.len === 1 ? `${words[i]} x${best.times}` : `(${words.slice(i, i + best.len).join(', ')}) x${best.times}`); i += best.len * best.times; } else out.push(words[i++]);
  }
  return out.join(', ');
}

/** [1, 3, 5, 9] -> 'every 2nd round from 1 to 5, then round 9' */
export function sayRounds(list) {
  const runs = [];
  for (let i = 0; i < list.length;) {
    const step = list[i + 1] - list[i];
    let j = i + 1;
    while (j + 1 < list.length && list[j + 1] - list[j] === step) j++;
    if (j - i >= 2) { runs.push(`every ${step === 1 ? '' : `${nth(step)} `}round from ${list[i]} to ${list[j]}`); i = j + 1; } else { runs.push(`round ${list[i]}`); i++; }
  }
  return runs.join(', then ');
}

const movesOf = (p, r) => p.lines[r].units.flatMap((u) => u.names);
/** 'Round 5: k1, ...  (54)' for rounds a to b. Rounds the same as the one before are joined together. */
function rounds(p, a, b) {
  const out = [];
  for (let r = a; r <= b; r++) {
    const text = say(movesOf(p, r)), last = out.at(-1);
    if (last && last.text === text && last.sts === p.have[r]) last.to = r; else out.push({ from: r, to: r, text, sts: p.have[r] });
  }
  return out.map((o) => `Round${o.from === o.to ? ` ${o.from}` : `s ${o.from} to ${o.to}`}: ${o.text}. (${o.sts})`);
}
/** Spread `less` decreases evenly over n stitches of plain knitting. */
export function evenly(n, less) {
  const out = [];
  for (let i = 0, used = 0; i < less; i++) { const end = Math.round(((i + 1) * n) / less); out.push(...Array(end - used - 2).fill('k'), 'k2tog'); used = end; }
  return less ? out : Array(n).fill('k');
}

/** A practice square cut from the busiest part of the picture: { rows, sts, rounds, width, height } in cm as it should measure. */
export const swatchFrom = (jumper) => (jumper.square === undefined ? (jumper.square = cutSwatch(jumper)) : jumper.square); // it takes a while to find, so remember it
function cutSwatch(jumper) {
  const cable = (n) => moveOf(n)?.cable;
  let best = null;
  for (const p of Object.values(jumper.pieces)) {
    if (!p.drawing) continue;
    const W = Math.min(34, p.sts[p.Y] - 8), H = Math.min(40, 2 * Math.floor(p.rounds / 4));
    for (let r0 = 1; r0 + H - 1 <= p.rounds; r0 += 4) for (let c0 = Math.max(p.room(r0)[0], p.room(r0 + H - 1)[0]) + 3; c0 + W <= Math.min(p.room(r0)[1], p.room(r0 + H - 1)[1]) - 3; c0 += 3) { // only where its whole width is there from top to bottom
      let score = 0;
      for (let r = r0; r < r0 + H; r += 2) for (const u of p.lines[r].units) if (u.at >= c0 && u.at + u.n <= c0 + W) { if (u.puff) score -= 1; else if (cable(u.names[0])) score += u.n; }
      if (!best || score > best.score) best = { p, r0, c0, W, H, score };
    }
  }
  if (!best || best.score <= 0) return null;
  const { p, r0, c0, W, H } = best, rows = [], units = [];
  for (let r = r0; r < r0 + H; r++) {
    const row = [], kept = [];
    for (const u of p.lines[r].units) {
      if (u.n === 1 ? u.at < c0 || u.at >= c0 + W : u.at + u.n <= c0 || u.at >= c0 + W) continue;
      if (!u.puff && u.at >= c0 && u.at + u.n <= c0 + W) { row.push(...u.names); kept.push(u); continue; }
      for (let c = Math.max(c0, u.at); c < Math.min(c0 + W, u.at + u.n); c++) { row.push(p.art.cells[r][c].stitch); kept.push({ n: 1, names: ['k'] }); } // cut by the edge: worked plain
    }
    rows.push(row); units.push({ units: kept });
  }
  const pull = pullIn(units, cable, Math.max(0, H / 2 - 10), Math.min(H, H / 2 + 10) - 1), { // across the middle, because that is where it is measured
    sts, rows: perTen } = jumper.gauge, plain = (W * 10) / sts;
  return { rows, sts: W, rounds: H, plainRows: 2 * Math.round(perTen / 2), pull, width: plain * (1 - pull), height: (H * 10) / perTen, plain, code: codeOf(`${jumper.design.yarn} ${jumper.design.needle} ${sts} ${perTen} ${rows.map(say).join(';')}`), piece: p.key, from: r0 };
}
/** Four letters that stand for a practice square, so a square from an earlier version of the design can't be used by mistake. */
function codeOf(text) {
  let n = 7;
  for (const c of text) n = (n * 31 + c.charCodeAt(0)) % 279841; // 23 letters to the power of 4
  return Array.from({ length: 4 }, (_, i) => 'ABCDEFGHJKLMNPQRSTUVWXY'[Math.floor(n / 23 ** i) % 23]).join('');
}

/**
 * Work the jumper out again from the practice square as it was really knitted ({ width, height, plain, code }, in cm, washed and dry).
 * The plain strip gives the stitches to 10 cm, the height the rounds to 10 cm, and the cables' width against the strip's how much they pull in.
 */
export function fitToSwatch(design) {
  const { swatch, ...rest } = design, first = pictureJumper(rest);
  if (!swatch) return first;
  const s = swatchFrom(first), { width, height, plain, code } = swatch;
  if (!s) throw new Error('This design has no cables, so it has no practice square. Give your tension as sts and rows instead.');
  if (String(code).trim().toUpperCase() !== s.code) throw new Error(`${code ? `The practice square with the code ${code} belongs to a different version of this design, whose code is ${s.code}` : `The swatch needs the code printed with the practice square`}. A square only fits the design it was cut from: use the same drawing, size, yarn, sts and rows as when the square was printed, or take swatch out and knit the new square.`);
  for (const [what, got, should] of [['width across the cables', width, s.width], [`height up to the top of row ${s.rounds}`, height, s.height], ['width of the plain part', plain, s.plain]]) {
    if (!(got > 0) || Math.abs(got / should - 1) > 0.3) throw new Error(`The ${what} of the practice square should be about ${should.toFixed(1)} cm, and yours is ${got} cm. Is that in centimetres, and did you knit all the stitches and rows?`);
  }
  const real = 1 - width / plain, scale = Math.max(0, real) / Math.max(0.02, s.pull);
  if (real < -0.04) throw new Error(`The cable part (${width} cm) can't be wider than the plain part (${plain} cm), because cables only pull in. Measure both again, lying flat and not stretched.`);
  if (scale > 3.5 || real > Math.min(0.4, Math.max(0.25, 2 * s.pull))) throw new Error(`The cables have pulled the square in from ${plain} to ${width} cm, which is far more than expected (${s.width.toFixed(1)} cm). Measure both again, lying flat and not stretched. If they are right, this drawing is too tight for this yarn: use a larger needle or fewer cables, and knit the new square.`);
  const own = { ...rest, sts: Math.round((100 * s.sts) / plain) / 10, rows: Math.round((100 * s.rounds) / height) / 10 }, shape = own.rows / own.sts / (first.gauge.rows / first.gauge.sts);
  if (shape < 0.82 || shape > 1.22) throw new Error(`Those measurements give ${own.sts} stitches and ${own.rows} rounds to 10 cm, and hardly anyone knits stitches that shape. Are the height (${height} cm) and the width of the plain part (${plain} cm) the right way round, and is the height up to the top of row ${s.rounds}?`);
  const guess = pictureJumper(own).pull;
  const out = pictureJumper({ ...own, picture: { ...design.picture, pull: Object.fromEntries(Object.entries(guess).map(([k, p]) => [k, Math.min(0.3, p * scale)])) } });
  return Object.assign(out, { design, measured: { ...swatch, expected: s, scale } });
}

/** How wide the body comes out, in cm, where the cables are fewest and where there are most: [narrowest, widest]. */
export function chestRange(jumper) {
  const { pieces, gauge, measured } = jumper, cable = (n) => moveOf(n)?.cable, widths = [], scale = measured?.scale ?? 1;
  const first = pieces.back.Y + 1, last = pieces.back.rounds;
  for (let r = first; r === first || r + 19 <= last; r += 10) { const end = Math.min(last, r + 19); widths.push(['back', 'front'].reduce((n, k) => n + pieces[k].sts[end] * (1 - scale * (pieces[k].drawing ? pullIn(pieces[k].art.rounds, cable, r, end) : 0)), 0) * (10 / gauge.sts)); }
  return [Math.min(...widths), Math.max(...widths)];
}

/** Yarn in metres, from the number of stitches really knitted: [likely, safe to buy]. */
const tidy = (n) => Math.ceil(n / 10) * 10;
export function yarnFor(jumper) {
  const { pieces, plan, e } = jumper, stitch = (10 / plan.gauge.sts) * 0.042; // a stitch uses about 4.2 stitch-widths of yarn
  const total = (p, from = 1) => p.have.slice(from).reduce((a, b) => a + b, 0), rib = (list) => list.filter((r) => r.kind === 'rib').reduce((n, r) => n + r.total, 0);
  const swatch = jumper.measured ? null : swatchFrom(jumper), square = swatch ? swatch.sts * (swatch.rounds + swatch.plainRows) : 0;
  const all = square + plan.castOn + total(pieces.back) + total(pieces.front) + 2 * total(pieces.sleeve) + rib(e.yoke) + rib(e.body) + 2 * rib(e.arm);
  return { stitches: all, likely: Math.round(all * stitch * 1.1), safe: Math.round(all * stitch * 1.5) };
}

export function writePicture(jumper, info = {}) {
  const { plan, pieces, e, measurements: m, gauge } = jumper, { back, front, sleeve } = pieces, Y = back.Y, stCm = 10 / gauge.sts, rowCm = 10 / gauge.rows;
  const big = `${info.needle} mm`, small = `${info.ribNeedle} mm`, out = [], add = (title, ...lines) => out.push({ title, lines: lines.flat(3).filter(Boolean) });
  const drawn = ['back', 'front', 'sleeve'].filter((k) => pieces[k].drawing), plain = ['back', 'front', 'sleeve'].filter((k) => !pieces[k].drawing);
  const word = (k) => (k === 'sleeve' ? 'each sleeve' : `the ${k}`), fabric = jumper.ground === 'p' ? 'purl' : 'knit', does = fabric === 'purl' ? 'Purl' : 'Knit';
  const yarn = yarnFor(jumper), swatch = jumper.measured ? null : swatchFrom(jumper), used = new Set(Object.values(pieces).flatMap((p) => p.lines.flatMap((l) => l.units.flatMap((u) => u.names))));
  const atHem = pieces.back.have.at(-1) + pieces.front.have.at(-1), hemRow = evenly(atHem, atHem - e.bodySts), left = pieces.sleeve.have.at(-1), under = pieces.back.pads[1] + pieces.front.pads[0], cuffRow = evenly(left, left - plan.sleeve.cuffSts);
  const [low, high] = chestRange(jumper);
  const extra = [...hemRow, ...cuffRow, ...(swatch?.rows.flat() || [])];
  const inYoke = (r) => pieces.back.have[r] + pieces.front.have[r] + 2 * pieces.sleeve.have[r];

  add('Before you start',
    info.status,
    info.sizeText,
    `Finished chest: ${high - low < 1.5 ? `about ${both((low + high) / 2)}` : `about ${both(low)} across the busiest cables and ${both(high)} where there are fewest`}, for a chest of ${both(m.chest)}. Upper arm: ${both(e.sleeveSts * stCm)}. With the ribbing, the underarm to the bottom edge is ${both(e.body.length * rowCm)}, and the underarm to the end of the sleeve is ${both(e.arm.length * rowCm)}.`,
    info.yarnText, `You will probably use about ${tidy(yarn.likely)} m of yarn. Knitters and yarns vary, so buy ${tidy(yarn.safe)} m (${tidy(yarn.safe * 1.0936)} yards) to be safe, from a shop that takes back unused balls (about ${(Math.round(yarn.stitches / 100) * 100).toLocaleString('en-GB')} stitches${swatch ? ', with the practice square' : ''}).`,
    `Needles: ${needle(info.needle)} circular for the main knitting, ${needle(info.ribNeedle)} for the ribbing. In each size you need a ${m.chest < 80 ? '40 cm and a 60' : '40 cm and an 80'} cm (${m.chest < 80 ? '16 and 24' : '16 and 32'} in) cable, and double-pointed needles for the lower sleeves. Or use one long circular and the magic loop method.`,
    `Tension: ${gauge.sts} stitches and ${gauge.rows} rounds to 10 cm (4 in) in plain knitting, worked in the round.`,
    'You also need 4 markers, scrap yarn to hold the sleeves, a cable needle and a darning needle.',
    'British words are used: tension is gauge, and to cast off is to bind off.');
  add('How to read the rounds',
    'The jumper is knitted from the neck down, in one piece, always with the right side facing you. Read every line from its beginning, in the order you knit it.',
    'The number in brackets at the end of a line is how many stitches that piece has when you finish the round. Count now and then: it is the quickest way to catch a slip.',
    'All cables and bobbles are on odd rounds. Even rounds are simpler, but read every line: textures, the edges of shaped areas and new stitches can change on any round.',
    '“x3” means three times in all. If the back or front of the jumper is mostly purl, you may like to put a marker every 20 stitches.',
    `${plan.rib} rib means ${plan.rib === '1x1' ? 'knit 1, purl 1' : 'knit 2, purl 2'} all the way round, the same on every round.`,
    'The neck is the same height at the front and the back.',
    'Pull the yarn snug on the first purl after every raised line. It keeps the edge of the cable crisp.');
  add('What the short names mean', [...new Set(['k', 'p', ...used, ...extra])].map((n) => `${moveOf(n).abbr}: ${moveOf(n).how}.`));

  if (swatch) add('Knit this practice square first',
    `It is a real piece of the ${swatch.piece}, from the busiest part of the picture. Cables pull knitting in by an amount nobody can be sure of until they knit it, so this square is what makes the jumper fit.`,
    `With ${big} needles, cast on ${swatch.sts} stitches. Always work with the right side facing: at the end of each row, slide the stitches back to the other end of the needle and leave a loose strand across the back.`,
    swatch.rows.reduce((list, row, i) => { const text = say(row), last = list.at(-1); if (last?.text === text) last.to = i + 1; else list.push({ from: i + 1, to: i + 1, text }); return list; }, []).map((o) => `Row${o.from === o.to ? ` ${o.from}` : `s ${o.from} to ${o.to}`}: ${o.text}.`),
    `Tie a scrap of coloured yarn to the edge of row ${swatch.rounds}, the row you have just knitted. You will measure up to it.`,
    'Now a plain part, to measure your own tension:',
    `Rows ${swatch.rounds + 1} to ${swatch.rounds + swatch.plainRows}: k${swatch.sts}.`,
    'Cast off, wash it, and let it dry flat. The plain part curls, so pin it flat without stretching it.',
    `Measure three things. Width across the middle of the cables: it should be ${swatch.width.toFixed(1)} cm. Height from the cast-on edge to the scrap of yarn at the top of row ${swatch.rounds}: ${swatch.height.toFixed(1)} cm. Width across the middle of the plain part: ${swatch.plain.toFixed(1)} cm.`,
    `If any of them is more than 3 mm out, don’t cast on yet. Give Claude all three and this square’s code, ${swatch.code}, and it will work the whole pattern out again for your knitting. If you change the design first, you need a new square.`);

  add('Neckband',
    `With ${small} needles, cast on ${plan.castOn} stitches using a stretchy cast-on${foldEdge(plan)}. Join in the round without twisting.`,
    `Work ${plan.neckRounds} rounds of ${plan.rib} rib.`, foldNote(plan));
  add('Place the markers',
    `Change to ${big} needles. Knit 1 round, placing the 4 markers as you go: knit ${back.sts[0]} (back), place marker, knit ${sleeve.sts[0]} (right sleeve), place marker, knit ${front.sts[0]} (front), place marker, knit ${sleeve.sts[0]} (left sleeve), place marker.`,
    `Check: ${back.sts[0]} + ${sleeve.sts[0]} + ${front.sts[0]} + ${sleeve.sts[0]} = ${plan.castOn} stitches. The last marker is the start of the round.`);

  const increases = (p) => p.sts.map((n, r) => (r >= 1 && r <= Y && n > p.sts[r - 1] ? r : 0)).filter(Boolean);
  add('Yoke',
    `Rounds are counted from here: the next one is round 1. There are ${Y} rounds in the yoke (about ${cm(Y * rowCm)}).`,
    `On every round, work the back, then the right sleeve, then the front, then the left sleeve. ${drawn.length ? `For ${drawn.map(word).join(' and ')}, follow the line for that round below, or the chart in jumper.html.` : ''}`,
    plain.map((k) => `${names[k]}: ${fabric} every round${fabric === 'purl' ? ', apart from a knit stitch at each end' : ''}. Increase on ${sayRounds(increases(pieces[k]))}: k1, ${fabric === 'purl' ? 'M1P' : 'M1L'}, ${fabric} to 1 stitch before the marker, ${fabric === 'purl' ? 'M1P' : 'M1R'}, k1.`),
    `After round ${Y}: back ${back.have[Y]}, front ${front.have[Y]}, each sleeve ${sleeve.have[Y]}. That is ${inYoke(Y)} stitches.`);
  for (const k of drawn) add(`${names[k]}, yoke rounds 1 to ${Y}`, k === 'sleeve' && 'Both sleeves are the same.', rounds(pieces[k], 1, Y));

  // ---------- dividing ----------
  const D = Y + 1, [b1, b2] = back.pads, [f1, f2] = front.pads;
  const middle = (p) => { const all = movesOf(p, D); return say(all.slice(p.pads[0], all.length - p.pads[1])); };
  const total = back.have[D] + front.have[D];
  add('Divide for the body and sleeves',
    `This is round ${D}. Take out the four markers as you reach them. Use a backward-loop cast-on for the new stitches.`,
    `Cast on ${b1} stitches. Back: ${middle(back)}. Put the next ${sleeve.have[Y]} stitches (right sleeve) on scrap yarn. Cast on ${b2 + f1} stitches.`,
    `Front: ${middle(front)}. Put the next ${sleeve.have[Y]} stitches (left sleeve) on scrap yarn. Cast on ${f2} stitches.`,
    `Check: ${total} stitches. The new round starts at the first cast-on stitch, under the left arm. The first ${back.have[D]} stitches are the back and the other ${front.have[D]} are the front. Put a marker between them, and one at the start of the round.`);
  const last = back.rounds, bodyPlain = ['back', 'front'].filter((k) => !pieces[k].drawing);
  add('Body',
    `Work rounds ${D + 1} to ${last} (about ${cm((last - Y) * rowCm)} from the underarm). On each round work the back, then the front.`,
    bodyPlain.map((k) => `${names[k]}: ${fabric} all ${pieces[k].have[last]} stitches on every round.`));
  for (const k of drawn.filter((x) => x !== 'sleeve')) add(`${names[k]}, body rounds ${D + 1} to ${last}`, rounds(pieces[k], D + 1, last));
  add('Hem',
    `Change to ${small} needles. Next round: ${say(hemRow)}. (${e.bodySts})`,
    `Work ${plan.body.hemRounds - 1} rounds of ${plan.rib} rib. Cast off loosely.`);

  // ---------- sleeves ----------
  const [d1, d2] = fabric === 'purl' ? ['p2tog', 'p2tog'] : ['k2tog', 'ssk'];
  const [s1, s2] = sleeve.pads, end = sleeve.rounds, decs = sleeve.sts.map((n, r) => (r > D && n < sleeve.sts[r - 1] ? r : 0)).filter(Boolean);
  const shaping = new Set(decs.flatMap((r) => [sleeve.lines[r].units[1], sleeve.lines[r].units.at(-2)].flatMap((u) => u.names)));
  add('Sleeves (make 2)',
    under === sleeve.cast ? '' : `There are ${under} cast-on stitches under each arm and you need ${sleeve.cast}: ${under > sleeve.cast ? `skip ${under - sleeve.cast} in the middle` : `pick up ${sleeve.cast - under} more in the corners, which also closes the gaps`}.`,
    `Put the ${sleeve.have[Y]} held stitches on ${big} needles and join the yarn at the middle of the underarm. This is round ${D}: pick up and knit ${s1}, then work the held stitches: ${middle(sleeve)}. Pick up and knit ${s2}. Place a marker. (${sleeve.have[D]})`,
    sleeve.drawing ? `Work rounds ${D + 1} to ${end} from the lines below.${decs.length ? ` The decreases near the ends (${shaping.size === 3 ? 'k2tog and ssk, or p2tog where the edge is purl' : [...shaping].join(' and ')}) shape the sleeve.` : ''}`
      : `Work rounds ${D + 1} to ${end}: ${fabric === 'purl' ? 'k1, purl to the last stitch, k1' : 'knit every round'}. ${decs.length ? `But decrease on ${sayRounds(decs)}: k1, ${d1}, ${fabric} to the last 3 stitches, ${d2}, k1. ` : ''}(${left})`);
  if (sleeve.drawing) add(`Sleeve, rounds ${D + 1} to ${end}`, rounds(sleeve, D + 1, end));
  add('Cuffs',
    `Change to ${small} needles. Next round: ${say(cuffRow)}. (${plan.sleeve.cuffSts})`,
    `Work ${plan.sleeve.cuffRounds - 1} rounds of ${plan.rib} rib. Cast off loosely.`);
  add('Finish', 'Close any small holes at the underarms and weave in the ends. Soak the jumper, squeeze it out in a towel and lay it flat to size. Don’t stretch the picture flat, and never iron it.', Object.values(pieces).some((p) => p.lines.some((l) => l.units.some((u) => u.puff))) && 'Pat the swollen areas up from behind with your hand, and let the jumper dry like that.');
  return out;
}
export { keyOf };
