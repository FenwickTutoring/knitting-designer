#!/usr/bin/env node
// Turns a design file into a knitting pattern, checks it, and shows it.
//   node knit.mjs design.json --look           quick: problems, and a flat picture of each drawn piece
//   node knit.mjs design.json --out folder     everything: pattern.txt, jumper.html (3D, pattern, chart), pictures
// A design can also be a .mjs file: export default (shapes) => ({ ...the design }). The shapes are the ready-made parts in shapes.js.
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defaultDesign } from '../src/designer.js';
import { fitToSwatch, swatchFrom, writePicture, yarnFor } from '../src/picture-writer.js';
import { patternToText } from '../src/writer.js';
import { proofKnit, sameAsModel } from '../src/proof.js';
import { moveOf } from '../src/knit.js';
import { ribNeedle, sizes, yarns } from '../src/sizes.js';
import { drawFlat } from '../src/flat.js';
import { png } from '../src/png.js';
import { makeBody } from '../src/body.js';
import { buildMesh } from '../src/mesh.js';
import { bunchedShare, createSim } from '../src/sim.js';
import { drawChart } from './chart.js';
import * as shapes from '../src/shapes.js';
import { makePage } from './page.js';

const LISTS = { size: sizes.map((s) => s.id), yarn: Object.keys(yarns), neck: ['crew', 'high', 'turtle', 'funnel', 'cowl', 'wide'], length: ['cropped', 'hip', 'tunic'], sleeve: ['short', 'elbow', 'three-quarter', 'long'], rib: ['1x1', '2x2'] };
const NUMBERS = { needle: [2, 15], sts: [6, 45], rows: [8, 65], ease: [-5, 40], bodyCm: [10, 80], sleeveCm: [5, 80] };
const OTHER = ['name', 'measurements', 'colour', 'picture', 'swatch'];

