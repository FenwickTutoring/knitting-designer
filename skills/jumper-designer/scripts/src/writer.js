// Writes a plan out as instructions a knitter can follow.
import { BRAID_ROUNDS, expand, foldEdge, foldNote, neckIncreaseRows } from './plan.js';
import { allOver, layoutOf, mainOn, stitchOf } from './texture.js';
import { moveOf, parseRound, sayRound } from './knit.js';
import { entrelacLines } from './entrelac.js';

const cm = (n) => `${Math.round(n * 2) / 2} cm`;
const everyText = (n, what = 'round') => (n === 1 ? `every ${what}` : `every ${n}${ordinal(n)} ${what}`);
const times = (n) => `${n} ${n === 1 ? 'time' : 'times'}`;
const rounds = (n) => `${n} ${n === 1 ? 'round' : 'rounds'}`;
const lower = (name) => name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
const listed = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const change = (by, to) => (by > 0 ? `increasing ${by} evenly to ${to}` : by < 0 ? `decreasing ${-by} evenly to ${to}` : '');

/** What a stitch is called in the pattern. Patterns are read back by looking for exactly these names. */
export const nameOf = (id) => { const s = stitchOf(id.replace('+', '')); return `${s.name}${id.includes('~') ? ' (mirrored)' : ''}`; };
export const placeNames = { all: 'the yoke, body and sleeves', both: 'the body and sleeves', body: 'the body', sleeves: 'the sleeves' };
const has = (id, move) => !!id && !!stitchOf(id).chart?.some((c) => new RegExp(`\\b${move}\\b`).test(c));
/** Fisherman's rib needs an ordinary k1, p1 round under it first. (The half versions drop those stitches anyway.) */
const needsRib = (id) => has(id, 'kb') && has(id, 'pb');
/** Does it knit into the stitch below? New stitches have nothing below them, so they need one ordinary round first. */
const goesBelow = (id) => has(id, 'kb') || has(id, 'pb');
/** Does any stitch pattern begin while the yoke is still worked back and forth? */
export function startsFlat(plan, lay = layoutOf(plan, expand(plan))) {
  return !!plan.frontNeck && (!!mainOn(plan, 'yoke') || Object.values(lay.starts).some((r) => r <= plan.frontNeck.rows));
}

