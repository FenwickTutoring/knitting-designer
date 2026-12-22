// Draws the knitting chart, cut into pages: read every round from right to left, starting at the bottom.
import { moveOf } from '../src/knit.js';
import { say } from '../src/picture-writer.js';

const BOX = 10, ACROSS = 50, UP = 34, title = { back: 'Back', front: 'Front', sleeve: 'Sleeve' };
const SIGN = { p: '–', mb: '●', mbs: '•', m1: '+', m1l: 'L', m1r: 'R', m1p: '+', k2tog: '/', p2tog: '/', ssk: '\\' }, GREY = ['p', 'm1p', 'p2tog'];
/** 'k' or 'p' if the background is all one stitch, or null if it has a pattern. */
const oneStitch = (ground = 'p') => (['k', 'p'].includes(String(ground)) ? String(ground) : null);

/** One move in a box w wide with its left edge at x. Stitches run right to left, and the round is worked upwards. */
function sign(name, x, y, w) {
  const c = moveOf(name)?.cable, box = (fill) => `<rect x="${x}" y="${y}" width="${w}" height="${BOX}" fill="${fill}"/>`;
  if (name === 'new') return box('#fff') + `<text x="${x + w / 2}" y="${y + 7.4}">N</text>`;
  if (!c) return box(GREY.includes(name) ? '#ddd' : '#fff') + (SIGN[name] ? `<text x="${x + w / 2}" y="${y + 7.4}">${SIGN[name]}</text>` : '');
  const { front, back, left, purl } = c, unit = w / (front + back);
  // from, to = how many stitches lie to the right of a strand before and after the crossing
  const ribbon = (from, to, n, fill) => `<path d="M${x + w - from * unit} ${y + BOX}h${-n * unit}L${x + w - (to + n) * unit} ${y}h${n * unit}z" fill="${fill}" stroke="#000" stroke-width=".7"/>`;
  return box('#fff') + `<rect x="${x}" y="${y}" width="${w}" height="${BOX}" fill="none" stroke="#000" stroke-width=".7"/>` + ribbon(left ? front : 0, left ? 0 : front, back, purl ? '#ccc' : '#fff') + ribbon(left ? 0 : back, left ? back : 0, front, '#fff');
}

/** Where to cut a piece into pages: evenly, but not through a swollen area. */
function cutsOf(p, r0, r1) {
  const wide = Math.ceil(p.across / ACROSS), cuts = [0], through = (c) => p.lines.slice(r0, r1 + 1).some((l) => l.units.some((u) => u.puff && u.at < c && u.at + u.n > c));
  for (let i = 1; i < wide; i++) {
    const even = Math.round((i * p.across) / wide), near = Array.from({ length: 61 }, (_, k) => even + (k % 2 ? 1 : -1) * Math.ceil(k / 2)).find((c) => c > cuts.at(-1) + 8 && c - cuts.at(-1) <= 70 && c < p.across - 8 && p.across - c <= 70 * (wide - i) && !through(c));
    cuts.push(near ?? Math.max(even, cuts.at(-1) + 1));
  }
  return [...cuts, p.across];
}

