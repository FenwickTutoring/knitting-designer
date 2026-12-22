// Paints the knitted surface stitch by stitch, following each column of stitches down the fabric so that cables really cross.
import { moveOf } from './knit.js';

const PX = 14; // pixels per stitch
/** Knobs that stand up from the fabric: `size` is how big round they are drawn, `big` how far they push the surface out, in stitches. `dark` = shading round the edge. */
const KNOBS = { bobble: { size: 1.35, big: 1.5 }, bobblet: { size: 0.95, big: 1 }, popcorn: { size: 0.72, big: 0.7, dark: 0.6 }, cluster: { size: 1.15 } };

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))));
  return `rgb(${c})`;
}

/**
 * Where each new stitch of a move comes from and how it looks: { src: which of the used stitches (null = new), look, z }.
 * dx is how far a stitch is pulled sideways by a wrap.
 * 'a' and 'b' are the two purl rounds of a Latvian braid.
 * z is height above plain knitting in stitch widths: cables in front stand up, stitches behind sink.
 */
export function strands(name) {
  const m = moveOf(name), run = (from, n, look, z) => Array.from({ length: n }, (_, i) => ({ src: from + i, look, z }));
  if (m?.cable) {
    const { front, mid, back, left, purl } = m.cable, middle = purl ? 'purl' : 'knit', b = mid ? 'knit' : middle, big = Math.min(1.3, 0.55 + 0.2 * front);
    return left ? [...run(front + mid, back, b, -0.5), ...run(front, mid, middle, -0.5), ...run(0, front, 'knit', big)]
      : [...run(back + mid, front, 'knit', big), ...run(back, mid, middle, -0.5), ...run(0, back, b, -0.5)];
  }
  const k = (src, z = 0) => ({ src, look: 'knit', z }), p = (src, z = 0) => ({ src, look: 'purl', z });
  return {
    k: () => [k(0)], p: () => [p(0)], kt: () => [{ src: 0, look: 'twist', z: 0.2 }], pt: () => [p(0)],
    kb: () => [{ src: 0, look: 'plump', z: 0.9 }], pb: () => [p(0, -0.9)], sl: () => [{ src: 0, look: 'tall', z: 0.35 }], sf: () => [{ src: 0, look: 'bar', z: 0.1 }],
    yo: () => [{ src: null, look: 'hole', z: 0 }], m1: () => [{ src: null, look: 'knit', z: 0 }], m1l: () => [{ src: null, look: 'knit', z: 0 }], m1r: () => [{ src: null, look: 'knit', z: 0 }], m1p: () => [{ src: null, look: 'purl', z: 0 }],
    k2tog: () => [k(1, 0.3)], ssk: () => [k(0, 0.3)], p2tog: () => [p(1)], k3tog: () => [k(2, 0.4)], sssk: () => [k(0, 0.4)], p3tog: () => [{ src: 1, look: 'cluster', z: 0.9 }], cdd: () => [k(1, 0.5)],
    m3: () => [k(0), p(0), k(0)], m3p: () => [p(0), { src: 0, look: 'cluster', z: 0.5 }, p(0)], sm6: () => [{ src: 0, look: 'wide wrap', z: 0.7, dx: 2.2 }, { ...k(1, 0.7), dx: 2 }, p(2), p(3), { ...k(4, 0.7), dx: -2 }, { ...k(5, 0.7), dx: -2.2 }], k4b: () => [{ src: 0, look: 'bubble', z: -0.6 }], mb: () => [{ src: 0, look: 'bobble', z: 0 }], mbs: () => [{ src: 0, look: 'bobblet', z: 0 }], mpop: () => [{ src: 0, look: 'popcorn', z: 0 }], kw: () => [{ src: 0, look: 'drop', z: 0 }],
    rt: () => [k(1, 0.6), k(0, -0.2)], lt: () => [k(1, -0.2), k(0, 0.6)], rtp: () => [k(1, 0.6), p(0, -0.2)], ltp: () => [p(1, -0.2), k(0, 0.6)],
    rt3: () => [k(2, 0.7), k(0, -0.2), k(1, -0.2)], lt3: () => [k(1, -0.2), k(2, -0.2), k(0, 0.7)],
    mc3: () => [{ src: 1, look: 'strap', z: 0.3 }, { src: 1, look: 'hole', z: 0 }, k(2, 0.3)], wr3: () => [{ src: 0, look: 'wrap', z: 0.4, dx: 0.5 }, k(1, 0.4), { ...k(2, 0.4), dx: -0.5 }],
    a: () => [{ src: 0, look: 'braidA', z: 0.5 }], b: () => [{ src: 0, look: 'braidB', z: 0.5 }],
  }[name]();
}

