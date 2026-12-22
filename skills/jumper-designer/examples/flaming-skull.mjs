// Flaming skull: a biker-jacket back in one colour. The fire streams up from behind the skull. Where two flames
// part, their cables cross and close round a dark lick. The skull sits in front, swollen like embossing.
// Sizes in cm: x from the middle, y down from the neck.

// The fire is one smooth body with a raised cable all round it. From left to right: a flame's tip, the dip after it, the next tip...
const TIPS = [[-23.2, 34], [-21.6, 23.5], [-17.6, 13.2], [-11.4, 6.6], [-5.2, 2.2], [2.2, 0.8], [8.6, 4.4], [14.6, 10], [20.4, 18.8], [22.2, 31.5]];
const DIPS = [[-21, 43.5], [-17.3, 32.5], [-13.4, 21.6], [-8.9, 14.6], [-2.3, 11], [5.4, 11.6], [10.9, 17.4], [15.7, 26.4], [18.4, 39.5]];

const TALL = [8, 9, 9, 7, 3, 3, 7, 9, 9]; // the dark licks below the dips

/** From a tip down to a dip: close to the flame's middle at first, then swinging out, so every flame has a long sharp point. */
function edge([x0, y0], [x1, y1], late) {
  const go = (t, k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * t], start = late ? 1.4 : 0;
  return [late ? [x0 + Math.sign(x1 - x0) * 0.95, y0 + start] : [x0, y0], go(0.3, 0.12 + 0.2 * late), go(0.55, 0.36 + 0.06 * late), go(0.8, 0.74), [x1, y1]];
}
/** After the dip the two cables cross and close round a dark lick of flame. */
const lick = ([x, y], dir, tall) => [[x + dir * 1.75, y + tall * 0.3], [x + dir * 1.5, y + tall * 0.6], [x + dir * 0.5, y + tall]];

/** A row of low flames rising out of the ribbing, one for each tip. */
function lowFlames(tips, end, wide = 1) {
  const all = tips.map(([x, y], i) => {
    const late = i % 2, half = (d) => [[x, y], [x + d * (d > 0 ? 1.1 : 0.4), y + 2.6], [x + d * 2.2 * wide, y + 6], [x + d * 2.7 * wide, end]], l = half(-1), r = half(1);
    (late ? l : r)[0] = [x + (late ? -0.95 : 0.95), y + 1.4]; // one side starts lower, for a sharp point
    return { l, r };
  });
  const shape = ({ l, r }, d) => ({ points: [[(l[0][0] + r[0][0]) / 2, Math.min(l[0][1], r[0][1]) - d * 1.6], ...l.map(([x, y]) => [x - d, y]), ...r.map(([x, y]) => [x + d, y]).reverse()] });
  return {
    shapes: all.map((f) => shape(f, 0.9)),
    strands: all.flatMap(({ l, r }, i) => [{ id: `low${i}<`, w: 2, front: 5, path: l }, { id: `low${i}>`, w: 2, front: 5, path: r }]),
    fills: [...all.map((f) => ({ shape: shape(f, 1.4), stitch: 'p' })), ...all.map((f) => ({ shape: shape(f, 0), stitch: 'k' }))],
  };
}

