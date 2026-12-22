// A big fish swimming up through seaweed.
// The fish is worked out from a curved spine and a body depth, so its shape is set by a few numbers.
// All sizes are in cm: x from the middle, y down from the neckband.

const H = 54;   // height of the drawing; the hem
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- curves ----------

// A smooth curve through points, as a function of 0..1.
function curve(p) {
  return (t) => {
    const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = Math.min(1, t * n - i);
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]];
    return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u
      + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3));
  };
}
const trace = (points, n = 40) => { const c = curve(points); return Array.from({ length: n + 1 }, (_, i) => c(i / n)); };

// Keeps a line running downwards and never flatter than a cable can go.
function runDown(points, steep = 1.25) {
  const out = [points[0]];
  for (const [x, y] of points.slice(1)) {
    const [px, py] = out.at(-1);
    out.push([x, Math.max(y, py + 0.25, py + Math.abs(x - px) / steep)]);
  }
  return out;
}

// Where a downward line is at height y.
function xAt(path, y) {
  const i = path.findIndex((p) => p[1] > y);
  if (i < 0) return path.at(-1)[0];
  if (i === 0) return path[0][0];
  const [a, b] = [path[i - 1], path[i]];
  return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
}

// ---------- the fish's shape ----------

const spine = curve([[9, 9], [6, 17], [-0.5, 26], [-6, 34], [-9.5, 41]]);          // nose to tail
const depths = curve([[0, 0.3], [0, 5], [0, 7.3], [0, 7.2], [0, 5.2], [0, 2.8], [0, 1.5]]);
const depth = (t) => depths(t)[1];

// A point on the fish: t along it (0 nose, 1 tail), s across it (-1 back, 0 spine, 1 belly).
function at(t, s) {
  const [x, y] = spine(t), a = spine(Math.max(0, t - 0.02)), b = spine(Math.min(1, t + 0.02));
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), h = depth(t) * s;
  return [x + (dy / l) * h, y - (dx / l) * h];
}
// The other way round: how far along the fish is this point, and how many cm outside its outline (minus is inside)?
function onFish(x, y) {
  let best = { t: 0, s: 0, d: 1e9 };
  for (let t = 0.02; t < 1; t += 0.01) {
    const [cx, cy] = spine(t), [ax, ay] = at(t, 1), h = depth(t);
    const d = Math.hypot(x - cx, y - cy);
    if (d < best.d) best = { t, s: ((x - cx) * (ax - cx) + (y - cy) * (ay - cy)) / h / h, d };
  }
  return { ...best, out: (Math.abs(best.s) - 1) * depth(best.t) };
}

// ---------- a sheet to draw on, with seaweed tools ----------

function sheet() {
  const strands = [], fills = [], knobs = [];
  const add = (id, path, more = {}) => { strands.push({ id, path, w: 2, front: 5, ...more }); return path; };
  const fill = (shape, stitch, more) => fills.push({ shape, stitch, ...more });

  const leaf = (id, foot, tip, fat) => {                    // tip at the top, foot on the stem
    const mx = lerp(tip[0], foot[0], 0.5), my = lerp(tip[1], foot[1], 0.5);
    for (const [end, d] of [['<', -1], ['>', 1]]) {
      add(id + end, [[tip[0] + d * 0.45, tip[1] + (d > 0 ? 1.2 : 0)], [mx + d * (fat + 0.35), my], [foot[0] + d * 0.45, foot[1]]], { front: 1 });
    }
    fill({ between: [id + '<', id + '>'] }, 'k');
  };
  const bud = (id, [x, y], lean) => leaf(id, [x, y - 0.4], [x + lean, y - 6], 1.2);
  // Leaves along a stem: [height of the foot, side, reach, length, fatness]
  const leaves = (id, stem, gap, list) => list.forEach(([y, side, reach, long, fat = 1.3], i) =>
    leaf(id + i, [xAt(stem, y) + side * gap, y], [xAt(stem, y) + side * reach, y - long], fat));
  // Two strands twined round each other along a line.
  const twine = (points, wide = 1.2, wave = 8) => [1, -1].map((d) =>
    trace(points).map(([x, y]) => [x + d * wide * Math.sin((2 * Math.PI * (y - points[0][1])) / wave), y]));

  return { strands, fills, knobs, add, fill, leaf, bud, leaves, twine };
}

// ---------- front: the fish ----------

