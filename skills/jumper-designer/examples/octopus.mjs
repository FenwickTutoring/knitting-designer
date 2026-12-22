// A giant octopus. Each arm is a tube round a centre line [x, y, thickness] that tapers to its tip.
// The helpers below turn a tube into cable strands (which may only run downwards), and hide it where another arm lies on top.

const STEEP = 1.25, GAP = 0.72;               // cm sideways per cm down; room kept beside an arm that lies on top
const BOTTOM = 53.6, lerp = (a, b, t) => a + (b - a) * t;

/** A smooth line through the points, as many small steps, with the two edges of the tube. */
function tube(id, pts, from) {
  const mid = [], P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let n = 0; n < 40; n++) {
    const t = n / 40, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    mid.push([0, 1, 2].map((k) => k === 2 ? lerp(b[2], c[2], t) : 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  mid.push(pts.at(-1));
  const edge = (s) => mid.map(([x, y, w], i) => {
    const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x + (s * (b[1] - a[1]) * w) / 2 / l, y - (s * (b[0] - a[0]) * w) / 2 / l];
  });
  const edges = [edge(1), edge(-1)];
  // ease each edge onto the point where it leaves the body
  if (from) edges.forEach((e, s) => { const dx = from[s][0] - e[0][0], dy = from[s][1] - e[0][1]; for (let k = 0; k < 40; k++) { const t = (1 - k / 40) ** 2; e[k] = [e[k][0] + dx * t, e[k][1] + dy * t]; } });
  // one edge stops a little before the other, so the tip looks pointed and not cut off
  const [a, b] = edges.map((e) => e.at(-1)[1]), up = mid.at(-1)[1] < mid.at(-5)[1], short = (up ? a > b : a < b) ? 0 : 1;
  return { id, mid, edges: edges.map(peak).map((e, s) => ({ ...e, last: s === short ? e.pts.filter((p) => Math.hypot(p[0] - e.pts.at(-1)[0], p[1] - e.pts.at(-1)[1]) > 0.9).length : Infinity })) };
}

/** Round turns are too flat to knit: make each one a soft point whose sides are just steep enough. Returns points and turning places. */
function peak(e) {
  const flat = e.map((p, i) => { const a = e[Math.max(0, i - 1)], b = e[Math.min(e.length - 1, i + 1)]; return Math.abs(b[0] - a[0]) > STEEP * Math.abs(b[1] - a[1]); });
  const turns = [], pts = e.map((p) => [...p]);
  for (let i = 1; i < e.length - 1; i++) if (flat[i]) {
    let j = i; while (j < e.length - 1 && flat[j]) j++;
    const a = e[i - 1], b = e[j], down = e[i - 1][1] > e[Math.max(0, i - 4)][1], after = e[Math.min(e.length - 1, j + 3)][1] > b[1];
    if (down !== after) {
      const s = down ? 1 : -1, y = s * (Math.abs(b[0] - a[0]) / STEEP + s * (a[1] + b[1])) / 2, x = a[0] + Math.sign(b[0] - a[0]) * STEEP * Math.abs(y - a[1]);
      const m = Math.round((i - 1 + j) / 2);
      for (let k = i; k < j; k++) pts[k] = k <= m ? [lerp(a[0], x, (k - i + 1) / (m - i + 1)), lerp(a[1], y, (k - i + 1) / (m - i + 1))] : [lerp(x, b[0], (k - m) / (j - m)), lerp(y, b[1], (k - m) / (j - m))];
      turns.push(m);
    }
    i = j;
  }
  return { pts, turns };
}

/** Where the centre lines of two tubes cross, as [step in a, step in b]. */
function meets(a, b) {
  const out = [], side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let i = 0; i < a.mid.length - 1; i++) for (let j = a === b ? i + 20 : 0; j < b.mid.length - 1; j++) {
    const [p, q, r, s] = [a.mid[i], a.mid[i + 1], b.mid[j], b.mid[j + 1]];
    if (side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0) out.push([i, j]);
  }
  return out;
}

