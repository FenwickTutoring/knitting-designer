// A picture of one piece laid flat, as raised stitches lit from the top left. Needs no browser, so whoever is designing can
// look at the result straight away. It is made from the same stitches as the pattern.
import { trace, reliefOf } from './fabric.js';
import { movesOn, swells } from './picture.js';

const LIFT = 0.55; // how strongly heights are drawn

/** { width, height, rgb } of the back, front or sleeve. px = pixels a stitch. */
export function drawFlat(jumper, key, { px = 7, colour = '#b9b2a6', guides = false, background = '#ffffff' } = {}) {
  const p = jumper.pieces[key], half = Math.ceil(Math.max(...p.wide) / 2) + 1, width = 2 * half, rounds = p.rounds;
  const h = (px * jumper.gauge.sts) / jumper.gauge.rows, W = width * px, H = Math.ceil(rounds * h);
  const all = trace(rounds, (r) => movesOn(p, r + 1).map((m) => ({ ...m, was: m.was.map((x) => x + half), now: m.now.map((x) => x + half) }))), layer = (s) => (s.sz > 0.3 && s.look !== 'purl' ? 2 : s.sz < -0.12 ? 0 : 1);
  const relief = reliefOf(all.map((s) => ({ ...s, sz: 0 })), width, rounds); // the ground; strands are drawn on top of it
  const z = new Float32Array(W * H).fill(-9); // height in stitch widths; -9 = no fabric
  const at = (x, r) => { const c = Math.max(0, Math.min(relief.cols - 1.001, x * 2 - 0.5)), q = Math.max(0, Math.min(rounds - 1.001, r - 0.5)), i = Math.floor(c), j = Math.floor(q), a = c - i, b = q - j, g = (y, k) => relief.z[y * relief.cols + k]; return (1 - b) * ((1 - a) * g(j, i) + a * g(j, i + 1)) + b * ((1 - a) * g(j + 1, i) + a * g(j + 1, i + 1)); };
  // Behind everything: the fabric between the strands.
  for (const s of all) for (let y = Math.floor(s.r * h); y < Math.min(H, (s.r + 1) * h); y++) for (let x = Math.floor((s.x - s.w / 2) * px); x < (s.x + s.w / 2) * px; x++) z[y * W + x] = Math.min(0, at((x + 0.5) / px, (y + 0.5) / h)) - 0.3;
  for (const n of [0, 1, 2]) for (const s of all) if (layer(s) === n) { // lowest first, so strands in front cover those behind
    for (let y = Math.floor(s.r * h); y < Math.min(H, (s.r + 1) * h); y++) {
      const t = (y - s.r * h) / h, mid = (n === 2 ? s.fx + (s.sx - s.fx) * t : s.x) * px, wide = Math.max(0.7, s.w) * px;
      for (let x = Math.max(0, Math.floor(mid - wide / 2 - 0.5)); x <= Math.min(W - 1, mid + wide / 2); x++) {
        const u = (x + 0.5 - mid) / wide; // -0.5 to 0.5 across the stitch
        if (Math.abs(u) > 0.56) continue;
        const leg = s.look === 'purl' ? 0.09 * Math.cos((t - 0.6) * 5) * (1 - 1.5 * u * u) : (n === 2 ? 0.12 : 0.07) * Math.cos((Math.abs(u) - 0.27 - 0.06 * (t - 0.5)) * 11) - 0.03 * Math.cos(t * 6.28);
        z[y * W + x] = (n === 2 ? 0.45 + 0.6 * s.sz : at((x + 0.5) / px, (y + 0.5) / h) + (n ? 0 : -0.3)) + leg;
      }
    }
  }
  const humps = []; for (const s of swells(p, jumper.gauge)) (humps[s.round] ??= []).push(s); // puffed areas
  const cm = 10 / jumper.gauge.sts, swell = (r, x) => (humps[r] || []).reduce((up, s) => Math.max(up, (s.lift / cm) * (1 - ((2 * (x - s.x)) / s.wide) ** 2)), 0);
  if (humps.length) for (let y = 0; y < H; y++) { const q = y / h + 0.5, r = Math.floor(q), t = q - r; if (humps[r] || humps[r + 1]) for (let x = 0; x < W; x++) if (z[y * W + x] > -9) z[y * W + x] += (1 - t) * swell(r, (x + 0.5) / px - half) + t * swell(r + 1, (x + 0.5) / px - half); }
  // Smooth stitches catch the light and bumpy ones sit in shadow, as they do on the finished jumper.
  const tone = new Float32Array(W * H).fill(1);
  for (const n of [0, 1, 2]) for (const s of all) if (layer(s) === n) for (let y = Math.floor(s.r * h); y < Math.min(H, (s.r + 1) * h); y++) { const mid = n === 2 ? s.fx + ((s.sx - s.fx) * (y - s.r * h)) / h : s.x; for (let x = Math.max(0, Math.floor((mid - s.w / 2) * px)); x < Math.min(W, (mid + s.w / 2) * px); x++) tone[y * W + x] = s.look === 'purl' ? 0.72 : 1.08; }
  const hex = parseInt(colour.slice(1), 16), base = [hex >> 16, (hex >> 8) & 255, hex & 255], rgb = new Uint8Array(W * H * 3), empty = [1, 3, 5].map((i) => parseInt(background.slice(i, i + 2), 16));
  for (let i = 0; i < rgb.length; i++) rgb[i] = empty[i % 3];
  const reach = Math.round(px * 1.4), get = (x, y, or) => { const v = x < 0 || y < 0 || x >= W || y >= H ? -9 : z[y * W + x]; return v === -9 ? or : v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = z[y * W + x]; if (v === -9) continue;
    const dx = (get(x + 1, y, v) - get(x - 1, y, v)) * LIFT * px * 0.5, dy = (get(x, y + 1, v) - get(x, y - 1, v)) * LIFT * px * 0.5;
    const light = Math.max(0, (0.5 * dx + 0.55 * dy + 0.67) / Math.hypot(dx, dy, 1));
    // Darker where the fabric around is higher.
    let above = 0; for (const [i, j] of [[reach, 0], [-reach, 0], [0, reach], [0, -reach], [reach, reach], [-reach, -reach]]) above += Math.max(0, get(x + i, y + j, v) - v);
    const k = (0.22 + 1.1 * light) / (1 + 0.16 * above);
    for (let c = 0; c < 3; c++) rgb[(y * W + x) * 3 + c] = Math.max(0, Math.min(255, base[c] * k * tone[y * W + x]));
  }
  if (guides && key !== 'sleeve') for (const side of [-1, 1]) for (let y = 0; y < H; y++) if (y % 12 < 6) { // dashed lines: beyond them the jumper turns round the side of the body
    const x = Math.round(W / 2 + side * 0.375 * p.wide[p.Y + 1] * px), i = (y * W + x) * 3; rgb[i] = 200; rgb[i + 1] = 60; rgb[i + 2] = 40;
  }
  return { width: W, height: H, rgb };
}