export default ({ both, behind }) => {
  const K = 0.92, at = ([x, y]) => [x * K, 15.4 + (y - 10.6) * K], move = (path) => path.map(at);
  // ---- the skull ----
  const head = [[-3.4, 11.6], [-7.2, 14], [-9.4, 17.4], [-10.2, 22.5], [-10.1, 26], [-9.6, 28.6], [-7.6, 32], [-7.2, 34.8], [-6.6, 37.6], [-3, 41]];
  const brow = [[-6.3, 13.4], [-7.2, 14], [-9.4, 17.4], [-10.2, 22.5], [-10.1, 26], [-9.6, 28.6], [-8.6, 30.2]];
  const eyeOut = [[-6.3, 21.2], [-7.6, 23], [-7.8, 25.6], [-6.9, 28], [-5, 29.6]], eyeIn = [[-5.5, 21.2], [-2.8, 24.4], [-1.8, 26.6], [-2.6, 28.4], [-4.1, 29.6]];
  const skull = both([
    { id: 'head', w: 4, front: 9, path: move(head) },
    { id: 'eyeOut', w: 2, front: 9, path: move(eyeOut) }, { id: 'eyeIn', w: 2, front: 9, path: move(eyeIn) },
    { id: 'nose', w: 1, front: 9, path: move([[-0.3, 27.8], [-1.2, 29.6], [-1.7, 31.2], [-0.8, 32.2]]) },
  ]);
  const socket = { stitch: 'p', shape: { points: move([[-5.7, 20.4], ...eyeOut.map(([x, y]) => [x - 1.3, y]), [-4.7, 30.6], ...eyeIn.map(([x, y]) => [x + 1.3, y]).reverse()]) } };
  const teeth = [-2, -1, 0, 1, 2].flatMap((i) => [{ id: `up${i}`, w: 3, path: move([[i * 2.2, 33.8], [i * 2.2, 36]]) }, { id: `low${i}`, w: 3, path: move([[i * 2.2, 37.2], [i * 2.2, 38.9]]) }]);
  const grown = (d) => { const l = [[-3.4, 10.2 - d], ...head.map(([x, y]) => [x - 0.9 - d, y]), [-3, 41.6 + d]].map(at); return { points: [...l, ...l.map(([x, y]) => [-x, y]).reverse()] }; };

  // ---- the fire ----
  const fire = [], outline = [], licks = [];
  TIPS.forEach((tip, i) => {
    const before = DIPS[i - 1] || [-24, 54], after = DIPS[i] || [23.6, 54], late = i % 2; // one side of each tip starts a little lower
    const left = edge(tip, before, late), right = edge(tip, after, 1 - late);
    outline.push(...[...left].reverse(), ...right);
    fire.push({ id: `f${i}<`, w: 2, path: DIPS[i - 1] ? [...left, ...lick(before, -1, TALL[i - 1])] : left }, { id: `f${i}>`, w: 2, path: DIPS[i] ? [...right, ...lick(after, 1, TALL[i])] : right });
    if (i) licks.push({ shape: { points: [before, ...lick(before, -1, TALL[i - 1]), ...lick(before, 1, TALL[i - 1]).reverse()].map(([x, y], k) => [x, k ? y : y + 1.2]) }, stitch: 'p' });
  });

  const low = lowFlames([[-13.6, 41], [-7.4, 46], [-0.6, 45.2], [6, 46.4], [12.2, 40.6]], 54);
  const front = lowFlames([[-19.6, 38.6], [-12.6, 43], [-6.4, 40.4], [0.4, 44.4], [7, 41.6], [13.2, 44], [19.8, 37.6]], 54), cuff = lowFlames([[-4.7, 45], [0.4, 39], [5, 43.6]], 59, 0.8);

  return {
    name: 'Flaming skull', size: 'woman-M', yarn: 'dk', colour: '#ece3d0',
    picture: {
      ground: 'p',
      front: { size: [51, 54], ground: 'p', strands: front.strands, fills: front.fills },
      sleeve: { size: [35, 59], ground: 'p', strands: cuff.strands, fills: cuff.fills },
      back: {
        size: [51, 54], ground: 'p',
        strands: [...low.shapes.reduce((all, f) => behind(all, f, 0.5), behind(fire, grown(0.4), 0.9)), ...low.strands, ...skull, ...teeth],
        fills: [
          { shape: { points: [...outline, [23.6, 54], [-24, 54]] }, stitch: 'k' }, ...licks,
          ...low.fills,
          { shape: grown(1.5), stitch: 'p' },
          { shape: { points: move([[-4.2, 12], [-3.7, 11.2], [-2.6, 10.6], [-1.2, 10.2], [1.2, 10.2], [2.6, 10.6], [3.7, 11.2], [4.2, 12]]) }, stitch: 'k' },
          { shape: { between: ['head', "head'"] }, stitch: 'k', puff: 0.14 },
          ...both([{ shape: { points: move([...brow.map(([x, y]) => [x + 0.8, y]), ...brow.map(([x, y]) => [x + 1.75, y + 0.2]).reverse()]) }, stitch: 'p' }]), // a thin dark line, or the outline would melt into the forehead
          ...both([socket]), { shape: { between: ['nose', "nose'"] }, stitch: 'p' },
          { shape: { points: move([[-5.9, 33.1], [5.9, 33.1], [5.6, 39.6], [-5.6, 39.6]]) }, stitch: 'p' },
        ],
      },
    },
  };
};
