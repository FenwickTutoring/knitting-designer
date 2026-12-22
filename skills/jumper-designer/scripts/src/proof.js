// The paper knitter. It is given only the finished words, the way a knitter would be, and knits them stitch by stitch.
// It shares nothing with the code that wrote them (it even has its own table of moves), so a slip in one shows up in the other.
// Returns { ok, errors, facts, fabric }: fabric is every move it made, to compare with the 3D model.

const USES = { k: [1, 1], p: [1, 1], k2tog: [2, 1], p2tog: [2, 1], ssk: [2, 1], M1: [0, 1], M1L: [0, 1], M1R: [0, 1], M1P: [0, 1], MB: [1, 1], 'small bobble': [1, 1] };
function sizeOf(word) {
  if (USES[word]) return USES[word];
  const cross = /^(\d+)\/(\d+) [LR]P?C$/.exec(word);
  return cross ? [Number(cross[1]) + Number(cross[2]), Number(cross[1]) + Number(cross[2])] : null;
}
/** 'k2, (p1, k1) x3, 2/1 LPC' -> ['k','k','p','k',...] */
export function readMoves(text) {
  const out = [];
  const words = (part) => part.split(',').map((w) => w.trim()).filter(Boolean).flatMap((w) => {
    const [, word, times] = /^(.*?)(?: x(\d+))?$/.exec(w), run = /^([kp])(\d+)$/.exec(word);
    const one = run ? Array(Number(run[2])).fill(run[1]) : [word];
    if (!run && !sizeOf(word)) throw new Error(`“${word}” isn’t a move I know`);
    return Array(Number(times || 1)).fill(one).flat();
  });
  let rest = text;
  for (let m; (m = /\(([^()]*)\) x(\d+)/.exec(rest));) { out.push(...words(rest.slice(0, m.index))); for (let i = 0; i < Number(m[2]); i++) out.push(...words(m[1])); rest = rest.slice(m.index + m[0].length); }
  return [...out, ...words(rest)];
}
/** 'every 2nd round from 1 to 5, then round 9' -> Set(1, 3, 5, 9) */
function readRounds(text) {
  const out = new Set();
  for (const part of text.split(', then ')) {
    const run = /every (?:(\d+)\w+ )?round from (\d+) to (\d+)/.exec(part), one = /round (\d+)/.exec(part);
    if (run) for (let r = Number(run[2]); r <= Number(run[3]); r += Number(run[1] || 1)) out.add(r); else if (one) out.add(Number(one[1])); else throw new Error(`I can’t tell which rounds “${part}” means`);
  }
  return out;
}