/** Returns [{ title, lines }]. The numbers all come from expand(), so text and 3D can't disagree. */
export function writePattern(plan, info = {}) {
  const e = expand(plan), lay = layoutOf(plan, e), t = plan.texture, neck = plan.frontNeck, braid = plan.braid || [];
  const rowCm = 10 / plan.gauge.rows, stCm = 10 / plan.gauge.sts;
  const { split, underarm } = plan, through = mainOn(plan, 'yoke'), lowerMain = !through && t?.main && !stitchOf(t.main.stitch).special ? stitchOf(t.main.stitch) : null;
  const needle = info.needle, small = info.ribNeedle, big = needle ? `${needle} mm` : 'the larger', fine = small ? `${small} mm` : 'the smaller';
  const colours = info.colourNotes || [];
  const sections = [];
  const add = (title, ...lines) => sections.push({ title, lines: lines.flat(2).filter(Boolean) });
  const panels = { front: e.bodyLay.front.panel, back: e.bodyLay.back.panel, sleeve: e.sleeveLay.panel };
  const textured = !!(through || lowerMain || panels.front || panels.back || panels.sleeve);
  const uses = stitchesUsed(plan), cables = uses.some((id) => chartOf(id).chart.some((c) => parseRound(c).some((u) => u.moves.some((m) => moveOf(m).cable))));

  add('Before you start',
    info.sizeText,
    `Finished chest: ${cm(e.bodySts * stCm)}. Finished upper arm: ${cm(e.sleeveSts * stCm)}.`,
    info.yarnText,
    needle && `Needles: ${needle} mm circular for the main knitting, ${small} mm for the ribbing, plus the same sizes for small rounds (double-pointed, or a long circular).`,
    `Tension: ${plan.gauge.sts} stitches and ${plan.gauge.rows} rounds to 10 cm in ${through ? lower(through.name) : 'plain knitting'}, worked in the round.`,
    lowerMain && !t.asIs && `Knit a second swatch in ${lower(lowerMain.name)}. This pattern expects about ${Math.round(plan.gauge.sts / lowerMain.w)} stitches and ${Math.round(plan.gauge.rows / lowerMain.h)} rounds to 10 cm, which is typical but not certain. If yours is wider or narrower, the ${t.main.where === 'sleeves' ? 'sleeves' : 'body'} will be too.`,
    `You need 4 markers, scrap yarn to hold the sleeves, ${cables ? 'a cable needle, ' : ''}and a darning needle.${braid.length ? ' The braid needs a little yarn in a second colour.' : ''}`);

  if (t || braid.length) add('Stitches used',
    t?.main && `All over: ${nameOf(t.main.stitch)}, on ${placeNames[t.main.where]}.`,
    [['front', 'Front'], ['back', 'Back'], ['sleeve', 'Sleeve']].map(([k, word]) => t?.[k]?.length && panelText(word, t[k], panels[k])),
    braid.length && `Latvian braid: just above the ribbing on ${braid.length > 1 ? 'the hem and cuffs' : `the ${braid[0]}`}.`,
    uses.length && 'Read each round in the order you knit it. After the last one, start again at round 1. Work a cable, bobble or hole only when all its stitches are there; at the edge of a section, just knit or purl them.',
    uses.length && startsFlat(plan, lay) && flatRule(uses),
    t?.asIs && uses.length && 'Stitch counts are as in the original pattern, so nothing is added or taken away for these stitches.');
  for (const id of uses) add(stitchTitle(id), chartLines(chartOf(id).chart), chartOf(id).tip);
  const words = glossary(uses, t?.entrelac ? ['ssk', 'p2tog'] : []);
  if (words.length) add('What the short names mean', words);

  const steps = plan.yoke.filter((s) => s.times > 0), double = steps.some((s) => s.by === 2), oneRib = needsRib(through?.id) && !neck ? 'Work k1, p1 across, matching the ribbing' : 'Knit 1 round', verb = oneRib[0] === 'W' ? ['Work', 'work'] : ['Knit', 'knit'];
  if (neck) {
    add('Cast on',
      `With ${big} needles, cast on ${plan.castOn} stitches. Don’t join. You knit back and forth until the front neck is shaped, and add the neckband at the end.`);
    const edge = split.front / 2;
    add('Place the markers',
      `Purl 1 row (the wrong side), placing the 4 markers as you go:`,
      `Purl ${edge} (right front), place marker, purl ${split.sleeve} (right sleeve), place marker, purl ${split.back} (back), place marker, purl ${split.sleeve} (left sleeve), place marker, purl ${edge} (left front).`,
      `Check: ${edge} + ${split.sleeve} + ${split.back} + ${split.sleeve} + ${edge} = ${plan.castOn} stitches.`);
  } else {
    add('Neckband',
      `With ${fine} needles, cast on ${plan.castOn} stitches using a stretchy cast-on${foldEdge(plan)}. Join in the round without twisting.`,
      `Work ${plan.neckRounds} rounds of ${plan.rib} rib.`, foldNote(plan));
    add('Place the markers',
      `Change to ${big} needles. ${oneRib}, placing the 4 markers as you go:`,
      `${verb[0]} ${split.back} (back), place marker, ${verb[1]} ${split.sleeve} (right sleeve), place marker, ${verb[1]} ${split.front} (front), place marker, ${verb[1]} ${split.sleeve} (left sleeve), place marker.`,
      double && 'Begin and end every section with a knit stitch, so two knit stitches sit together at each marker. The sleeves shift by one stitch from the ribbing.',
      `Check: ${split.back} + ${split.sleeve} + ${split.front} + ${split.sleeve} = ${plan.castOn} stitches. The last marker is the start of the round.`);
  }

  // ---------- yoke ----------
  const where = (s) => (s.body && s.sleeve ? 'body and sleeves' : s.body ? 'body only' : 'sleeves only');
  const used = new Set(steps.map(where));
  const hasPanels = Object.values(lay.starts).some((r) => r <= lay.rows), busy = through || hasPanels, across = busy ? 'work in pattern' : 'knit';
  const counts = (y, front = y.front) => `${y.total + front - y.front} stitches: back ${y.back}, ${y.open && front === y.front ? `each front ${front / 2}` : `front ${front}`}, each sleeve ${y.sleeve}`;
  let done = lay.markers;
  const stepLines = steps.map((s) => {
    done += s.every * s.times;
    return `Increase ${s.by === 2 ? 'by 2 ' : ''}on ${where(s)}, ${everyText(s.every)}, ${times(s.times)} (${rounds(s.every * s.times)}). You now have ${counts(e.yoke[done])}.`;
  });
  // Everything that goes on alongside the raglan increases, in the order it comes up.
  const alongside = [...(neck ? neckLines() : []), ...['back', 'front', 'sleeve'].filter((k) => lay.starts[k] <= lay.rows).map((k) => ({ row: lay.starts[k] - 1, text: panelStartText(k) }))].sort((x, y) => x.row - y.row);
  add('Yoke',
    neck && 'Count rows from here: row 1 is the next one, on the right side. “Round” means row until you join.',
    double ? 'The increases are made in the first and last stitch of each section, 2 at a time, so that knit stitches stay over knit stitches.'
      : 'The increases sit one stitch either side of a marker, which makes the diagonal raglan lines.',
    double && 'Increase round (adds 16): on a round 1 of the pattern, *work k1, yo, k1 all into the first stitch, work in pattern to the last stitch before the marker, work k1, yo, k1 all into it, slip marker; repeat from * 3 more times. On the next round work each of those groups as k1, p1, k1.',
    !double && used.has('body and sleeves') && `Increase round, body and sleeves (adds 8): *knit 1, make 1 left, ${across} to 1 stitch before the marker, make 1 right, knit 1, slip marker; repeat from * 3 more times.`,
    !double && used.has('body only') && `Increase round, body only (adds 4): increase as above on the back and the front, and just ${across} across the sleeves.`,
    !double && used.has('sleeves only') && `Increase round, sleeves only (adds 4): increase as above on the two sleeves, and just ${across} across the back and front.`,
    double && (used.has('body only') || used.has('sleeves only')) && 'Where it says body only or sleeves only, work the increases in just those sections (adds 8).',
    neck && `While you are working flat, start at the left front: *${across} to 1 stitch before the marker, make 1 right, knit 1, slip marker, knit 1, make 1 left; repeat from * 3 more times, then ${across} to the end.${through ? '' : ` Purl the wrong-side rows${startsFlat(plan, lay) ? ', except over a panel, where you follow its chart' : ''}.`}`,
    neck && steps.some((s) => s.every % 2) && 'If an increase falls on a wrong-side row, work it the same way in purl: purl 1 either side of the marker and make the new stitches purlwise.',
    `The increase round comes first each time, then ${busy ? 'rounds in pattern' : 'plain knit rounds'} until the next one.`,
    through && mainStart(),
    stepLines,
    plan.yokePlain > 0 && `${busy ? 'Work' : 'Knit'} ${rounds(plan.yokePlain)}${busy ? ' in pattern' : ''} with no increases.`,
    alongside.length > 0 && 'AT THE SAME TIME, as you work those rounds:',
    alongside.map((x) => x.text),
    hasPanels && extraText(),
    `The yoke should now measure about ${cm(e.yoke.length * rowCm)} from the cast-on edge.`);

  function mainStart() {
    const first = `The first and last stitch of every section stay plain knit. Everything between them is ${lower(through.name)}, starting with round 1 on the first ${neck ? 'row' : 'round'} after the markers.`;
    if (double) return `${first} It carries straight on from the k1, p1.`;
    const width = allOver(through.id).width, one = e.yoke[lay.markers + 1], keys = ['back', 'front', 'sleeve'], soon = keys.filter((k) => lay.starts[k] <= lay.rows), free = keys.filter((k) => !soon.includes(k));
    const called = { back: 'the back', front: neck ? 'the fronts' : 'the front', sleeve: 'each sleeve' }, at = (k) => lay.strip('yoke', k, lay.markers + 1).parts.find((p) => p.main).phase + 1;
    const out = [first];
    if (soon.length) {
      out.push(`Until its panel starts, keep the middle of a section plain: ${listed(soon.map((k) => `${panels[k].wide} stitches on ${called[k]}`))}.`);
      if (width > 1) out.push('Work the pattern outwards from there: the last stitch before the middle is the last stitch of a repeat, and the first one after it is pattern stitch 1. It then stays in line with the panel.');
      if (neck && soon.includes('front')) out.push('For the fronts, imagine the neck filled in: they are as wide as the back all the way down, so the pattern starts and ends at the same distance from the markers as it would there.');
    }
    if (width > 1 && free.length) {
      const named = free.filter((k) => !(neck && k === 'front'));
      const same = !soon.length && named.length > 1 && named.every((k) => at(k) === at(named[0]));
      if (named.length) out.push(`Begin ${same ? `every section on pattern stitch ${at(named[0])}` : listed(named.map((k) => `${called[k]} on pattern stitch ${at(k)}`))}, so the pattern sits in the middle.${one.inc ? ' The stitch you make at the start of a section on that first round counts as the first of these.' : ''}`);
      if (neck && free.includes('front')) out.push('Match the fronts to the back, not to the sleeves: the right front starts after its marker on the same pattern stitch as the back starts on in that row, and the left front ends before its marker on the same pattern stitch as the back ends on.');
    }
    out.push('Take new stitches into the pattern as they appear.');
    if (goesBelow(through.id)) out.push('Work a stitch made on the last round as an ordinary knit or purl.');
    return out.join(' ');
  }
  /** [{ row, text }] for shaping the front neck and joining. */
  function neckLines() {
    const rows = neckIncreaseRows(neck), groups = neck.incs.filter((g) => g.times > 0).map((g, i) => ({ ...g, times: g.times - (i === 0 ? 1 : 0) })).filter((g) => g.times > 0);
    const y = e.yoke[lay.markers + neck.rows], round = neck.centre > 1, stay = through || lay.starts.sleeve <= neck.rows;
    const onto = stay // an extra part-row would show in a stitch pattern
      ? 'Cut the yarn. Slip the left front and left sleeve stitches to the right needle without working them, and join the yarn again at the marker before the back.'
      : 'Knit on across the left front and left sleeve to the marker before the back. Don’t count this part-round.';
    return [
      rows.length > 0 && { row: rows[0], text: `Front neck: make 1 left after the first stitch of the row, and make 1 right before the last stitch (2 more stitches). Do this first on row ${rows[0]}${groups.length ? `, then ${listed(groups.map((g) => `${everyText(g.every, 'row')} ${times(g.times)}`))}` : ''}. That is rows ${listed(rows)}. Some of these are also raglan increase rows, so do both.` },
      { row: neck.rows, text: `Join after row ${neck.rows}: at the end of that row, ${round ? `cast on ${neck.centre} stitches for the centre front` : neck.centre ? 'cast on 1 stitch for the point of the V' : 'don’t turn'}. You now have ${counts(y, y.front + neck.centre)}. ${onto} That marker is now the start of the round, and you carry on in the round.${round && goesBelow(through?.id) ? ' The first time you come to the new stitches, work them as ordinary knits and purls.' : ''}` },
    ].filter(Boolean);
  }
  function panelStartText(k) {
    const p = panels[k], start = lay.starts[k], row = e.yoke[lay.markers + start - 1], side = Math.floor((row[k] - p.wide) / 2), extra = p.n - p.wide, flat = neck && start - 1 <= neck.rows;
    const what = k === 'sleeve' ? 'each sleeve' : `the ${k}`, title = `${k === 'sleeve' ? 'Sleeve' : k === 'front' ? 'Front' : 'Back'} panel`;
    const middle = flat ? `purl the middle ${p.wide}${extra > 0 ? `, making ${extra} new ${extra === 1 ? 'stitch' : 'stitches'} purlwise${extra === 1 ? '' : ', spread evenly'}, to give ${p.n}` : extra < 0 ? `, purling 2 together ${times(-extra)} to leave ${p.n}` : ''}` : `work the middle ${p.wide} plain${extra ? `, ${change(extra, p.n)}` : ''}`;
    return `${title}: on ${flat ? `row ${start - 1}, a wrong-side row,` : `round ${start - 1} (counting from the markers)`} work ${side} stitches of ${what} after the marker, then ${middle}. From round ${start}, work the panel over those ${p.n} stitches, starting at round 1 of each stitch pattern.`;
  }
  function extraText() {
    const on = ['back', 'front', 'sleeve'].filter((k) => panels[k] && lay.starts[k] <= lay.rows && panels[k].n !== panels[k].wide);
    return on.length > 0 && `These counts leave out the extra stitches in the panels: ${listed(on.map((k) => `${Math.abs(panels[k].n - panels[k].wide)} ${panels[k].n > panels[k].wide ? 'more' : 'fewer'} on ${k === 'sleeve' ? 'each sleeve' : `the ${k}`}`))}.`;
  }

  // ---------- divide ----------
  const extra = (k) => (panels[k] && lay.starts[k] <= lay.rows ? panels[k].n - panels[k].wide : 0);
  const have = { back: e.atSplit.back + extra('back'), front: e.atSplit.front + extra('front'), sleeve: e.atSplit.sleeve + extra('sleeve') };
  const bodyTextured = !!(mainOn(plan, 'body') && !t.entrelac) || !!panels.front || !!panels.back;
  // Anything still to be added when the body starts: the main stitch's own count, or a panel that only begins here.
  const toDo = (k) => e.bodyLay[k].n - underarm - have[k];
  const late = (k) => panels[k] && lay.starts[k] > lay.rows, plainMiddle = (k) => `the middle ${panels[k].wide} plain${panels[k].n === panels[k].wide ? '' : `, ${change(panels[k].n - panels[k].wide, panels[k].n)} there`}`;
  /** Which stitch of k1, p1 the held stitches start with, when that round sets up fisherman's rib. */
  const ribStart = (part, name) => ((lay.strip(part, name, part === 'body' ? 1 : 0).parts[0].phase + Math.floor(underarm / 2)) % 2 ? 'p1' : 'k1');
  const half = (k) => late(k) && !lowerMain ? `Work ${have[k]} (${k}), keeping ${plainMiddle(k)}.` : `${bodyTextured ? 'Work' : 'Knit'} ${have[k]} (${k})${toDo(k) ? `, ${change(toDo(k), have[k] + toDo(k))} stitches` : ''}.`;
  // With a pattern all round the body, the round starts under the arm, at the beginning of a repeat, so it never cuts a cable or a hole in two.
  const allRound = mainOn(plan, 'body') && !t.entrelac, joins = allRound ? seams() : null, before = allRound ? Math.floor(underarm / 2) - joins.from : 0;
  add('Divide for body and sleeves',
    bodyTextured && `This round counts as round 1 of the body.${through || hasPanels ? ' Keep the patterns going.' : ''}${lowerMain && mainOn(plan, 'body') ? ` Apart from any panel, ${needsRib(lowerMain.id) ? `work it in k1, p1, starting the back with ${ribStart('body', 'back')} and the front with ${ribStart('body', 'front')}` : 'knit it plain'}: it sets up the stitches for the ${lower(lowerMain.name)}.` : ''}${late('back') || late('front') ? ` The ${listed(['back', 'front'].filter(late))} ${late('back') && late('front') ? 'panels start' : 'panel starts'} on the next round, at round 1.` : ''}`,
    before > 0 && `First cast on ${before} ${before === 1 ? 'stitch' : 'stitches'}, before the back. ${before === 1 ? 'It is' : 'They are'} ${before === underarm ? 'the' : 'part of the'} left underarm, and the round starts there from now on.`,
    `${half('back')} Put the next ${have.sleeve} stitches (right sleeve) on scrap yarn and cast on ${underarm} underarm stitches.`,
    `${half('front')} Put the next ${have.sleeve} stitches (left sleeve) on scrap yarn${underarm > before ? ` and cast on ${before ? `the other ${underarm - before}` : underarm} underarm ${underarm - before === 1 ? 'stitch' : 'stitches'}` : ''}.`,
    `Check: ${e.bodyLay.sts} stitches for the body. Remove the old markers and place one for the start of the round${before > 0 ? '' : ', before the back'}.`);

  // ---------- body ----------
  const newRule = (id, what) => goesBelow(id) && `${what} as ordinary knits and purls, not into the stitch below, because there is nothing below them yet.`;
  const total = plan.body.rounds, hemFrom = e.bodyLay.sts, hemChange = change(e.bodySts - hemFrom, `${e.bodySts} stitches`);
  const hemBraid = braid.includes('hem');
  add('Body',
    newRule(mainOn(plan, 'body')?.id, 'The first time you come to the underarm stitches, work them'),
    bodyTextured && layoutText('body'),
    t?.entrelac ? [`Work ${total} rounds in all: ${t.entrelac.before} plain, then the entrelac, which is about as tall as ${t.entrelac.rounds}, then the rest plain (about ${cm(total * rowCm)}).`, `Knit the first ${t.entrelac.before}.`, entrelacLines(t.entrelac, e.bodySts), `Knit ${total - t.entrelac.before - t.entrelac.rounds - 1 > 1 ? rounds(total - t.entrelac.before - t.entrelac.rounds - 1) : '1 round'} plain.`]
      : bodyTextured ? `Work ${total} rounds in all, counting the dividing round (about ${cm(total * e.bodyLay.h * rowCm)}).`
        : `Knit ${total} rounds (about ${cm(total * rowCm)}).`,
    hemBraid && hemChange && `Knit the last of these rounds plain, ${hemChange}.`,
    hemBraid && braidLines(false),
    `Change to the smaller needles${!hemBraid && hemChange ? ` and, on the first round, ${hemChange.replace('increasing', 'increase').replace('decreasing', 'decrease')}` : ''}${hemChange && !hemBraid ? '. Work' : ' and work'} ${plan.body.hemRounds} rounds of ${plan.rib} rib. Cast off loosely.`);

  /** Does the main pattern run on unbroken under each arm? from = where the round starts, counted from the middle of the left underarm. */
  function seams() {
    const [b, f] = ['back', 'front'].map((k) => lay.strip('body', k, 1).parts), w = allOver(mainOn(plan, 'body').id).width;
    const runsOn = (x, y) => (x.at(-1).phase + x.at(-1).n) % w === y[0].phase, left = runsOn(f, b), right = runsOn(b, f);
    if (!left || !b[0].phase || t.main.where !== 'all') return { left, right, from: 0 };
    const back = Math.floor(underarm / 2), options = [w - b[0].phase, -b[0].phase].filter((o) => o <= back && back - o <= underarm);
    return { left, right, from: options.sort((x, y) => Math.abs(x) - Math.abs(y))[0] ?? 0 };
  }
  /** The order things come in round the body or a sleeve, from the start of the round. */
  function layoutText(part) {
    const body = part === 'body', list = [];
    for (const name of body ? ['back', 'front'] : ['left']) {
      const key = body ? name : 'sleeve';
      let inside = false;
      for (const p of lay.strip(part, name, body ? 1 : 0).parts) {
        if (!p.main && p.id !== 'k') { if (!inside) list.push({ panel: key, n: panels[key].n }); inside = true; continue; }
        inside = false;
        list.push({ n: p.n, main: p.main ? allOver(t.main.stitch) : null, phase: p.phase });
      }
    }
    // The strips begin in the middle of the underarm. Turn the list round so that it begins where the round does.
    const turn = !body ? 0 : allRound ? joins.from : Math.floor(underarm / 2), first = list[0], last = list.at(-1), shift = (x, by) => ({ ...x, phase: x.main ? (((x.phase + by) % x.main.width) + x.main.width) % x.main.width : 0 });
    if (turn > 0 && first.n > turn) { list[0] = { ...shift(first, turn), n: first.n - turn }; list.push({ ...first, n: turn }); }
    if (turn < 0 && last.n > -turn) { list[list.length - 1] = { ...last, n: last.n + turn }; list.unshift({ ...shift(last, last.n + turn), n: -turn }); }
    const joined = [];
    for (const x of list) {
      const prev = joined.at(-1);
      if (prev && !prev.panel && !x.panel && prev.main === x.main && (!x.main || (prev.phase + prev.n) % x.main.width === x.phase)) prev.n += x.n; else joined.push({ ...x });
    }
    const say = (x) => (x.panel ? `the ${x.panel} panel (${x.n} stitches)` : !x.main ? `knit ${x.n}` : `${lower(x.main.name)} for ${x.n} stitches${x.main.width > 1 ? ` from pattern stitch ${x.phase + 1}` : ''}`);
    return [
      `${!body ? 'From the underarm, each' : allRound ? 'From the marker, each' : 'From the back, each'} round is: ${joined.map(say).join('; ')}.`,
      body && allRound && allOver(t.main.stitch).width > 1 && !(joins.left && joins.right) && 'The pattern may not match under the arms. That’s where it’s meant to break, so the front and back can both be centred.',
    ];
  }

  // ---------- sleeves ----------
  const sl = plan.sleeve, start = e.sleeveLay.sts, afterDec = start - 2 * sl.decTimes, picked = have.sleeve + underarm, armTextured = !!(mainOn(plan, 'sleeve') || panels.sleeve);
  const cuffBraid = braid.includes('cuffs'), cuffChange = afterDec === sl.cuffSts ? '' : `${afterDec > sl.cuffSts ? 'decrease' : 'increase'} evenly to ${sl.cuffSts} stitches`;
  add('Sleeves (make 2)',
    `Put the ${have.sleeve} held stitches back on the larger needles. Join the yarn at the middle of the underarm. Pick up and knit ${Math.floor(underarm / 2)}, ${armTextured ? 'work' : 'knit'} the ${have.sleeve} sleeve stitches${through || extra('sleeve') || lay.starts.sleeve <= lay.rows ? ' in pattern' : ''}, then pick up and knit ${Math.ceil(underarm / 2)}: ${picked} stitches. Place a marker for the start of the round.`,
    armTextured && `This counts as round 1 of the sleeve.${late('sleeve') && !lowerMain ? ` On it, keep ${plainMiddle('sleeve')}: ${start} stitches.` : start !== picked ? ` On it, ${change(start - picked, `${start} stitches`).replace('increasing', 'increase').replace('decreasing', 'decrease')}${panels.sleeve && !late('sleeve') ? ', away from the panel' : ''}.` : ''}${lowerMain && mainOn(plan, 'sleeve') ? ` ${needsRib(lowerMain.id) ? `Work it in k1, p1, starting the held stitches with ${ribStart('sleeve', 'left')}` : 'Knit it plain'}, then start round 1 of the ${lower(lowerMain.name)}.` : ''}${late('sleeve') ? ' The panel starts on the next round, at round 1.' : ''}`,
    newRule(mainOn(plan, 'sleeve')?.id, 'On the round after picking up, work the picked-up stitches'),
    armTextured && layoutText('sleeve'),
    info.sleeveStripes,
    sl.decTimes > 0 && `Decrease round: knit 1, knit 2 together, ${armTextured ? 'work in pattern' : 'knit'} to the last 3 stitches, slip slip knit, knit 1 (2 stitches fewer).${mainOn(plan, 'sleeve') ? ' The pattern stays lined up in the middle and loses a stitch at each end.' : ''}`,
    sl.decTimes > 0
      ? `${armTextured ? 'Work' : 'Knit'} ${sl.rounds} rounds, working a decrease round on every ${sl.decEvery}${ordinal(sl.decEvery)} round, ${sl.decTimes} times: ${afterDec} stitches. The sleeve measures about ${cm(sl.rounds * e.sleeveLay.h * rowCm)} from the underarm.`
      : `${armTextured ? 'Work' : 'Knit'} ${sl.rounds} rounds (about ${cm(sl.rounds * e.sleeveLay.h * rowCm)}).`,
    cuffBraid && cuffChange && `Knit the last of these rounds plain, and ${cuffChange} on it.`,
    cuffBraid && braidLines(true),
    `Change to the smaller needles${cuffChange && !cuffBraid ? ` and, on the first round, ${cuffChange}` : ''}. Work ${sl.cuffRounds} rounds of ${plan.rib} rib over ${sl.cuffSts} stitches. Cast off loosely.`);

  function braidLines(sleeve) {
    if (sleeve && hemBraid) return `Latvian braid (${BRAID_ROUNDS} rounds): work as for the body. On the second sleeve swap rounds 2 and 3, so the two braids mirror each other.`;
    return [
      `Latvian braid (${BRAID_ROUNDS} rounds), with the main yarn and the second colour:`,
      'Braid round 1: *k1 in the main yarn, k1 in the second colour; repeat from * to the end.',
      'Braid round 2: bring both yarns to the front and leave them there. Purl every stitch in its own colour, each time bringing the next yarn over the one you just used. The yarns twist round each other; just push the twist along.',
      'Braid round 3: the same, but bring the next yarn under the one you just used. The twist comes undone. Take both yarns to the back, and cut the second colour.',
      sleeve && 'On the second sleeve swap rounds 2 and 3, so the two braids mirror each other.',
      'A braid hardly stretches, so keep it loose. Use the cut end to join up the small step where the round begins.',
    ];
  }

  if (neck) {
    const along = Math.round((neck.bandSts - split.back - 2 * split.sleeve - Math.max(1, neck.centre)) / 2), point = neck.centre < 2;
    const back = neck.bandSts - 2 * along - 2 * split.sleeve - Math.max(1, neck.centre);
    const sideways = back + split.sleeve + along, usual = along >= neck.rows / 4, [r1, r2] = plan.rib === '1x1' ? ['p1, k1', 'p1'] : ['p2, k2', 'p2'];
    // The rib is counted outwards from the point, so work out what that makes the first stitches of the round.
    const lead = plan.rib === '1x1' ? ['k1, ', ''][sideways % 2] : ['k2, ', 'p1, k2, ', '', 'k1, '][sideways % 4];
    add('Neckband',
      usual ? `With ${fine} needles and the right side facing, start at the right-hand end of the back neck. Pick up and knit ${back} across the back neck, ${split.sleeve} across the left sleeve, ${along} down the left front edge, ${point ? '1 at the point (mark this stitch)' : `${neck.centre} across the centre front`}, ${along} up the right front edge and ${split.sleeve} across the right sleeve: ${neck.bandSts} stitches. Join in the round.`
        : `With ${fine} needles and the right side facing, start at the right-hand end of the back neck. Pick up and knit ${neck.bandSts} stitches evenly all round the neck${point ? ', with one of them exactly at the point (mark this stitch)' : ''}. Join in the round.`,
      point && (usual ? `Set up the rib so that both sides of the point match. Start the round ${lead}*${r1}; repeat from * to ${plan.rib === '1x1' ? '1 stitch' : '2 stitches'} before the marked stitch, ${r2}, knit the marked stitch, then *${r1}; repeat from * to the end of the round, stopping wherever you run out. It joins up with the start.`
        : `Set up the rib outwards from the marked stitch, which is always a knit stitch. On each side of it work ${r1} and so on, so the two sides match.`),
      `Work ${neck.bandRounds} rounds of ${plan.rib} rib${point ? ', counting the one you just set up as the first. On all the others, decrease at the point: work to 1 stitch before the marked stitch, slip 2 together as if to knit, knit 1, pass the 2 slipped stitches over' : ''}. Cast off loosely in rib${point ? ', with one more decrease at the point' : ''}.`,
      'If the band stands up, pick up fewer stitches along the front edges. If it pulls in, pick up more.');
  }
  if (colours.length) add('Colours', colours);
  add('Finish', 'Close any small holes at the underarms, weave in the ends, then wash and dry flat to size.');
  return sections;
}

