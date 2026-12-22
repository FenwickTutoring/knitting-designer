// The language stitch patterns are written in, and a checker that "knits" them.
//
// A chart is a list of rounds. Each round is a line of moves in the order they are worked: 'p2 3/3LC p2'.
// A jumper knitted from the neck down is worn the other way up from how it's knitted, so the first move of a round
// is at the LEFT when you look at the finished jumper, and round 1 is at the top.
//   k6 p2        a number after k or p is how many
//   k2tog*3      any other move, repeated
//   (yo k2tog)   moves that only make sense together: either all of them are worked, or none

// uses = stitches taken from the left needle, makes = stitches put on the right needle.
const move = (uses, makes, abbr, how) => ({ uses, makes, abbr, how });
export const moves = {
  k: move(1, 1, 'k', 'knit'),
  p: move(1, 1, 'p', 'purl'),
  kt: move(1, 1, 'k1tbl', 'knit through the back of the loop, which twists the stitch'),
  pt: move(1, 1, 'p1tbl', 'purl through the back of the loop, which twists the stitch'),
  kb: move(1, 1, 'k1b', 'knit into the stitch below the next one, then drop the stitch above off the left needle'),
  pb: move(1, 1, 'p1b', 'purl into the stitch below the next one, then drop the stitch above off the left needle'),
  sl: move(1, 1, 'sl1', 'slip 1 as if to purl, with the yarn at the back'),
  sf: move(1, 1, 'sl1 wyif', 'slip 1 as if to purl, with the yarn in front, so a bar shows across it'),
  m1: move(0, 1, 'M1', 'make 1: pick up the strand between the stitches and knit into the back of it'),
  m1l: move(0, 1, 'M1L', 'make 1 leaning left: lift the strand between the stitches from front to back and knit into the back of it'),
  m1r: move(0, 1, 'M1R', 'make 1 leaning right: lift the strand between the stitches from back to front and knit into the front of it'),
  m1p: move(0, 1, 'M1P', 'make 1 purlwise: lift the strand between the stitches from front to back and purl into the back of it'),
  yo: move(0, 1, 'yo', 'yarn over: take the yarn over the needle to make a new stitch and a hole'),
  k2tog: move(2, 1, 'k2tog', 'knit 2 together'),
  ssk: move(2, 1, 'ssk', 'slip 2 one at a time as if to knit, then knit them together through the back'),
  p2tog: move(2, 1, 'p2tog', 'purl 2 together'),
  k3tog: move(3, 1, 'k3tog', 'knit 3 together'),
  sssk: move(3, 1, 'sssk', 'slip 3 one at a time as if to knit, then knit them together through the back'),
  p3tog: move(3, 1, 'p3tog', 'purl 3 together'),
  cdd: move(3, 1, 'CDD', 'slip 2 together as if to knit, knit 1, pass the 2 slipped stitches over'),
  m3: move(1, 3, '(k1, p1, k1) in 1', 'knit, purl and knit again into the same stitch, making 3'),
  m3p: move(1, 3, '(p1, k1, p1) in 1', 'purl, knit and purl again into the same stitch, making 3'),
  mb: move(1, 1, 'MB', 'make a bobble: knit into the front, back, front, back and front of the stitch (5 stitches). Turn, purl 5. Turn, knit 5. Turn, purl 5. Turn, slip 2 together as if to knit, knit 3 together, pass the 2 slipped stitches over'),
  mbs: move(1, 1, 'small bobble', 'knit into the front, back and front of the stitch (3 stitches). Turn, purl 3. Turn, slip 2 together as if to knit, knit 1, pass the 2 slipped stitches over'),
  mpop: move(1, 1, 'popcorn', 'knit, purl, knit, purl and knit into the same stitch (5 stitches), slip them back to the left needle and knit all 5 together through their back loops'),
  kw: move(1, 1, 'k1 wrapping twice', 'knit 1, wrapping the yarn twice round the needle. On the next round drop the extra wrap, which makes a tall open stitch'),
  rt: move(2, 2, 'RT', 'knit 2 together but leave them on the left needle, knit the first of them again, then slip both off'),
  lt: move(2, 2, 'LT', 'knit the second stitch through the back of the loop, leave it on, knit the first stitch, then slip both off'),
  rtp: move(2, 2, 'RT purl', 'knit the second stitch, leave it on, purl the first stitch, then slip both off'),
  ltp: move(2, 2, 'LT purl', 'from behind, purl the second stitch, leave it on, knit the first stitch, then slip both off'),
  rt3: move(3, 3, 'RT3', 'knit the third stitch, then the first, then the second, and slip all 3 off together'),
  lt3: move(3, 3, 'LT3', 'from behind, knit the second and then the third stitch, then knit the first, and slip all 3 off together'),
  mc3: move(3, 3, 'mock cable', 'slip 1, knit 1, yarn over, knit 1, then pass the slipped stitch over those 3'),
  wr3: move(3, 3, 'wrap 3', 'slip 3 with the yarn at the back, bring the yarn to the front, slip the 3 back, take the yarn to the back, then knit the 3'),
  sm6: move(6, 6, 'smock 6', 'put the right needle between the 6th and 7th stitches from the front, pull a loop through and put it on the left needle, knit it together with the first stitch, then k1, p2, k2'),
  k4b: move(1, 1, 'K4B', 'drop the next stitch off the left needle and let it run down 4 rounds. Put the right needle into the stitch below the 4 loose strands and knit it, so the strands are caught behind'),
};

