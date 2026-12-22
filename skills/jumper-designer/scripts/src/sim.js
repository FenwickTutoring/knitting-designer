// Lets the net of threads settle onto the mannequin under gravity.
// (Position-based dynamics: nudge every thread back towards its natural length, over and over.)

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function createSim(mesh, body) {
  const n = mesh.pos.length / 3;
  const pos = Float32Array.from(mesh.pos), prev = Float32Array.from(mesh.pos);
  const m = mesh.links.length;
  const A = new Uint32Array(m), B = new Uint32Array(m), L = new Float32Array(m), S = new Float32Array(m), T = new Uint8Array(m);
  mesh.links.forEach(([a, b, rest, s, t], i) => { A[i] = a * 3; B[i] = b * 3; L[i] = rest; S[i] = s; T[i] = t; });

  // A whisper of randomness so perfectly symmetrical fabric can buckle either way (same every run).
  const rand = mulberry(7);
  for (let i = 0; i < pos.length; i++) { const j = (rand() - 0.5) * 0.12; pos[i] += j; prev[i] += j; }

  // Once per step, find where the body surface is near each point; then treat it as a flat wall.
  const GAP = 0.35, E = 0.25, NEAR = 3;
  const wall = new Float32Array(n * 4), touching = new Uint8Array(n);
  function findWalls() {
    for (let i = 0; i < n; i++) {
      const k = i * 3, x = pos[k], y = pos[k + 1], z = pos[k + 2];
      const d = body.distance(x, y, z);
      if (!(touching[i] = d < NEAR ? 1 : 0)) continue;
      const gx = body.distance(x + E, y, z) - d, gy = body.distance(x, y + E, z) - d, gz = body.distance(x, y, z + E) - d;
      const g = Math.hypot(gx, gy, gz) || 1, w = i * 4;
      wall[w] = gx / g; wall[w + 1] = gy / g; wall[w + 2] = gz / g;
      wall[w + 3] = (gx * x + gy * y + gz * z) / g - d; // wall position along its own direction
    }
  }
  function collide() {
    for (let i = 0; i < n; i++) {
      if (!touching[i]) continue;
      const k = i * 3, w = i * 4, gx = wall[w], gy = wall[w + 1], gz = wall[w + 2];
      const d = pos[k] * gx + pos[k + 1] * gy + pos[k + 2] * gz - wall[w + 3];
      if (d >= GAP) continue;
      const push = Math.min(GAP - d, 2);
      pos[k] += gx * push; pos[k + 1] += gy * push; pos[k + 2] += gz * push;
      // friction: lose most of the sideways slide
      const vx = pos[k] - prev[k], vy = pos[k + 1] - prev[k + 1], vz = pos[k + 2] - prev[k + 2];
      const vn = vx * gx + vy * gy + vz * gz;
      prev[k] += (vx - vn * gx) * 0.5; prev[k + 1] += (vy - vn * gy) * 0.5; prev[k + 2] += (vz - vn * gz) * 0.5;
    }
  }

  /** The folded part of a tall neck is laid over the layer beneath, a little further from the middle of the neck. */
  function drape() {
    for (const [over, under, out] of mesh.follow || []) {
      const a = over * 3, b = under * 3, d = Math.hypot(pos[b], pos[b + 2]) || 1;
      pos[a] = pos[b] * (1 + out / d); pos[a + 1] = pos[b + 1]; pos[a + 2] = pos[b + 2] * (1 + out / d);
    }
  }

  let frame = 0;
  function step(iterations = 14) {
    const damp = 0.94, gravity = 0.014;
    for (let k = 0; k < pos.length; k += 3) for (let a = 0; a < 3; a++) {
      const i = k + a, v = Math.max(-1.5, Math.min(1.5, (pos[i] - prev[i]) * damp));
      prev[i] = pos[i];
      pos[i] += v - (a === 1 ? gravity : 0);
    }
    findWalls();
    for (let it = 0; it < iterations; it++) {
      for (let i = 0; i < m; i++) {
        const a = A[i], b = B[i];
        const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        if (T[i] && d > L[i]) continue; // stiffness threads only resist folding
        const f = (0.5 * S[i] * (d - L[i])) / d;
        pos[a] += dx * f; pos[a + 1] += dy * f; pos[a + 2] += dz * f;
        pos[b] -= dx * f; pos[b + 1] -= dy * f; pos[b + 2] -= dz * f;
      }
      if (it % 4 === 3) collide();
    }
    collide();
    drape();
    return ++frame;
  }
  return { pos, step, links: m, nodes: n };
}

/**
 * How sharply the fabric folds at every point, going around the jumper (degrees).
 * Going round an arm or a shoulder the fabric keeps turning the same way, which is only the shape of the person.
 * A fold turns in and out again. So each turn is compared with the average turn of the fabric around it.
 */
export function foldAngles(mesh, pos) {
  const out = new Float32Array(pos.length / 3);
  const v = (a, b) => [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tubes = new Map(); // panels that join up into one tube
  for (const p of mesh.panels) { const k = p.part === 'sleeve' ? p.name : p.part; tubes.set(k, [...(tubes.get(k) || []), p]); }
  for (const tube of tubes.values()) {
    const rings = tube[0].ids.map((_, r) => tube.flatMap((p) => p.ids[r].slice(0, -1))); // the last point of each panel is the first of the next
    rings.forEach((whole, r) => {
      // A V-neck leaves a gap in the ring. Start just after the gap, and don't measure folds right at the edges.
      const start = tube[0].rows[r].open || 0, open = start > 0;
      const order = whole.map((_, c) => (c + start) % whole.length).filter((c) => whole[c] >= 0), ring = order.map((c) => whole[c]);
      const n = ring.length, at = (c) => ring[open ? Math.max(0, Math.min(n - 1, c)) : (c + n) % n], above = rings[Math.max(0, r - 1)], below = rings[Math.min(rings.length - 1, r + 1)];
      const turns = ring.map((id, c) => {
        if (open && (c < 2 || c > n - 3)) return 0;
        const k = order[c], up = above[k] >= 0 ? above[k] : id, down = v(up, below[k]), size = Math.hypot(...down) || 1;
        const flat = (a) => { const k = dot(a, down) / size / size; return a.map((x, i) => x - k * down[i]); };
        const a = flat(v(at(c - 2), id)), b = flat(v(id, at(c + 2)));
        return (Math.atan2(dot(cross(a, b), down) / size, dot(a, b)) * 180) / Math.PI;
      });
      const reach = Math.min(5, Math.floor((n - 1) / 2));
      ring.forEach((id, c) => {
        let sum = 0;
        if (open && (c < reach || c >= n - reach)) return; // too close to the neck edge to judge
        for (let k = -reach; k <= reach; k++) sum += turns[(c + k + n) % n];
        out[id] = Math.abs(turns[c] - sum / (2 * reach + 1));
      });
    });
  }
  return out;
}

/** Share of the yoke, below the neckband, that is folded instead of lying smoothly (0 to 1). */
export function bunchedShare(mesh, pos) {
  const folds = foldAngles(mesh, pos);
  const ids = [...new Set(mesh.panels.filter((p) => p.part === 'yoke').flatMap((p) => p.ids.slice(Math.max(3, mesh.neckRows || 0)).flat()))].filter((i) => i >= 0);
  return ids.filter((i) => folds[i] > 25).length / ids.length;
}