const chartOf = (id) => (id.endsWith('+') ? allOver(id.slice(0, -1)) : stitchOf(id));
const stitchTitle = (id) => { const s = chartOf(id); return `${nameOf(id)}${id.endsWith('+') && s.id.endsWith('+') ? ', all over' : ''}: ${s.width} ${s.width === 1 ? 'stitch' : 'stitches'}, ${rounds(s.chart.length)}`; };
/** Every stitch pattern this jumper needs a chart for. A + on the end means with the purl stitches between repeats. */
export function stitchesUsed(plan) {
  const t = plan.texture, out = [];
  if (t?.main && !stitchOf(t.main.stitch).special) out.push(allOver(t.main.stitch).id);
  for (const k of ['front', 'back', 'sleeve']) for (const p of t?.[k] || []) out.push(p.id);
  return [...new Set(out)];
}
export { chartOf, stitchTitle };

function panelText(word, list, panel) {
  const room = panel.n === panel.wide ? '' : `, in the space of ${panel.wide} plain ones`;
  return `${word} panel: ${list.map((p) => `${nameOf(p.id)}${p.times > 1 ? ` x ${p.times}` : ''}`).join('; ')}. That is ${panel.n} stitches${room}, with 2 purl stitches at each edge${list.length > 1 ? ' and between' : ''}.${list.some((p) => stitchOf(p.id).extra) ? ` After the last repeat, work the first ${stitchOf(list.find((p) => stitchOf(p.id).extra).id).extra} again so both edges match.` : ''}`;
}