/** Follow every column of stitches down the fabric. rowMoves(r) -> [{ name, was, now }] with positions in stitches. */
export function trace(rounds, rowMoves) {
  const all = [];
  let above = new Map(); // where a stitch sits -> the stitch
  const spot = (x) => Math.round(x * 20);
  for (let r = 0; r < rounds; r++) {
    const here = new Map();
    for (const { name, was, now, raised } of rowMoves(r)) { // raised = part of a cable that stands up all the way along
      const big = !!moveOf(name)?.cable || name === 'sm6';
      strands(name).forEach(({ src, look, z, dx = 0 }, i) => {
        const x = (now[i] + now[i + 1]) / 2, from = src === null ? x : (was[src] + was[src + 1]) / 2, up = src === null ? null : above.get(spot(from)) || null;
        const st = { r, x, from, look, z: raised ? Math.max(z, 0.75) : z, up, down: null, big, px: x + dx * (now[i + 1] - now[i]), w: now[i + 1] - now[i] };
        if (up && !up.down) up.down = st;
        here.set(spot(x), st); all.push(st);
      });
    }
    above = here;
  }
  // A crossing happens on one round, but the yarn takes a few rounds to swing across. Ease the path and its height:
  // over 2 rounds each way for a cable, 1 for a small twist.
  for (const st of all) {
    const line = [st];
    for (const way of ['up', 'down']) for (let q = st[way], k = 1; k <= 2 && q; k++, q = q[way]) line.push({ ...q, k });
    const reach = line.some((q) => q.big) ? 2 : 1, moved = line.some((q) => q.x !== q.from || q.px !== q.x);
    let x = 0, z = 0, n = 0;
    for (const q of line) { const w = q === st ? reach + 1 : reach + 1 - q.k; if (w > 0) { x += q.px * w; z += q.z * w; n += w; } }
    st.sx = moved ? x / n : st.x; st.sz = z / n;
  }
  for (const st of all) st.fx = st.up ? st.up.sx : st.from;
  return all;
}

/** Relief: knit columns stand forward of purl columns, and purl rows stand forward of knit rows. That is what makes rib, waffle and moss. */
export function reliefOf(all, width, rounds) {
  const cols = width * 2, z = new Float32Array(cols * rounds), knit = new Float32Array(cols * rounds).fill(0.5);
  const put = (map, x, r, v, w) => { for (let i = Math.floor((x - w / 2) * 2 + 0.01); i < Math.max(Math.ceil((x + w / 2) * 2 - 0.01), Math.floor(x * 2) + 1); i++) if (i >= 0 && i < cols && r >= 0 && r < rounds) map[r * cols + i] = v; };
  for (const s of all) put(knit, s.x, s.r, s.look === 'purl' ? 0 : 1, s.w);
  const at = (c, r) => knit[Math.max(0, Math.min(rounds - 1, r)) * cols + Math.max(0, Math.min(cols - 1, c))];
  for (let r = 0; r < rounds; r++) for (let c = 0; c < cols; c++) {
    let side = 0, tall = 0;
    for (let k = 1; k <= 5; k++) side += at(c - k, r) + at(c + k, r);
    for (let k = 1; k <= 3; k++) tall += at(c, r - k) + at(c, r + k);
    z[r * cols + c] = 0.55 * (at(c, r) - side / 10) - 0.55 * (at(c, r) - tall / 6);
  }
  const raise = (x, r, v) => { const c = Math.floor(x * 2); for (const i of [c, c - 1]) if (i >= 0 && i < cols) { const k = r * cols + i; z[k] = v > 0 ? Math.max(z[k], v) : Math.min(z[k], v); } };
  for (const s of all) if (Math.abs(s.sz) > 0.05 && s.sz < 0) raise(s.sx, s.r, s.sz);
  for (const s of all) if (s.sz > 0.05) raise(s.sx, s.r, s.sz);
  for (const s of all) if (s.look === 'bubble') for (let r = Math.max(0, s.r - 6); r <= Math.min(rounds - 1, s.r + 4); r++) for (let c = Math.max(0, Math.floor((s.x - 3) * 2)); c < Math.min(cols, (s.x + 3) * 2); c++) {
    z[r * cols + c] += 0.35 - 1.1 * Math.max(0, 1 - Math.hypot((c / 2 + 0.25 - s.x) / 2, (r + 1 - s.r) / 3.5));
  }
  for (const s of all) if (KNOBS[s.look]?.big) {
    const { big } = KNOBS[s.look];
    for (let r = Math.max(0, s.r - 4); r <= Math.min(rounds - 1, s.r + 4); r++) for (let c = Math.floor((s.x - 3) * 2); c < (s.x + 3) * 2; c++) {
      if (c < 0 || c >= cols) continue;
      const d = Math.hypot((c / 2 + 0.25 - s.x) / big, (r - s.r) * 0.75 / big);
      if (d < 1.15) z[r * cols + c] = Math.max(z[r * cols + c], 1.7 * big * Math.sqrt(Math.max(0, 1 - (d / 1.15) ** 2)));
    }
  }
  return { cols, rows: rounds, z };
}