// Cables in the usual shorthand. 3/3LC: 3 stitches cross in front, leaning left as you knit. P: the stitches behind are purled.
const cableName = /^(\d+)\/(\d+)(?:\/(\d+))?([LR])(P?)C$/;
function cable(name) {
  const m = cableName.exec(name);
  if (!m) return null;
  const front = Number(m[1]), mid = m[3] ? Number(m[2]) : 0, back = Number(m[3] || m[2]), left = m[4] === 'L', purl = !!m[5];
  const n = front + mid + back, abbr = `${name.slice(0, -m[4].length - m[5].length - 1)} ${m[4]}${m[5]}C`, b = purl ? 'purl' : 'knit';
  const how = mid
    ? `slip ${left ? front : mid + back} to a cable needle and hold in ${left ? 'front' : 'back'}, slip the next ${mid} to a second cable needle and hold at the back`
    : left ? `slip ${front} to a cable needle and hold in front, ${b} ${back}, then knit ${front} from the cable needle`
      : `slip ${back} to a cable needle and hold at the back, knit ${front}, then ${b} ${back} from the cable needle`;
  const three = left
    ? `slip ${front} to a cable needle and hold in front, slip ${mid} to a second cable needle and hold at the back, knit ${back}, ${b} ${mid} from the back needle, then knit ${front} from the front needle`
    : `slip ${back + mid} to a cable needle and hold at the back, knit ${front}, slip the last ${mid} from the cable needle back to the left needle and ${b} ${mid === 1 ? 'it' : 'them'}, then knit ${back} from the cable needle`;
  return { uses: n, makes: n, abbr, how: mid ? three : how, cable: { front, mid, back, left, purl } };
}
/** The name of a crossing: `front` stitches pass over `back`, moving left ('L') or right ('R') as you knit. */
export const crossingName = (front, back, way, purl) => `${front}/${back}${way}${purl ? 'P' : ''}C`;
export const moveOf = (name) => moves[name] || cable(name);