export function proofKnit(whole) {
  const text = whole.slice(Math.max(0, whole.lastIndexOf('\nBEFORE YOU START\n'))); // the title can be anything, even “MB”
  const errors = [], facts = {}, fabric = { back: [], front: [], sleeve: [] }, square = [];
  const wrong = (say) => { if (errors.length < 30) errors.push(say); };
  const find = (re, what) => { const m = re.exec(text); if (!m) { wrong(`The pattern never says ${what}.`); return null; } return m.slice(1).map((v) => (/^\d+$/.test(v) ? Number(v) : v)); };
  /** Work a list of moves over `have` stitches. Returns how many there are afterwards. */
  const work = (moves, have, where) => {
    let used = 0, made = 0;
    for (const m of moves) { const [u, k] = sizeOf(m); used += u; made += k; }
    if (used !== have) wrong(`${where}: the instructions use ${used} stitches, but there are ${have} on the needle.`);
    return made;
  };
  const repeatOf = (rib) => (rib === '1x1' ? 2 : 4);
  try {
    const [castOn] = find(/cast on (\d+) stitches using a stretchy/, 'how many to cast on') || [0], [neckRounds, rib] = find(/NECKBAND[\s\S]*?Work (\d+) rounds of (1x1|2x2) rib/, 'how deep the neckband is') || [0, '1x1'];
    if (castOn % repeatOf(rib)) wrong(`Neckband: ${castOn} stitches don’t divide into ${rib} rib.`);
    const [b0, r0, f0, l0] = find(/knit (\d+) \(back\), place marker, knit (\d+) \(right sleeve\), place marker, knit (\d+) \(front\), place marker, knit (\d+) \(left sleeve\)/, 'where the markers go') || [0, 0, 0, 0];
    if (b0 + r0 + f0 + l0 !== castOn) wrong(`Markers: ${b0} + ${r0} + ${f0} + ${l0} is not ${castOn}.`);
    if (r0 !== l0) wrong('The two sleeves start with different numbers of stitches.');
    const have = { back: b0, sleeve: r0, front: f0 }, [Y] = find(/There are (\d+) rounds in the yoke/, 'how many rounds the yoke has') || [0];

    // Lines such as 'Rounds 3 to 5: k2, p4. (6)' under the headings of each piece.
    const lines = { back: new Map(), front: new Map(), sleeve: new Map() };
    let piece = null;
    for (const line of text.split('\n')) {
      const head = /^(BACK|FRONT|SLEEVE), (?:YOKE |BODY )?ROUNDS/.exec(line); if (head) { piece = head[1].toLowerCase(); continue; }
      if (/^[A-Z][A-Z ,()0-9]+$/.test(line)) { piece = null; continue; }
      const m = piece && /^Rounds? (\d+)(?: to (\d+))?: (.*)\. \((\d+)\)$/.exec(line);
      if (m) for (let r = Number(m[1]); r <= Number(m[2] || m[1]); r++) { if (lines[piece].has(r)) wrong(`${piece}: round ${r} is written twice.`); lines[piece].set(r, { moves: readMoves(m[3]), says: Number(m[4]) }); }
    }
    const rules = {};
    for (const m of text.matchAll(/^(Back|Front|Sleeve): (knit|purl) every round(, apart from a knit stitch at each end)?\. Increase on (.*): k1, (M1L|M1P), \2 to 1 stitch before the marker, (M1R|M1P), k1\.$/gm)) rules[m[1].toLowerCase()] = { stitch: m[2][0], ends: m[3] ? 'k' : m[2][0], on: readRounds(m[4]), make: [m[5], m[6]] };
    const fill = (n, s) => Array(Math.max(0, n)).fill(s);
    const follow = (key, r) => {
      const line = lines[key].get(r), rule = rules[key], where = `${key}, round ${r}`;
      if (line) { const now = work(line.moves, have[key], where); if (now !== line.says) wrong(`${where}: it says ${line.says} stitches, but I have ${now}.`); fabric[key][r] = line.moves; have[key] = now; return; }
      if (!rule) { wrong(`${where}: there is no instruction.`); return; }
      const moves = rule.on.has(r) ? ['k', rule.make[0], ...fill(have[key] - 2, rule.stitch), rule.make[1], 'k'] : [rule.ends, ...fill(have[key] - 2, rule.stitch), rule.ends];
      have[key] = work(moves, have[key], where); fabric[key][r] = moves;
    };
    for (let r = 1; r <= Y; r++) for (const key of ['back', 'sleeve', 'front']) follow(key, r);
    const after = find(/After round \d+: back (\d+), front (\d+), each sleeve (\d+)\. That is (\d+) stitches/, 'the stitch counts at the end of the yoke');
    if (after) { if (after[0] !== have.back || after[1] !== have.front || after[2] !== have.sleeve) wrong(`End of the yoke: it says ${after.slice(0, 3)}, but I have ${[have.back, have.front, have.sleeve]}.`); if (after[3] !== have.back + have.front + 2 * have.sleeve) wrong('End of the yoke: the total is wrong.'); }

    // Dividing.
    const D = Y + 1, held = have.sleeve;
    const div = find(/Cast on (\d+) stitches\. Back: (.*?)\. Put the next (\d+) stitches \(right sleeve\) on scrap yarn\. Cast on (\d+) stitches\.\nFront: (.*?)\. Put the next (\d+) stitches \(left sleeve\) on scrap yarn\. Cast on (\d+) stitches\.\nCheck: (\d+) stitches\.[^\n]*The first (\d+) stitches are the back and the other (\d+) are the front/, 'how to divide');
    let bodyEnd = Y;
    if (div) {
      const [c1, backWords, h1, c2, frontWords, h2, c3, total, nb, nf] = div;
      if (h1 !== held || h2 !== held) wrong(`Dividing: it puts ${h1} and ${h2} sleeve stitches on hold, but there are ${held}.`);
      const bm = readMoves(backWords), fm = readMoves(frontWords), b = work(bm, have.back, 'Dividing, back'), f = work(fm, have.front, 'Dividing, front'), sum = b + f + c1 + c2 + c3;
      if (sum !== total || nb + nf !== total) wrong(`Dividing: it says ${total} stitches, but I have ${sum}.`);
      if (nb < b + c1 || nb > b + c1 + c2) wrong('Dividing: the marker between back and front is in the wrong place.');
      fabric.back[D] = { before: c1, moves: bm, after: nb - b - c1 }; fabric.front[D] = { before: nf - f - c3, moves: fm, after: c3 };
      have.back = nb; have.front = nf;
      const [from, to] = find(/BODY\nWork rounds (\d+) to (\d+)/, 'which rounds the body has') || [0, 0];
      if (from !== D + 1) wrong(`The body starts at round ${from}, not ${D + 1}.`);
      const all = Object.fromEntries([...text.matchAll(/^(Back|Front): (knit|purl) all (\d+) stitches on every round\.$/gm)].map((m) => [m[1].toLowerCase(), { stitch: m[2][0], n: Number(m[3]) }]));
      for (let r = from; r <= to; r++) for (const key of ['back', 'front']) {
        if (!lines[key].has(r) && all[key]) { if (all[key].n !== have[key]) wrong(`${key}, round ${r}: it says ${all[key].n} stitches, but I have ${have[key]}.`); fabric[key][r] = fill(have[key], all[key].stitch); } else follow(key, r);
      }
      bodyEnd = to;
    }
    const hem = find(/HEM\n[^\n]*Next round: (.*)\. \((\d+)\)\nWork (\d+) rounds of (1x1|2x2) rib/, 'how to knit the hem');
    if (hem) { const n = work(readMoves(hem[0]), have.back + have.front, 'Hem'); if (n !== hem[1]) wrong(`Hem: it says ${hem[1]} stitches, but I have ${n}.`); if (n % repeatOf(hem[3])) wrong(`Hem: ${n} stitches don’t divide into ${hem[3]} rib.`); facts.hem = n; facts.bodyRounds = bodyEnd - Y + 1 + hem[2]; }

    // Sleeves.
    const arm = find(/Put the (\d+) held stitches on [\s\S]*?pick up and knit (\d+), then work the held stitches: (.*?)\. Pick up and knit (\d+)\. Place a marker\. \((\d+)\)/, 'how to start a sleeve');
    if (arm) {
      const [h, a, words, b, says] = arm, moves = readMoves(words);
      if (h !== held) wrong(`Sleeves: it says ${h} held stitches, but there are ${held}.`);
      let n = work(moves, held, 'Sleeve, first round') + a + b;
      if (n !== says) wrong(`Sleeve, first round: it says ${says} stitches, but I have ${n}.`);
      fabric.sleeve[D] = { before: a, moves, after: b }; have.sleeve = n;
      const byRule = /^Work rounds (\d+) to (\d+): (?:k1, (?=purl)|(?=knit every))(knit|purl) (?:to the last stitch, k1|every round)\. (?:But decrease on (.*): k1, (k2tog|p2tog), \3 to the last 3 stitches, (ssk|p2tog), k1\. )?\((\d+)\)$/m.exec(text), byLine = /^Work rounds (\d+) to (\d+) from the lines below/m.exec(text);
      const from = Number(byRule?.[1] || byLine?.[1]), to = Number(byRule?.[2] || byLine?.[2]), on = byRule?.[4] ? readRounds(byRule[4]) : new Set(), s = byRule?.[3]?.[0];
      if (from !== D + 1) wrong(`The sleeve carries on from round ${from}, not ${D + 1}.`);
      for (let r = from; r <= to; r++) if (byRule) { const mv = on.has(r) ? ['k', byRule[5], ...fill(have.sleeve - 6, s), byRule[6], 'k'] : ['k', ...fill(have.sleeve - 2, s), 'k']; have.sleeve = work(mv, have.sleeve, `Sleeve, round ${r}`); fabric.sleeve[r] = mv; } else follow('sleeve', r);
      if (byRule && Number(byRule[7]) !== have.sleeve) wrong(`Sleeve: it says ${byRule[7]} stitches at the end, but I have ${have.sleeve}.`);
      const cuff = find(/CUFFS\n[^\n]*Next round: (.*)\. \((\d+)\)\nWork (\d+) rounds of (1x1|2x2) rib/, 'how to knit the cuffs');
      if (cuff) { n = work(readMoves(cuff[0]), have.sleeve, 'Cuff'); if (n !== cuff[1]) wrong(`Cuff: it says ${cuff[1]} stitches, but I have ${n}.`); if (n % repeatOf(cuff[3])) wrong(`Cuff: ${n} stitches don’t divide into ${cuff[3]} rib.`); facts.cuff = n; facts.sleeveRounds = to - Y + 1 + cuff[2]; }
    }
    // The practice square.
    const start = Number(/cast on (\d+) stitches\. Always work with the right side facing/.exec(text)?.[1]);
    if (start) for (const m of text.matchAll(/^Rows? (\d+)(?: to (\d+))?: (.*)\.$/gm)) {
      const moves = readMoves(m[3]); if (Number(m[1]) !== square.length + 1) wrong(`Practice square: row ${square.length + 1} is missing.`);
      if (work(moves, start, `Practice square, row ${m[1]}`) !== start) wrong(`Practice square, row ${m[1]}: it changes the number of stitches.`);
      for (let r = Number(m[1]); r <= Number(m[2] || m[1]); r++) square.push(moves);
    }
    Object.assign(facts, { castOn, neckRounds, yokeRounds: Y, underarm: have.back + have.front, rounds: Object.values(fabric).reduce((n, f) => n + f.filter(Boolean).length, 0), moves: Object.values(fabric).reduce((n, f) => n + f.flatMap((x) => x?.moves || x || []).length, 0) });
  } catch (err) { wrong(err.message); }
  checkNames(text, wrong);
  checkCables(fabric, wrong);
  for (const bad of text.match(/NaN|undefined|Infinity|null/g) || []) wrong(`The pattern says “${bad}”.`);
  return { ok: errors.length === 0, errors, facts, fabric, square };
}

