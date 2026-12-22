// The mannequin: a smooth shape described by a "signed distance" function
// (negative inside, positive outside). The same shape is drawn and collided with.
// Units are cm. Origin = base of neck, y up, z towards the front, +x = wearer's left.

const ellipsePerimeter = (a, b) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));

/** Half-widths (side, depth) of an ellipse with the given circumference. */
export function ellipseFor(circumference, ratio) {
  const b = circumference / ellipsePerimeter(ratio, 1);
  return [b * ratio, b];
}

export function makeBody(m) {
  const armR = m.upperArm / (2 * Math.PI);
  const wristR = m.wrist / (2 * Math.PI);
  const neckR = m.neck / (2 * Math.PI);
  const [chestA, chestB] = ellipseFor(m.chest, 1.4);
  const drop = m.armhole * 0.22; // how far the shoulder point sits below the neck
  const jointX = Math.max(chestA * 0.98, neckR + armR);
  const joint = [jointX, -drop - armR, -0.5];
  const angle = (48 * Math.PI) / 180; // arms held slightly out, below horizontal
  const armDir = [Math.cos(angle), -Math.sin(angle), 0];
  // The size table measures the arm from armpit to wrist, so first find how far along the arm the armpit is:
  // where the underside of the arm meets the side of the chest (plus a little for the rounded join).
  const armpit = (chestA - jointX - armDir[1] * armR) / armDir[0] + 1.8;
  const armLen = m.sleeve + armpit;
  const wrist = joint.map((v, i) => v + armDir[i] * armLen);
  const torsoTop = -drop - chestB * 0.95;
  const torsoBottom = -(m.backLength + 28);

  const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };
  const roundCone = (x, y, z, a, b, ra, rb) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
    return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
  };
  const torso = (x, y, z) => {
    const waist = 1 - 0.1 * Math.exp(-(((y + m.backLength) / 10) ** 2));
    const a = chestA * waist, b = chestB * waist;
    const q = Math.hypot(x / a, z / b);
    const g = Math.hypot(x / (a * a), z / (b * b)) || 1e-6;
    const side = (q * (q - 1)) / g || -b;
    const over = Math.max(y - torsoTop, torsoBottom - y);
    if (over <= 0) return Math.max(side, over);
    return Math.hypot(Math.max(side + 5, 0), over) - 5; // rounded top edge
  };

  function distance(x, y, z) {
    const ax = Math.abs(x);
    let d = torso(x, y, z);
    d = smin(d, roundCone(ax, y, z, [0, -neckR * 0.9, -0.5], joint, neckR * 0.95, armR), 6);
    d = smin(d, roundCone(ax, y, z, joint, wrist, armR, wristR), 3);
    return smin(d, roundCone(x, y, z, [0, -4, -0.5], [0, 6, 0.6], neckR, neckR), 3);
  }
  return { chest: m.chest, distance, joint, armDir, armR, wristR, neckR, chestA, chestB, armLen, wrist, torsoBottom };
}