/** Over, under, over, under along every arm, then the strands that can be seen. */
function weave(arms) {
  const X = [];
  arms.forEach((a, i) => arms.slice(i + 1).forEach((b) => meets(a, b).forEach(([s, t]) => X.push({ a, b, s, t, top: null }))));
  const along = (a) => X.filter((x) => x.a === a || x.b === a).sort((p, q) => (p.a === a ? p.s : p.t) - (q.a === a ? q.s : q.t));
  for (const first of X) if (!first.top) {
    first.top = first.a;
    for (const todo = [first]; todo.length;) {
      const x = todo.pop();
      for (const arm of [x.a, x.b]) { const l = along(arm), i = l.indexOf(x); for (const y of [l[i - 1], l[i + 1]]) if (y) {
        const top = (x.top === arm) ? (y.a === arm ? y.b : y.a) : arm;
        if (!y.top) { y.top = top; todo.push(y); } else if (y.top !== top) console.log('not alternating', arm.id, y.a.id, y.b.id, arm.mid[y.a === arm ? y.s : y.t].map(Math.round).join());
      } }
    }
  }
  const strands = [], fills = [], knobs = [];
  for (const a of arms) {
    const cover = X.filter((x) => x.top !== a && (x.a === a || x.b === a)).map((x) => ({ me: x.a === a ? x.s : x.t, it: x.top, at: x.top === x.a ? x.s : x.t }));
    const hidden = (p, k) => p[1] > BOTTOM || cover.some((c) => Math.abs(k - c.me) < 60 && c.it.mid.slice(Math.max(0, c.at - 45), c.at + 45).some(([x, y, w]) => Math.hypot(p[0] - x, p[1] - y) < w / 2 + GAP));
    a.edges.forEach(({ pts, turns, last }, side) => {
      let run = [], n = 0;
      const put = () => {
        if (run.length > 4 && Math.abs(run[0][1] - run.at(-1)[1]) > (n ? 1.6 : 2.8)) {   // no stubs, least of all where arms leave the body
          if (run[0][1] > run.at(-1)[1]) run.reverse();
          const path = [run[0]];
          for (const p of run) if (p[1] - path.at(-1)[1] > 1.1 && run.at(-1)[1] - p[1] > 0.6) path.push(p);
          path.push(run.at(-1));
          strands.push({ id: `${a.id}${side ? 'l' : 'r'}${n++}`, path, w: 2 });
        }
        run = [];
      };
      pts.forEach((p, k) => {
        const turn = turns.find((t) => Math.abs(t - k) < 40 && Math.abs(pts[t][1] - p[1]) < 0.36 && Math.abs(pts[t][0] - p[0]) < 0.5);
        if (k > last || turn !== undefined || hidden(p, k)) put(); else run.push(p);
      });
      put();
    });
    // suckers: bobbles down the middle, closer together as the arm gets thinner
    for (let k = 14, gone = 0; k < a.mid.length && a.mid[k][2] > 2; k++) {
      gone += Math.hypot(a.mid[k][0] - a.mid[k - 1][0], a.mid[k][1] - a.mid[k - 1][1]);
      if (gone > 1.7) { gone = 0; if (!hidden(a.mid[k], k)) knobs.push({ at: a.mid[k].slice(0, 2), size: 'small' }); }
    }
    for (let k = 0; k < a.mid.length - 1; k += 10) {
      const e = Math.min(a.mid.length, k + 12);
      fills.push({ shape: { points: [...a.edges[0].pts.slice(k, e), ...a.edges[1].pts.slice(k, e).reverse()] }, stitch: 'k' });
    }
  }
  return { strands, fills, knobs };
}