function tileOf(look, [low, mid, high], h) {
  const tall = look === 'plump' || look === 'tall' ? 2 : 1, c = document.createElement('canvas'), pad = PX;
  c.width = PX * 3; c.height = Math.ceil(h * (tall + 0.75));
  const g = c.getContext('2d'); g.lineCap = 'round'; g.translate(pad, 0);
  const curve = (style, width, pts) => { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); g.moveTo(pts[0], pts[1]); g.quadraticCurveTo(...pts.slice(2)); g.stroke(); };
  const mid_ = PX / 2, H = h * tall, fat = look === 'plump' ? 1.3 : 1;
  const layers = [[low, 0.42], [mid, 0.3], [high, 0.12]];
  for (const [style, width] of layers) {
    const w = PX * width * fat, dx = style === high ? -0.6 : 0;
    if (look === 'purl') curve(style, w, [mid_ - PX * 0.42, h * 0.95, mid_, h * 0.45 + dx, mid_ + PX * 0.42, h * 0.95]);
    else if (look === 'twist') { curve(style, w * 0.85, [mid_ - PX * 0.2 + dx, h * 0.25, mid_ + PX * 0.1, h * 0.7, mid_ + PX * 0.28 + dx, h * 1.35]); curve(style, w * 0.85, [mid_ + PX * 0.2 + dx, h * 0.25, mid_ - PX * 0.1, h * 0.7, mid_ - PX * 0.28 + dx, h * 1.35]); }
    else if (look === 'braidA' || look === 'braidB') { const s = look === 'braidA' ? 1 : -1; curve(style, w * 1.15, [mid_ - PX * 0.45, h * (0.75 - 0.35 * s) + dx, mid_, h * 0.75 + dx, mid_ + PX * 0.45, h * (0.75 + 0.35 * s) + dx]); }
    else for (const s of [-1, 1]) curve(style, w, [mid_ + s * PX * 0.1 + dx, h * 0.3, mid_ + s * PX * 0.36 * fat + dx, H * 0.7, mid_ + s * PX * 0.31 * fat + dx, H + h * 0.4]);
  }
  if (look === 'bar') { curve(low, PX * 0.42, [-1, h * 0.8, mid_, h * 0.95, PX + 1, h * 0.8]); curve(mid, PX * 0.28, [-1, h * 0.8, mid_, h * 0.95, PX + 1, h * 0.8]); curve(high, PX * 0.1, [0, h * 0.74, mid_, h * 0.88, PX, h * 0.74]); }
  return c;
}

/**
 * Paint one piece. rowMoves(r) lists the moves of a round, positions in stitches from the left edge.
 * colourAt(x, r) gives the yarn. Returns a colour picture, a height picture (for the light) and the relief (for the shape).
 */