/** drawn, if given, collects every move the chart shows (or says is plain) as { key, r, at, name }, so it can be compared with the words. */
export function drawChart(jumper, drawn = []) {
  const out = [], used = new Set(), blank = [];
  for (const p of Object.values(jumper.pieces)) {
    if (!p.drawing) continue;
    const ground = oneStitch(p.drawing.ground);
    // A piece is cut into pages. A cable that crosses the edge of a page is drawn whole, on the page where it starts.
    for (let r0 = 1; r0 <= p.rounds; r0 += UP) for (let k = 0, r1 = Math.min(p.rounds, r0 + UP - 1), cuts = cutsOf(p, r0, r1); k + 1 < cuts.length; k++) {
      const [c0, c1] = [cuts[k], cuts[k + 1]], pad = 3, W = (c1 - c0 + 2 * pad) * BOX, H = (r1 - r0 + 1) * BOX, X = (c) => (c1 + pad - c) * BOX, rows = [], cables = [], here = [];
      let busy = false;
      for (let r = r0; r <= r1; r++) {
        const y = (r1 - r) * BOX, { units, from, to } = p.lines[r];
        for (const [a, b] of [[c0, Math.min(from, c1)], [Math.max(to, c0), c1]]) if (b > a) rows.push(`<rect x="${X(b)}" y="${y}" width="${(b - a) * BOX}" height="${BOX}" fill="#888"/>`); // no stitches here yet
        for (const u of units) {
          if (u.at < c0 && u.at + u.n > c0) rows.push(`<rect x="${X(u.at + u.n)}" y="${y}" width="${(u.at + u.n - c0) * BOX}" height="${BOX}" fill="#888"/>`); // used up by a crossing drawn on the page before
          if (u.at < c0 || u.at >= c1) continue; // a cable belongs to the page its first stitch is on
          const fresh = r === p.Y + 1 && (u.at < from + p.pads[0] || u.at >= to - p.pads[1]); // cast on, or picked up, at the underarm
          if (u.n > 1 || u.names[0] !== (u.at === from || u.at === to - 1 ? 'k' : ground)) busy = true;
          for (const name of u.names) here.push({ key: p.key, r, at: u.at, name });
          if (u.puff) { // more stitches than boxes, so it is written out
            const l = X(u.at + u.n), a = Math.max(l, 0), b = Math.min(l + u.n * BOX, W), words = say(u.names);
            cables.push(`<rect x="${l}" y="${y}" width="${u.n * BOX}" height="${BOX}" fill="#fff" stroke="#000" stroke-width=".7"/><text x="${(a + b) / 2}" y="${y + 7.4}" style="font-size:7px"${words.length * 4 > b - a - 4 ? ` textLength="${b - a - 4}" lengthAdjust="spacingAndGlyphs"` : ''}>${words}</text>`);
          } else { const name = fresh ? 'new' : u.names[0]; (u.n > 1 ? cables : rows).push(sign(name, X(u.at + u.n), y, u.n * BOX)); used.add(name); }
        }
        const text = (x, words, how) => `<text x="${x}" y="${y + 7.6}" style="font-size:7.5px;text-anchor:${how}">${words}</text>`;
        rows.push(text(X(c0) + 31, `${r}`, 'start')); // on the right, where she starts reading
        if (k + 2 === cuts.length && (r % 10 === 0 || p.have[r] !== p.have[r - 1])) rows.push(text(X(c1) - 31, `(${p.have[r]})`, 'end'));
      }
      drawn.push(...here.map((d) => (busy ? d : { ...d, name: d.at === p.lines[d.r].from || d.at === p.lines[d.r].to - 1 ? 'k' : ground })));
      if (!busy) { const each = new Set(Array.from({ length: r1 - r0 + 1 }, (_, i) => here.filter((d) => d.r === r0 + i).length)); if (here.length) blank.push(`${title[p.key]}, rounds ${r0} to ${r1}, part ${k + 1}: all ${ground === 'p' ? 'purl' : 'knit'}${ground === 'p' && here.some((d) => d.name === 'k') ? ', with a knit stitch at the edge' : ''}${each.size === 1 ? ` (${[...each][0]} stitches)` : ''}`); continue; }
      const lines = [];
      for (let c = c0; c <= c1; c++) lines.push(`<path d="M${X(c)} 0v${H}" stroke-width="${c % 10 ? 0.25 : 1.1}"/>`);
      for (let r = r0; r <= r1 + 1; r++) { const y = (r1 - r + 1) * BOX; lines.push(`<path d="M${X(c1)} ${y}H${X(c0)}" stroke-width="${(r - 1) % 10 ? 0.25 : 1.1}"/>`); }
      out.push(`<figure class="page"><figcaption>${title[p.key]}: rounds ${r0} to ${r1}, part ${k + 1} of ${cuts.length - 1} (part 1 is the right-hand side, where each round starts)</figcaption><svg viewBox="-34 -2 ${W + 68} ${H + 4}">${rows.join('')}<g stroke="#000" fill="none">${lines.join('')}</g>${cables.join('')}</svg></figure>`);
    }
  }
  if (!out.length) return '<p>This jumper has no cables, so it needs no chart.</p>';
  const key = [...used].map((n) => { const w = Math.max(1, moveOf(n)?.makes || 1) * BOX; return `<li><svg viewBox="0 0 ${w} ${BOX}" style="width:${w * 2}px">${sign(n, 0, 0, w)}<rect width="${w}" height="${BOX}" fill="none" stroke="#000" stroke-width=".6"/></svg> ${n === 'new' ? 'a new underarm stitch: cast it on (body) or pick it up (sleeve)' : moveOf(n).abbr}</li>`; }).join('');
  return `<p>Read every round from right to left, starting with round 1 at the bottom. That is how the knitting looks while it is on your needles, so the picture is upside down here. A crossing can stick out past the edge of a page: it belongs to the page where it starts. Boxes with words in them are the swollen areas, which hold more stitches than there are boxes. Skip dark grey boxes: either the knitting is narrower there, or a crossing drawn on the part before has already used those stitches. The numbers in brackets are how many stitches the whole piece has.</p>${blank.length ? `<p>These parts are not drawn, because they are plain. ${blank.join('. ')}.</p>` : ''}<ul class="key">${key}</ul>${out.join('')}`;
}
