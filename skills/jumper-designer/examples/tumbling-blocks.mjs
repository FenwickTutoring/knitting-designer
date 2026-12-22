// Tumbling blocks: solid cubes that aren't there. Smooth, moss and bumpy stitches are the light, middle and dark sides of
// every block, and cables are the near edges. The blocks swell towards the middle, as if something were pushing them out.
// Sizes in cm: x from the middle, y down from the neck.

const HALF = 5.4, SLANT = 4.7, TALL = 6.2; // half a block's width, the height of its slanting edges, the height of its upright edges
const MIDDLE = ['kkpp', 'kkpp', 'kkpp', 'pppp'];  // ribs broken by a plain round every fourth, so they shade like an engraver's lines but don't pull the fabric in
const ROW = SLANT + TALL;

/** Move a point outwards from the middle of a bulge, most of all half way out. */
const bulge = (cx, cy, rx, ry, much) => ([x, y]) => {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry), k = d >= 1 ? 1 : 1 + much * (1 - d * d) ** 2;
  return [cx + (x - cx) * k, cy + (y - cy) * k];
};

/** A page of blocks. room(y) = how far out a line can be at height y. */
function blocks([width, height], warp, first, room) {
  const cols = Math.ceil(width / 2 / HALF) + 1, rows = Math.ceil(height / ROW) + 2, strands = [], fills = [];
  const at = (c, y, aside = 0) => { const [x, z] = warp([c * HALF, y]); return [x + aside, z]; };
  /** Keep the parts of a line that are on the knitting. */
  const add = (id, path) => {
    let run = [], n = 0;
    const put = () => { if (run.length > 8) strands.push({ id: `${id}.${n++}`, w: 2, sharp: true, path: run.filter((_, i) => i % 4 === 0 || i === run.length - 1) }); run = []; };
    for (let i = 0; i + 1 < path.length; i++) for (let t = 0; t < 1; t += 0.05) { const [x, y] = [0, 1].map((k) => path[i][k] + (path[i + 1][k] - path[i][k]) * t); if (y > 0.2 && y < height && Math.abs(x) < room(y)) run.push([x, y]); else put(); }
    put();
  };
  // The near edges of each block make a Y: two cables slant in from the sides, meet, twist together and run down to the block below.
  for (let r = -3; r <= rows; r++) for (let c = -cols; c <= cols; c++) if ((c + r) % 2 === 0) for (const d of [-1, 1]) {
    const y = first + r * ROW, foot = y + 2 * SLANT, near = 0.45;
    add(`${r},${c}${d < 0 ? '<' : '>'}`, [at(c + d, y + SLANT + 0.5, -d * 0.7), at(c, foot, d * near), at(c, foot + 1, -d * near), at(c, foot + 2.6, -d * near), at(c, foot + 3.6, d * near), at(c, foot + TALL - 0.6, d * near)]);
  }
  for (let r = -3; r <= rows; r++) for (let c = -cols; c <= cols; c++) if ((c + r) % 2 === 0) {
    const y = first + r * ROW, A = at(c, y), L = at(c - 1, y + SLANT), R = at(c + 1, y + SLANT), M = at(c, y + 2 * SLANT), L2 = at(c - 1, y + ROW), R2 = at(c + 1, y + ROW), B = at(c, y + 2 * SLANT + TALL);
    fills.push({ shape: { points: [A, R, M, L] }, stitch: 'k' }, { shape: { points: [L, M, B, L2] }, stitch: 'p' }, { shape: { points: [M, R, R2, B] }, stitch: MIDDLE });
  }
  return { strands, fills };
}

export default () => {
  const body = { size: [51, 54], ground: 'p', ...blocks([51, 54], bulge(0, 29, 24, 24, 0.4), -3, (y) => Math.min(24, 6.4 + 0.83 * y)) };
  const sleeve = { size: [35, 59], ground: 'p', ...blocks([35, 59], ([x, y]) => [x * 0.92, y], -3, (y) => Math.min(4.2 + 0.55 * y, 15.8 - Math.max(0, y - 21) * 0.16)) };
  return { name: 'Tumbling blocks', size: 'woman-M', yarn: 'dk', colour: '#ece3d0', picture: { ground: 'p', front: body, back: body, sleeve } };
};