export function paintPanel({ width, rounds, aspect, rowMoves, colourAt, px = PX, entrelac, fillGaps = false }) {
  const h = PX * aspect, k = px / PX;
  const make = () => { const c = document.createElement('canvas'); c.width = Math.round(width * px); c.height = Math.round(rounds * h * k); const g = c.getContext('2d'); g.scale(k, k); return [c, g]; };
  const [colour, gc] = make(), [height, gh] = make();
  const all = trace(rounds, rowMoves), relief = reliefOf(all, width, rounds);
  const tiles = new Map(), levels = new Map();
  const tile = (look, hex, dim) => {
    const id = `${look}${hex}${dim}`;
    if (!tiles.has(id)) { const d = dim * 0.09; tiles.set(id, tileOf(look, [shade(hex, -0.45 - d), d ? shade(hex, -d) : hex, shade(hex, 0.22 - d)], h)); }
    return tiles.get(id);
  };
  const bump = (look, z) => { // brighter = nearer to you
    const level = Math.round(Math.max(-1.5, Math.min(2, z)) * 4), id = `${look}${level}`;
    if (!levels.has(id)) { const b = 105 + level * 13, grey = (v) => { const n = Math.max(0, Math.min(255, Math.round(v))); return `rgb(${n},${n},${n})`; }, low = look === 'purl' ? -10 : 0; levels.set(id, tileOf(look, [grey(b - 45), grey(b + 20 + low), grey(b + 45 + low)], h)); }
    return levels.get(id);
  };
  gh.fillStyle = 'rgb(45,45,45)'; gh.fillRect(0, 0, width * PX, rounds * h);
  const cell = (r, x) => relief.z[r * relief.cols + Math.max(0, Math.min(relief.cols - 1, Math.floor(x * 2)))];

  // Behind everything: the shadowy gaps between stitches.
  for (const s of all) { gc.fillStyle = shade(colourAt(s.x, s.r), s.look === 'purl' ? -0.4 : -0.45); gc.fillRect((s.x - s.w / 2) * PX - 0.5, s.r * h - 0.5, s.w * PX + 1, h + 1.5); }
  const usual = ['knit', 'purl', 'twist', 'plump', 'tall', 'bar', 'braidA', 'braidB'];
  const stitch = (s, up = 0) => {
    const look = usual.includes(s.look) ? s.look : 'knit', z = Math.abs(s.sz) > 0.05 ? s.sz : cell(s.r, s.x), dim = z < -0.12 ? Math.min(4, Math.round(-z * 5)) : 0;
    const wide = Math.min(1.6, Math.max(0.7, s.w)), lean = ((s.sx - s.fx) * PX) / h, x = s.fx * PX - (PX * wide) / 2 - PX * wide, y = (s.r - up) * h;
    for (const [g, t] of [[gc, tile(look, colourAt(s.x, s.r), dim)], [gh, bump(look, z)]]) {
      g.save(); g.transform(wide, 0, lean, 1, x, y); g.drawImage(t, 0, 0); g.restore();
    }
  };
  // Lowest first, so whatever is in front is painted last.
  const layer = (s) => (s.sz > 0.12 ? 2 : s.sz < -0.12 ? 0 : 1);
  for (const s of all) if (s.r === 0) stitch(s, 1); // the feet of the round above, so no line shows where two pieces meet
  // Where a strand swings sideways, the stitch behind it still fills its place: paint it there first, a little in shadow, so no gap shows.
  if (fillGaps) for (const s of all) if (Math.max(Math.abs(s.sx - s.x), Math.abs(s.fx - s.x)) > 0.15 && s.look !== 'hole' && s.look !== 'drop') stitch({ ...s, sx: s.x, fx: s.x, sz: -0.2 });
  for (const n of [0, 1, 2]) {
    if (n === 2) for (const s of all) if (layer(s) === 2 && Math.abs(s.sx - s.fx) > 0.02) { // a soft shadow under crossing strands
      gc.fillStyle = 'rgba(0,0,0,.16)'; gc.fillRect(((s.sx + s.fx) / 2 - 0.85) * PX, s.r * h, 1.7 * PX, h * 1.2);
    }
    for (const s of all) if (layer(s) === n && s.look !== 'hole' && s.look !== 'drop') stitch(s);
  }
  let holes = false;
  const oval = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x * PX, y * h, rx * PX, ry * h, 0, 0, 7); };
  for (const s of all) {
    if (s.look === 'hole') { // a real gap you can see through, just above the new stitch
      stitch({ ...s, look: 'knit' });
      gc.save(); gc.globalCompositeOperation = 'destination-out'; gc.fillStyle = '#000'; oval(gc, s.x, s.r + 0.35, 0.42, 0.62); gc.fill(); gc.restore();
      gc.strokeStyle = shade(colourAt(s.x, s.r), -0.2); gc.lineWidth = PX * 0.2; oval(gc, s.x, s.r + 0.35, 0.5, 0.72); gc.stroke();
      gh.fillStyle = '#000'; oval(gh, s.x, s.r + 0.35, 0.45, 0.65); gh.fill(); holes = true;
    } else if (s.look === 'drop') { // tall open stitches: two thin strands with air between
      const hex = colourAt(s.x, s.r);
      gc.clearRect((s.x - s.w / 2) * PX, s.r * h, s.w * PX, h); holes = true;
      for (const [g, style] of [[gc, hex], [gh, '#999']]) { g.strokeStyle = style; g.lineWidth = PX * 0.16; g.beginPath(); g.moveTo((s.x - 0.08) * PX, s.r * h - 1); g.lineTo((s.x - 0.26) * PX, (s.r + 1) * h + 1); g.moveTo((s.x + 0.08) * PX, s.r * h - 1); g.lineTo((s.x + 0.26) * PX, (s.r + 1) * h + 1); g.stroke(); }
    }
  }
  for (const s of all) {
    const hex = colourAt(s.x, s.r);
    if (['wrap', 'strap', 'wide wrap'].includes(s.look)) { // yarn lying across a few stitches
      const y = (s.r + 0.6) * h, x = (s.x - s.w / 2) * PX, end = x + (s.look === 'wide wrap' ? 6 : 3) * s.w * PX, fall = s.look === 'strap' ? h * 0.5 : 0;
      for (const [g, a, b] of [[gc, shade(hex, -0.45), hex], [gh, '#777', '#eee']]) for (const [style, w] of [[a, 0.6], [b, 0.42]]) { g.strokeStyle = style; g.lineWidth = PX * w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - fall); g.lineTo(end, y + fall); g.stroke(); }
    }
    if (s.look === 'bubble') { // a pinched dimple, 4 rounds tall: the fabric between dimples puffs out into bubbles
      const x = s.x * PX, y = (s.r - 1) * h, R = 2.3 * PX;
      for (const g of [gc, gh]) { const pit = g.createRadialGradient(x, y, 0, x, y, R); pit.addColorStop(0, 'rgba(0,0,0,.6)'); pit.addColorStop(0.35, 'rgba(0,0,0,.3)'); pit.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = pit; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    }
    if (KNOBS[s.look]) {
      const { size, dark = 1 } = KNOBS[s.look], x = s.x * PX, y = (s.r + 0.6) * h, R = size * PX;
      gc.fillStyle = `rgba(0,0,0,${0.28 * dark})`; gc.beginPath(); gc.ellipse(x + R * 0.12, y + R * 0.2, R * 1.08, R * 1.02, 0, 0, 7); gc.fill();
      gc.save(); gc.beginPath(); gc.ellipse(x, y, R, R * 0.94, 0, 0, 7); gc.clip(); gc.fillStyle = shade(hex, -0.35 * dark); gc.fillRect(x - R, y - R, 2 * R, 2 * R);
      const t = tile('purl', hex, 0); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) gc.drawImage(t, x + i * PX * 0.72 - PX * 1.5, y + j * h * 0.8 - h * 0.7);
      const g1 = gc.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.1, x, y, R); g1.addColorStop(0, 'rgba(255,255,255,.22)'); g1.addColorStop(0.6, 'rgba(0,0,0,0)'); g1.addColorStop(1, `rgba(0,0,0,${0.4 * dark})`); gc.fillStyle = g1; gc.fillRect(x - R, y - R, 2 * R, 2 * R); gc.restore();
      const g2 = gh.createRadialGradient(x, y, 0, x, y, R); for (let i = 0; i <= 8; i++) { const v = Math.round(60 + 195 * Math.sqrt(1 - (i / 8) ** 2)); g2.addColorStop(i / 8, `rgb(${v},${v},${v})`); }
      gh.fillStyle = g2; gh.beginPath(); gh.ellipse(x, y, R, R * 0.94, 0, 0, 7); gh.fill();
    }
  }
  if (entrelac) paintEntrelac({ gc, gh, relief, width, h, colourAt, ...entrelac });
  return { colour, height, relief, holes };
}