/**
 * A stitch count can't show a cable that leans the wrong way, so read the explanation of every short name too:
 * all the ones used are explained, none are left over, and each cable says to hold the right stitches on the right side.
 */
function checkNames(text, wrong) {
  const list = /WHAT THE SHORT NAMES MEAN\n([\s\S]*?)\n\n/.exec(text)?.[1].split('\n') || [], meaning = new Map(list.map((l) => { const i = l.indexOf(': '); return [l.slice(0, i), l.slice(i + 2)]; }));
  const rest = text.replace(/WHAT THE SHORT NAMES MEAN[\s\S]*?\n\n/, ''), used = new Set(rest.match(/\d+\/\d+ [LR]P?C|\bM1[LRP]?\b|\bMB\b|small bobble|\b[kp]2tog\b|\bssk\b/g));
  for (const u of used) if (!meaning.has(u)) wrong(`“${u}” is never explained.`);
  for (const [name, how] of meaning) {
    if (!used.has(name) && name !== 'k' && name !== 'p') wrong(`“${name}” is explained but never used.`);
    const m = /^(\d+)\/(\d+) ([LR])(P?)C$/.exec(name); if (!m) continue;
    const [, front, back, way, purl] = m, under = purl ? 'purl' : 'knit';
    const should = way === 'L' ? `slip ${front} to a cable needle and hold in front, ${under} ${back}, then knit ${front} from the cable needle.` : `slip ${back} to a cable needle and hold at the back, knit ${front}, then ${under} ${back} from the cable needle.`;
    if (how !== should) wrong(`“${name}” is explained wrongly: “${how}”`);
  }
}