/** The rounds in words, with rounds that are the same as the one before joined together. */
function chartLines(chart) {
  const out = [];
  chart.forEach((line, i) => { const say = sayRound(line), last = out.at(-1); if (last?.say === say) last.to = i + 1; else out.push({ from: i + 1, to: i + 1, say }); });
  return out.map((o) => `${o.from === o.to ? `Round ${o.from}` : `Rounds ${o.from} to ${o.to}`}: ${o.say}.`);
}

const known = new Set(['k', 'p']);
function glossary(ids, more) {
  const names = new Set(ids.flatMap((id) => chartOf(id).chart.flatMap((c) => parseRound(c).flatMap((u) => u.moves))));
  more.forEach((n) => names.add(n));
  return [...names].filter((n) => !known.has(n)).map((n) => `${moveOf(n).abbr}: ${moveOf(n).how}.`);
}

/** How to read a round-by-round pattern while knitting back and forth. */
function flatRule(ids) {
  const moves = new Set(ids.flatMap((id) => chartOf(id).chart.filter((c, i) => i % 2).flatMap((c) => parseRound(c).flatMap((u) => u.moves))));
  return `Until you join, every second row (rows 2, 4, 6 and so on) is a wrong-side row. Whichever round of the pattern you are on, read it from the end of the line back to the beginning, and swap knit and purl.${moves.has('sl') || moves.has('sf') ? ' Hold the yarn on the other side when you slip a stitch.' : ''}${moves.has('kt') ? ' Where it says k1tbl, purl through the back of the loop.' : ''}`;
}

function ordinal(n) {
  if (n % 100 >= 11 && n % 100 <= 13) return 'th';
  return { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
}

export const patternToText = (sections, title = 'Jumper') =>
  [title.toUpperCase(), ...sections.map((s) => `\n${s.title.toUpperCase()}\n${s.lines.join('\n')}`)].join('\n');