/**
 * A band of entrelac: squares standing on their points, each knitted at a slant, tier over tier like a woven basket.
 * n stitches a block, `wide` = its width in plain stitches, `top` = round it starts on, tierRounds = height of one tier.
 */
export function paintEntrelac({ gc, gh, relief, width, h, colourAt, n, wide, top, tierRounds, tiers, middle, contrast }) {
  const W = wide * PX, H = tierRounds * h, y0 = top * h, bottom = y0 + (tiers + 1) * H, side = Math.hypot(W / 2, H), size = side / n;
  for (const g of [gc, gh]) { g.save(); g.beginPath(); g.rect(0, y0, width * PX, bottom - y0); g.clip(); }
  // Tier 0 is the triangles at the top, tier tiers+1 the triangles at the bottom.
  for (let t = 0; t <= tiers + 1; t++) for (let b = -1; b * wide < width + 2 * wide; b++) {
    const cx = ((((width / 2 - middle) % wide) + wide) % wide + (b - 1) * wide + (t % 2 ? wide / 2 : 0)) * PX, cy = y0 + t * H, lean = t % 2 ? 1 : -1;
    if (cx < -W || cx > width * PX + W) continue;
    const hex = contrast && t % 2 ? contrast : colourAt(Math.max(0, Math.min(width - 0.01, cx / PX)), Math.min(bottom, Math.max(y0, cy)) / h - 0.01);
    const tile = tileOf('knit', [shade(hex, -0.45), hex, shade(hex, 0.22)], size * 0.52 * (PX / size)), grey = tileOf('knit', ['#555', '#a5a5a5', '#d8d8d8'], size * 0.52 * (PX / size));
    const diamond = (g) => { g.beginPath(); g.moveTo(cx, cy - H); g.lineTo(cx + W / 2, cy); g.lineTo(cx, cy + H); g.lineTo(cx - W / 2, cy); g.closePath(); };
    for (const [g, picture, base] of [[gc, tile, shade(hex, -0.5)], [gh, grey, '#444']]) {
      g.save(); diamond(g); g.clip(); g.fillStyle = base; g.fillRect(cx - W, cy - H, 2 * W, 2 * H);
      g.translate(cx, cy); g.rotate(lean * Math.atan2(W / 2, H)); // stitches run along one side of the block
      const k = size / PX;
      g.scale(k, k);
      const row = PX * 0.52, reach = n + 2;
      for (let r = -2 * reach; r < 2 * reach; r++) for (let s = -reach; s < reach; s++) g.drawImage(picture, s * PX - PX, r * row);
      g.restore();
      // Puffy in the middle, tucked under at the edges.
      g.save(); diamond(g); g.clip();
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, 2 * H) / 2); glow.addColorStop(0, 'rgba(255,255,255,.10)'); glow.addColorStop(0.55, 'rgba(0,0,0,0)'); glow.addColorStop(1, 'rgba(0,0,0,.45)');
      g.fillStyle = glow; g.fillRect(cx - W, cy - H, 2 * W, 2 * H);
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = PX * 0.3; diamond(g); g.stroke(); g.restore();
    }
    for (let r = Math.max(0, Math.floor((cy - H) / h)); r < Math.min(relief.rows, (cy + H) / h); r++) for (let c = Math.max(0, Math.floor((cx - W / 2) / PX * 2)); c < Math.min(relief.cols, (cx + W / 2) / PX * 2); c++) {
      const d = Math.abs((c / 2 + 0.25) * PX - cx) / (W / 2) + Math.abs((r + 0.5) * h - cy) / H;
      if (d < 1 && r * h >= y0 && r * h < bottom) relief.z[r * relief.cols + c] = 1.3 * Math.sqrt(1 - d) - 0.4;
    }
  }
  for (const g of [gc, gh]) g.restore();
}