/** Every cable is a size that hands can work, and none is on an even round, so there is always a plain round between two cable rounds. */
function checkCables(fabric, wrong) {
  for (const [key, rounds] of Object.entries(fabric)) rounds.forEach((row, r) => {
    for (const m of row.moves || row) {
      const c = /^(\d+)\/(\d+) [LR]P?C$/.exec(m); if (!c) continue;
      const front = Number(c[1]), back = Number(c[2]);
      if (r % 2 === 0) wrong(`${key}, round ${r}: there is a cable on an even round.`);
      if (front + back > 8 || (front > 4 && back > 2) || back > 4) wrong(`${key}, round ${r}: ${m} is too big to knit.`);
    }
  });
}

/** Is what the paper knitter made the same, move for move, as the jumper shown in 3D and the practice square cut from it? */
export function sameAsModel({ fabric, square }, pieces, swatch, abbreviate) {
  const out = [];
  if (swatch) for (let r = 0; r < swatch.rounds + swatch.plainRows; r++) if (square[r]?.join() !== (swatch.rows[r]?.map(abbreviate) || Array(swatch.sts).fill('k')).join()) out.push(`Practice square, row ${r + 1}: it isn't the same as the jumper.`);
  for (const [key, p] of Object.entries(pieces)) for (let r = 1; r <= p.rounds; r++) {
    const mine = fabric[key][r], model = p.lines[r].units.flatMap((u) => u.names).map(abbreviate);
    const theirs = mine?.moves ? [...model.slice(mine.before, model.length - mine.after)] : model, own = mine?.moves || mine || [];
    if (own.length !== theirs.length || own.some((m, i) => m !== theirs[i])) out.push(`${key}, round ${r}: the words and the 3D model are different.`);
  }
  return out;
}