export default ({ both, ring, rope }) => {
  const flip = (pts) => pts.map(([x, ...rest]) => [0.01 - x, ...rest]);
  const A = [[8.8, 20.6, 3.2], [13, 25.2, 3], [17, 29.8, 2.6], [20.3, 26, 1.9], [20.8, 22, 1.4], [19.4, 18.6, 0.95]];
  const B = [[6.5, 22, 3], [9.7, 27.2, 2.9], [12.2, 32.5, 2.8], [12.5, 38.5, 2.5], [13.6, 44.8, 2.1], [17.2, 50.6, 1.7], [20.6, 47.6, 1.25], [20.2, 44.4, 0.95]];
  const C = [[3.7, 23.2, 2.8], [6, 28, 2.7], [6.4, 32.6, 2.6], [2.4, 37.4, 2.4], [-2.6, 43.2, 2.1], [-6.4, 50.4, 1.7], [-9.6, 46.6, 1.25], [-9, 43, 0.95]];
  const E = [[1.2, 23.6, 2.5], [0.7, 26.2, 2.5], [-2, 29.2, 2.4], [-7, 33.6, 2.3], [-12.7, 38, 2.1], [-17.3, 41.9, 1.7], [-20.8, 38.2, 1.25], [-20.3, 34.4, 0.95]];
  // where the arms part company: head, A|B, B|C, C|E, E|E'
  const web = [[10, 19.7], [7.9, 21.3], [5, 23], [2.4, 23.8], [0, 24]];
  const arms = [A, B, C, E].flatMap((p, i) => {
    const from = [[web[i][0] - (i ? 0.5 : 0), web[i][1]], [web[i + 1][0] + 0.5, web[i + 1][1]]];
    return [tube('abce'[i], p, from), tube(`${'abce'[i]}'`, flip(p), flip(from).reverse())];
  });
  const { strands, fills, knobs } = weave(arms);
  // the back: four tentacles climb from the hem in a four-strand plait and curl over at the top
  const F = [[3, 57, 3.3], [5.5, 51, 3.2], [10.6, 42.5, 3], [0, 32, 2.7], [-10.4, 22.5, 2.3], [-11, 18, 2], [-14, 14.2, 1.6], [-17, 18, 1.2], [-16.4, 21.6, 0.95]];
  const G = [[11.5, 58, 3.3], [10.4, 52, 3.2], [0, 42, 3], [-10.6, 32.5, 2.7], [0, 22, 2.3], [5, 16.5, 2], [5, 11.5, 1.7], [7.8, 7.8, 1.4], [10.6, 11.6, 1.15], [10, 14.8, 0.95]];
  const back = weave([F, G].flatMap((p, i) => [tube('fg'[i], p), tube(`${'fg'[i]}'`, flip(p))]));
  // a sleepy eye: a ring, a smooth lid over the top of it, and a solid round pupil hanging from the lid
  const head = [[3.6, 1.1], [7.4, 3.8], [9.4, 6.6], [9.6, 9.2], [8.7, 11.8], [8.7, 14.6], [8.7, 17.2], [10, 19.7]];
  // the outline of the head runs on into the outside of the first arm
  for (const [id, side] of [['ar0', 1], ["a'l0", -1]]) { const q = strands.find((o) => o.id === id); if (!q) continue; q.w = 3; q.path.unshift(...head.slice(0, -1).map(([x, y]) => [x * side, y])); }
  const ship = [...rope('ropeA', 17, 24, 53.7, { w: 6, every: 8 }), ...rope('ropeB', 20.8, 21.4, 53.7, { w: 6, every: -8 })];
  // each sleeve: one more arm, winding down from shoulder to cuff
  const S = [[-0.6, 3.4, 3.1], [2.2, 9, 3.1], [0.8, 15.5, 3], [-3.4, 22, 2.8], [-0.8, 29, 2.5], [3.2, 35.5, 2.2], [0.8, 42, 1.8], [-2.2, 48, 1.4], [-0.6, 53.4, 1], [0.8, 56.4, 0.95]];
  const sleeve = weave([tube('s', S)]);
  return {
    name: 'Octopus', size: 'woman-M', yarn: 'dk', colour: '#eee5d3',
    picture: { ground: 'p', back: { size: [51, 54], ground: 'p', ...back, strands: [...back.strands, ...both(ship)] }, sleeve: { size: [35, 59], ground: 'p', ...sleeve }, front: { size: [51, 54], ground: 'p',
      strands: [...strands, ...both(ring('eye', [4.1, 15.2, 2.9, 3.3]))],
      fills: [
        { shape: { points: [...head, ...web.slice(1).map(([x, y]) => [x, y + 0.6]), ...flip([...head, ...web.slice(1).map(([x, y]) => [x, y + 0.6])].reverse())] }, stitch: 'k' },
        { shape: { points: [[-5, 0.8], [5, 0.8], [9.3, 5.4], [9.3, 9], [8, 11.7], [-8, 11.7], [-9.3, 9], [-9.3, 5.4]] }, stitch: 'k', puff: 0.13 },
        ...fills,
        ...both([{ shape: { between: ['eye<', 'eye>'] }, stitch: 'p' }, { shape: { points: [[1, 11.8], [7.2, 11.8], [7.2, 13.9], [1, 13.9]] }, stitch: 'k' }, { shape: { ellipse: [4.1, 15, 1.35, 1.9] }, stitch: 'k' }]),
      ],
      knobs } },
  };
};