const cache = new Map();
/** One round of a chart -> [{ moves: [names], uses, makes }]. Moves in brackets stay together. */
export function parseRound(line) {
  if (cache.has(line)) return cache.get(line);
  const units = [];
  let group = null;
  for (const word of line.replace(/([()])/g, ' $1 ').trim().split(/\s+/)) {
    if (word === '(') { if (group) throw new Error(`Brackets inside brackets: ${line}`); group = []; continue; }
    if (word === ')') { units.push(group); group = null; continue; }
    const plain = /^([kp])(\d+)$/.exec(word), many = /^(.+)\*(\d+)$/.exec(word);
    const name = plain ? plain[1] : many ? many[1] : word, times = Number(plain?.[2] || many?.[2] || 1);
    if (!moveOf(name)) throw new Error(`Unknown move "${word}" in: ${line}`);
    for (let i = 0; i < times; i++) (group ? group.push(name) : units.push([name]));
  }
  if (group) throw new Error(`Bracket not closed: ${line}`);
  const out = units.map((names) => ({ moves: names, uses: sum(names, 'uses'), makes: sum(names, 'makes') }));
  cache.set(line, out);
  return out;
}
const sum = (names, k) => names.reduce((n, name) => n + moveOf(name)[k], 0);

/**
 * Knit a chart on paper. Returns every round as units: { moves, from, to, xs } where from/to are the unit's edges in
 * stitch widths across the repeat, and each move knows where its stitches came from and where they end up.
 * Throws, in plain words, if the stitches don't work out.
 */
export function knitChart(chart, width) {
  let edges = Array.from({ length: width + 1 }, (_, i) => i); // the edges of the stitches now on the needle
  const rounds = chart.map((line, r) => {
    const units = parseRound(line), next = [0];
    let at = 0;
    const out = units.map((u) => {
      if (at + u.uses > edges.length - 1) throw new Error(`Round ${r + 1} needs more stitches than there are (${edges.length - 1}): ${line}`);
      if (!u.uses) throw new Error(`Round ${r + 1} has a yarn over on its own. Put it in brackets with its decrease: ${line}`);
      const from = edges[at], to = edges[at + u.uses], step = (to - from) / u.makes;
      let used = at, made = 0;
      const placed = u.moves.map((name) => {
        const m = moveOf(name), was = edges.slice(used, used + m.uses + 1), now = Array.from({ length: m.makes + 1 }, (_, i) => from + (made + i) * step);
        used += m.uses; made += m.makes;
        return { name, was, now };
      });
      for (let i = 1; i <= u.makes; i++) next.push(from + i * step);
      at += u.uses;
      return { moves: placed, from, to, uses: u.uses, makes: u.makes };
    });
    if (at !== edges.length - 1) throw new Error(`Round ${r + 1} uses ${at} stitches but there are ${edges.length - 1}: ${line}`);
    edges = next;
    return out;
  });
  if (edges.length - 1 !== width) throw new Error(`The repeat starts with ${width} stitches but ends with ${edges.length - 1}.`);
  return rounds;
}

/** One round in words: 'p2, 3/3 LC, p2'. */
export function sayRound(line) {
  const say = (names) => {
    const out = [];
    for (const n of names) { const last = out.at(-1); if (last?.n === n) last.times++; else out.push({ n, times: 1 }); }
    return out.map(({ n, times }) => (n === 'k' || n === 'p' ? `${n}${times}` : times === 1 ? moveOf(n).abbr : `${moveOf(n).abbr} ${times} times`));
  };
  // Runs of the same bracketed group are said once, with how many times.
  const parts = [], single = [];
  const flush = () => { if (single.length) parts.push(...say(single.splice(0))); };
  let prev = null;
  for (const u of parseRound(line)) {
    if (u.moves.length === 1) { single.push(u.moves[0]); prev = null; continue; }
    flush();
    const words = say(u.moves).join(', ');
    if (prev?.words === words) prev.times++; else { prev = { words, times: 1 }; parts.push(prev); }
  }
  flush();
  return parts.map((p) => (typeof p === 'string' ? p : p.times > 1 ? `(${p.words}) ${p.times} times` : p.words)).join(', ');
}