function front({ ring }) {
  const { strands, fills, knobs, add, fill, leaf, bud, leaves, twine } = sheet();

  // Body and tail. Both lines start at the nose.
  const side = (s) => Array.from({ length: 17 }, (_, i) => at(i / 16, s));
  const nose = [[11.8, 7.9], [11, 8.7], [9.6, 9.7], [7.4, 11.3]], chin = [[10, 7.9], [10.8, 8.7], [12, 10], [12.8, 12.2]];
  const back = runDown([...nose, ...side(-1).filter(([, y]) => y > nose.at(-1)[1] + 0.8)]), belly = runDown([...chin, ...side(1).filter(([, y]) => y > chin.at(-1)[1] + 1)]);
  const tipL = [-19, 49.5], tipR = [-5, 50.5], notch = [-11, 44.5];
  const [bx, by] = back.at(-1), [vx, vy] = belly.at(-1);
  const topSide = [...back, [bx - 4.5, by + 3.6], tipL];
  add('back', topSide, { w: 3 });
  add('belly', [...belly, [vx + 2, vy + 4], tipR], { w: 3 });
  add('tailL', [[notch[0] - 0.45, notch[1]], [-14.4, 47], [tipL[0] + 1.35, tipL[1]]]);
  add('tailR', [[notch[0] + 0.45, notch[1]], [-8, 47], [tipR[0] - 1.35, tipR[1]]]);
  fill({ between: ['back', 'belly'] }, 'k');
  fill({ between: ['back', 'tailL'] }, 'rib');
  fill({ between: ['tailR', 'belly'] }, 'rib');
  fill({ between: ['tailL', 'tailR'] }, 'p');

  // Head
  const gillLine = curve([[0.31, -0.82], [0.4, -0.3], [0.43, 0.2], [0.4, 0.82]]);
  const gill = add('gill', runDown([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => at(...gillLine(u)))));
  const [ex, ey] = at(0.25, -0.02);
  strands.push(...ring('eye', [ex, ey, 1.7, 2.2], { w: 2, front: 5 }));
  fill({ between: ['eye<', 'eye>'] }, 'p');
  knobs.push({ at: [ex, ey], size: 'big' });

  // Scales: a net of fine cables behind the gill
  const scaly = (x, y) => {
    return y > gill[0][1] && x < xAt(gill, y) - 0.95 && x < xAt(belly, y) - 1.4 && x > xAt(back, y) + 1.5;
  };
  const LEAN = 0.72, GAP = 2.9;        // cm sideways per cm down; cm between lines
  for (const d of [-1, 1]) for (let k = -16; k <= 16; k++) {
    const line = [];
    for (let y = 12; y < 44; y += 0.25) {
      const x = k * GAP + d * LEAN * (y - 27);
      if (scaly(x, y)) line.push([x, y]);
    }
    if (line.length > 13) add(`scale${d}_${k}`, line, { w: 1, front: 3 });
  }

  // Fins
  const dorsal = add('dorsal', runDown([at(0.2, -1.2), at(0.34, -1.6), at(0.45, -2), at(0.52, -1.9), at(0.6, -1.5), at(0.66, -1.2)]));
  fill({ between: ['dorsal', 'back'] }, 'rib');
  const finA = at(0.47, 1.17), finB = at(0.57, 1.17), finTip = [finB[0] + 0.45, finB[1] + 8];
  add('fin>', [finA, [finA[0] + 0.5, lerp(finA[1], finTip[1], 0.5)], [finTip[0] + 0.45, finTip[1]]]);
  add('fin<', [finB, [finTip[0] - 0.45, finTip[1]]]);
  fill({ between: ['fin<', 'fin>'] }, 'rib');

  // Bubbles
  for (const [x, y, size] of [[10.9, 6.8, 'small'], [9, 4.8, 'big'], [7, 2.8, 'small'], [4.6, 1.6, 'big']]) knobs.push({ at: [x, y], size });

  // Seaweed
  // One stem swims behind the fish: it stops at the fish's back and comes out again below the belly.
  const frond = trace([[-13, 11], [-14.2, 17], [-12.6, 23], [-13.2, 29], [-11, 36], [-5, 39], [2.4, 44], [2, H]]), seen = ([x, y]) => onFish(x, y).out > 1.15;
  const above = frond.slice(0, frond.findIndex((p) => !seen(p))), below = frond.slice(frond.findLastIndex((p) => !seen(p)) + 1);
  add('ropeF', above, { w: 4, rope: 6 }); bud('budF', frond[0], 2);
  add('ropeG', below, { w: 4, rope: 6 }); leaf('leafG', [0.4, 53.5], [-1.4, 46], 1.2);
  const left = add('ropeL', trace([[-18, 20], [-20.5, 29], [-19, 37], [-21, 46], [-20, H]]), { w: 4, rope: 6 });
  bud('budL', left[0], 1);
  leaves('leafL', left, 1.6, [[34, 1, 4.6, 7.5]]);
  const right = add('stemR', trace([[16.2, 19], [18.6, 27], [17.5, 36], [19, 45], [18, H]]), { w: 3, front: 1 });
  bud('budR', right[0], -1);
  leaves('leafR', right, 1.6, [[31, 1, 4.2, 8], [38, -1, 4, 8], [44, 1, 4.2, 8], [51, -1, 4, 7.5]]);
  leaf('sprout2', [5.6, H], [6.3, 46], 1.2);
  // This pair comes out from behind the fish, so the part the fish hides is left out.
  twine([[-4.5, 2], [-5, 8], [-3.2, 14], [2, 18], [9, 25], [11.5, 34], [10, 43], [10, H]]).forEach((path, i) => {
    const seen = path.map(([x, y]) => onFish(x, y).out > 1.1 && !(y > dorsal[0][1] - 0.3 && y < 26 && x > xAt(dorsal, y) - 0.9));
    add('twine' + i, path.slice(seen.lastIndexOf(false) + 1), { front: 2 });
  });

  return { size: [51, H], ground: 'p', strands, fills, knobs };
}