/** Fill in what the design leaves out, and refuse anything that isn't understood rather than ignore it. */
export function readDesign(given) {
  if (!given || typeof given !== 'object') throw new Error('The design file should give one design: export default (shapes) => ({ name, size, yarn, picture }).');
  const wrong = [], raw = Object.fromEntries(Object.entries(given).filter(([, v]) => v !== null && v !== undefined)); // null means not given
  for (const [k, v] of Object.entries(raw)) {
    if (LISTS[k]) { if (!LISTS[k].includes(v)) wrong.push(`${k} "${v}" isn't one of: ${LISTS[k].join(', ')}.`); } else if (NUMBERS[k]) { const [a, b] = NUMBERS[k]; if (typeof v !== 'number' || !(v >= a && v <= b)) wrong.push(`${k} must be a number from ${a} to ${b}.`); } else if (!OTHER.includes(k)) wrong.push(`I don't know the setting "${k}". The settings are: ${[...Object.keys(LISTS), ...Object.keys(NUMBERS), ...OTHER].join(', ')}.`);
  }
  if (!['back', 'front', 'sleeve'].some((k) => raw.picture?.[k])) wrong.push('The design needs a picture: { back, front, sleeve }, with at least one drawing.');
  if (![undefined, 'k', 'p'].includes(raw.picture?.ground)) wrong.push('picture.ground is for the pieces without a drawing, and can be "p" or "k". Give a drawing its own ground.');
  if (raw.swatch && (typeof raw.swatch !== 'object' || Object.keys(raw.swatch).some((k) => !['width', 'height', 'plain', 'code'].includes(k)) || ['width', 'height', 'plain'].some((k) => typeof raw.swatch[k] !== 'number') || typeof raw.swatch.code !== 'string')) wrong.push('swatch needs all four, from the washed practice square: { width: 14.5, height: 13.3, plain: 15.5, code: "ABCD" }. width is across the cables, height is up to the scrap of yarn where the plain part begins, plain is across the plain part, in cm.');
  for (const k of Object.keys(raw.picture || {})) if (!['back', 'front', 'sleeve', 'ground'].includes(k)) wrong.push(`I don't know picture.${k}. Use back, front, sleeve or ground.`);
  const known = ['chest', 'neck', 'opening', 'upperArm', 'wrist', 'armhole', 'sleeve', 'backLength', 'toHip', 'head'];
  for (const [k, v] of Object.entries(raw.measurements || {})) { if (!known.includes(k)) wrong.push(`I don't know the measurement "${k}". Use ${known.join(', ')}.`); else if (typeof v !== 'number' || !(v >= 5 && v <= 200)) wrong.push(`measurements.${k} must be a number of cm.`); }
  if (raw.colour && !/^#[0-9a-f]{6}$/i.test(raw.colour)) wrong.push('colour must look like "#a1b2c3".');
  if (wrong.length) throw new Error(wrong.join('\n'));
  const base = defaultDesign(), { name = 'Cable jumper', colour = '#d8c9ae', ...rest } = raw;
  // Ready-made parts give lists, so lists inside lists are fine.
  const flat = (d) => (d && typeof d === 'object' ? { ...d, ...Object.fromEntries(['strands', 'fills', 'knobs'].filter((k) => Array.isArray(d[k])).map((k) => [k, d[k].flat(Infinity)])) } : d);
  const picture = Object.fromEntries(Object.entries(raw.picture).map(([k, d]) => [k, flat(d)]));
  return { ...base, needle: yarns[raw.yarn || base.yarn].needle, ...rest, picture, name: String(name).replace(/\s+/g, ' '), colours: { main: colour, rib: null }, increaseEvery: 2 };
}

/** Everything about a jumper that can be worked out without yarn. */
export function makeJumper(design) {
  const jumper = fitToSwatch(design), y = yarns[design.yarn], swatch = swatchFrom(jumper), size = sizes.find((s) => s.id === design.size);
  const status = jumper.measured ? 'Every stitch of this pattern has been checked by computer, and it is fitted to your own practice square. Nobody has knitted the whole jumper yet.' : `Every stitch of this pattern has been checked by computer, but nobody has knitted it yet. The size is an estimate until you ${swatch ? 'knit the practice square' : 'check your tension'}.`;
  const sections = writePicture(jumper, { needle: design.needle, ribNeedle: ribNeedle(design.needle), status, sizeText: `Size: ${size.label}.`, yarnText: `Yarn: ${y.name}, in one plain light or medium colour so the cables show. Springy wool shows them best; cotton and alpaca go flat. ${Math.ceil(yarnFor(jumper).likely / y.metresPer50g)} to ${Math.ceil(yarnFor(jumper).safe / y.metresPer50g)} balls of 50 g, if a ball has about ${y.metresPer50g} m.` });
  const text = patternToText(sections, design.name), proof = proofKnit(text), different = sameAsModel(proof, jumper.pieces, jumper.measured ? null : swatch, (n) => moveOf(n).abbr);
  const chart = chartErrors(jumper, proof.fabric);
  return { jumper, sections, text, swatch: jumper.measured ? null : swatch, facts: proof.facts, errors: [...proof.errors, ...different, ...chart] };
}

/** Compare the chart with the words, move by move. */
function chartErrors(jumper, fabric) {
  const drawn = [], out = [], rows = new Map();
  drawChart(jumper, drawn);
  for (const d of drawn) { const id = `${d.key} ${d.r}`; if (!rows.has(id)) rows.set(id, new Map()); const at = rows.get(id); at.set(d.at, [...(at.get(d.at) || []), moveOf(d.name).abbr]); }
  for (const [key, p] of Object.entries(jumper.pieces)) if (p.drawing) for (let r = 1; r <= p.rounds; r++) {
    const own = fabric[key][r], words = own?.moves || own || []; let i = own?.moves ? -own.before : 0;
    for (const u of p.lines[r].units) {
      const said = words.slice(Math.max(0, i), Math.max(0, i + u.names.length)); i += u.names.length;
      if (!said.length) continue; // cast on under the arm
      if (rows.get(`${key} ${r}`)?.get(u.at)?.join() !== said.join()) { out.push(`${key}, round ${r}: the chart and the words are different.`); break; }
    }
  }
  return out;
}

function settle(jumper) {
  const body = makeBody(jumper.measurements), mesh = buildMesh(jumper.e, jumper.plan, body), sim = createSim(mesh, body);
  for (let i = 0; i < 180; i++) sim.step();
  return { pos: sim.pos, folded: bunchedShare(mesh, sim.pos) };
}

/** ', line 12' for a slip in a design file, if Node can tell. */
function lineOf(err, file) {
  const find = (text) => text?.match(new RegExp(`${basename(file).replace(/\W/g, '\\$&')}:(\\d+)`))?.[1];
  const line = find(err.stack) || (err instanceof SyntaxError && /js$/.test(file) && find(spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' }).stderr));
  return line ? `, line ${line}` : '';
}

async function main() {
  const args = process.argv.slice(2).flatMap((a) => (a.startsWith('--out=') ? ['--out', a.slice(6)] : [a])), file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--out'), look = args.includes('--look'), folder = args[args.indexOf('--out') + 1];
  const strange = args.find((a, i) => a.startsWith('--') ? !['--look', '--out'].includes(a) : a !== file && args[i - 1] !== '--out');
  if (strange) throw new Error(`I don't know "${strange}". Use: node knit.mjs design.mjs [--look] [--out folder]`);
  if (args.includes('--out') && (!folder || folder.startsWith('--'))) throw new Error('--out needs the name of a folder after it.');
  if (!file) { console.log('Use: node knit.mjs design.json [--look] [--out folder]'); process.exitCode = 1; return; }
  let raw;
  try {
    if (/\.m?js$/.test(file)) { const { default: made } = await import(pathToFileURL(resolve(file))); raw = JSON.parse(JSON.stringify(typeof made === 'function' ? made(shapes) : made) ?? 'null'); } else raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) { throw new Error(`${file}${lineOf(err, resolve(file))}: ${err.message}`); }
  const design = readDesign(raw), out = args.includes('--out') ? folder : join(dirname(file), basename(file).replace(/\.\w+$/, ''));
  const made = makeJumper(design), { jumper } = made, st = 10 / jumper.gauge.sts, row = 10 / jumper.gauge.rows;
  mkdirSync(out, { recursive: true });
  if (!look) for (const f of ['pattern.txt', 'jumper.html']) rmSync(join(out, f), { force: true }); // so an old pattern can't be taken for this one
  for (const p of Object.values(jumper.pieces)) if (p.drawing) {
    const w = p.wide[p.Y + 1] * st, h = p.rounds * row, [a, b] = p.drawing.size;
    console.log(`${p.key}: ${w.toFixed(0)} cm wide, ${h.toFixed(0)} cm tall, ${p.sts[p.Y + 1]} stitches (${st.toFixed(2)} cm each), ${p.rounds} rounds (${row.toFixed(2)} cm each), ${p.art.crossings} crossings. Underarm at y = ${((p.Y * b) / p.rounds).toFixed(0)} in the drawing.`);
    console.log(`  Room each side of the middle: ${[0, 0.1, 0.2, 0.3].map((t) => { const r = Math.max(1, Math.round(t * p.rounds)); return `y ${(t * b).toFixed(0)}: ${(((p.sts[r] / 2 - 2) * a) / p.across).toFixed(1)}`; }).join(', ')}, y ${b}: ${(((p.sts[p.rounds] / 2 - 2) * a) / p.across).toFixed(1)}`);
    if (Math.abs(a / b / (w / h) - 1) > 0.15) console.log(`  The drawing is ${a} x ${b} but the piece is ${w.toFixed(0)} x ${h.toFixed(0)} cm, so it will be stretched. Set size: [${w.toFixed(0)}, ${h.toFixed(0)}] and redraw if that matters.`);
    const picture = join(out, `${p.key}.png`); writeFileSync(picture, png(drawFlat(jumper, p.key, { colour: design.colours.main, guides: look }))); console.log(`  Picture: ${picture}`);
  }
  if (look) console.log('On the back and front pictures, the parts outside the red dashed lines turn round the side of the body.');
  for (const n of jumper.notes) console.log(`${n.level === 'bad' ? 'MUST FIX' : 'Note'}: ${n.text}`);
  const bad = jumper.notes.some((n) => n.level === 'bad');
  if (!bad) for (const e of made.errors) console.log(`PATTERN ERROR: ${e}`); // with a line out of place the words can't be right yet, so don't list what follows from it
  if (bad || made.errors.length) { console.log('\nNot ready to knit. No pattern was written.'); process.exitCode = 1; return; }
  if (look) { console.log(`\nNo stitch errors. Look at the picture, then run again without --look.${existsSync(join(out, 'pattern.txt')) ? ' The pattern already in that folder is from an earlier version.' : ''}`); return; }

  const { pos, folded } = settle(jumper), pct = Math.round(folded * 100);
  const checks = [
    `The written words were knitted stitch by stitch on paper by a separate program: ${made.facts.moves.toLocaleString('en-GB')} moves over ${made.facts.rounds} rounds, and every stitch count agrees.`,
    'The words, the chart and the 3D jumper hold exactly the same stitches.',
    'No cable is wider than 8 stitches, there is a plain round between any two cable rounds, and every cable is explained correctly.',
    jumper.measured ? `Fitted to your practice square (${jumper.measured.width} x ${jumper.measured.height} cm, and ${jumper.measured.plain} cm across the plain part).` : !made.swatch ? 'NOT yet checked: your tension. Knit a plain square in the round, count its stitches and rounds to 10 cm, and give them to Claude.' : 'NOT yet checked: your tension and how much your cables pull in. Knit the practice square and give Claude its three measurements.',
    `In the 3D model ${pct}% of the fabric is folded${pct > 8 ? ', which is more than usual. Turn it round in 3D and look for ripples below the neck. With a wide neck or cowl, a closer neck usually helps' : ', which is normal'}.`,
    'NOT checked by a person: nobody has knitted this jumper yet.',
  ];
  writeFileSync(join(out, 'pattern.txt'), `${made.text}\n`);
  const script = readFileSync(new URL('./viewer.bundle.js', import.meta.url), 'utf8');
  writeFileSync(join(out, 'jumper.html'), makePage({ name: design.name, sections: made.sections, checks, script, data: { design, pos: Buffer.from(pos.buffer, pos.byteOffset, pos.byteLength).toString('base64') } }));
  if (made.swatch) console.log(`Practice square ${made.swatch.code}: should measure width ${made.swatch.width.toFixed(1)}, height ${made.swatch.height.toFixed(1)}, plain ${made.swatch.plain.toFixed(1)} cm.`);
  console.log(`\n${checks.join('\n')}\n\nSaved: ${join(out, 'jumper.html')} (open this one), ${join(out, 'pattern.txt')}`);
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) main().catch((err) => { console.log(`MUST FIX: ${err.message}`); process.exitCode = 1; });