// ---------- back: seaweed only ----------

function back() {
  const { strands, fills, knobs, add, leaf, bud, leaves, twine } = sheet();
  const middle = add('mid', trace([[1, 11], [-1.5, 20], [1.5, 30], [-1.5, 41], [0, H]]), { w: 4, rope: 6 });
  bud('budM', middle[0], 1.5);
  leaves('leafM', middle, 1.7, [[19, 1, 5.5, 8, 1.5], [25, -1, 5.5, 8.5, 1.5], [33, 1, 5.5, 8.5, 1.5], [40, -1, 5.5, 8.5, 1.5], [48, 1, 5, 8.5, 1.5]]);
  twine([[-8, 7], [-10, 16], [-9.5, 25], [-11.5, 35], [-9.5, 45], [-10.5, H]]).forEach((p, i) => add('twineL' + i, p));
  twine([[9, 15], [11, 24], [9.5, 34], [11, 44], [10, H]]).forEach((p, i) => add('twineR' + i, p));
  const left = add('stemL', trace([[-17, 21], [-19, 30], [-17.5, 38], [-19, 46], [-18, H]]), { w: 3 });
  bud('budL', left[0], 1);
  leaves('leafL', left, 1.6, [[33, -1, 4.2, 8], [43, -1, 4.2, 8], [49, 1, 4, 7.5]]);
  const right = add('ropeR', trace([[16.5, 19], [19.5, 28], [18, 37], [20, 46], [19, H]]), { w: 4, rope: 6 });
  bud('budR', right[0], -1);
  leaves('leafR', right, 1.7, [[44, -1, 4.4, 8]]);
  leaf('sprout1', [-5, H], [-5.5, 46], 1.2);
  for (const [x, y, size] of [[7, 9, 'small'], [8, 6.5, 'big'], [6.2, 4, 'small'], [5.4, 1.8, 'small']]) knobs.push({ at: [x, y], size });
  return { size: [51, H], ground: 'p', strands, fills, knobs };
}

// ---------- sleeves: one long twining frond with a few leaves ----------

function sleeve() {
  const { strands, fills, knobs, add, leaves, twine } = sheet();
  const line = [[0, 3], [1, 14], [-1, 28], [1, 43], [0, 59.8]];
  twine(line, 1.2, 8).forEach((p, i) => add('twine' + i, p));
  leaves('leaf', trace(line), 2.4, [[22, 1, 5, 8], [33, -1, 5, 8], [44, 1, 5, 8], [55, -1, 5, 8]]);
  return { size: [36, 60], ground: 'p', strands, fills, knobs };
}

export default (parts) => ({
  name: 'Fish in the seaweed', size: 'woman-M', yarn: 'dk', colour: '#e6dcc4',
  picture: { ground: 'p', front: front(parts), back: back(), sleeve: sleeve() },
});
