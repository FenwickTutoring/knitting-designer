// Santa 1, "Big beard": the face is drawn in lines on a plain purl ground, and the beard is a mass of flowing cables down to the hem.
// Sizes in cm: x from the middle, y down from the neck.
const mirrored = (half) => ({ points: [...half, ...half.map(([x, y]) => [-x, y]).reverse()] });

/** Half the width of the beard at height y: widest beside the moustache, then down to a point. */
const width = (y) => { const t = Math.max(0, (y - 31) / 22.5); return y < 31 ? 10.6 + 4.4 * Math.sin((Math.PI / 2) * (y - 18.6) / 12.4) : 15 * Math.max(0, 1 - t ** 1.6) + 0.5; };
/** One wavy strand that keeps its place across the beard (0 = middle, 1 = edge) until the beard gets too narrow for it. */
function hair(k, place, top, end) {
  const path = [];
  for (let y = top; y <= end; y += 1.1) path.push([place * width(y) + 0.45 * Math.sin(y * 0.75 + k * 0.5) * Math.min(1, (y - top) / 3), y]);
  return { id: `hair${k}`, w: place === 1 ? 4 : 3, path };
}

const snow = (spots) => spots.map(([x, y], i) => ({ at: [x, y], size: i % 3 ? 'small' : 'big' }));

export default ({ both, rope }) => {
  const left = [[-0.6, 1.6], [-3, 4], [-6, 7.4], [-8.6, 11], [-10, 13.4]], out = [[0.8, 1.6], [4.6, 4], [8.6, 7.4], [11.8, 11], [13.6, 14.4]], under = [[7.4, 9.4], [9.2, 11], [10.8, 12.8], [11.8, 14.6]], crease = [[5.6, 9.2], [7.4, 11], [9, 12.6], [9.8, 13.4]];
  const brim = Array.from({ length: 10 }, (_, i) => ({ id: `brim${i}`, w: 4, rope: i % 2 ? 6 : -6, path: [[(i - 4.5) * 2.25, 14.2], [(i - 4.5) * 2.25, 18.2]] }));
  const pompom = [[0, 0], [-1.6, 0], [1.6, 0], [-0.8, -1.6], [0.8, -1.6], [-0.8, 1.6], [0.8, 1.6]].map(([x, y]) => ({ at: [13.4 + x, 17 + y], size: 'big' }));
  const top = [[0.8, 28.4], [3, 29], [5.4, 30.4], [7, 32]], curl = [[9.6, 27], [10.4, 29], [10.2, 31.6], [8.6, 34], [6.2, 36]], low = [[0.5, 31.4], [1.6, 33.4], [3.2, 35], [4.8, 36]];
  return {
    name: 'Santa: big beard', size: 'woman-M', yarn: 'dk', colour: '#cf4034',
    picture: {
      ground: 'p',
      front: {
        size: [51, 54], ground: 'p',
        strands: [
          { id: 'left', w: 3, path: left }, { id: 'out', w: 3, path: out }, { id: 'under', w: 2, path: under }, { id: 'crease', w: 2, path: crease }, ...brim,
          ...both([
            { id: 'eyeOut', w: 2, path: [[-5.1, 20.4], [-6.3, 21.5], [-7.2, 23], [-7.5, 24.6]] }, { id: 'eyeIn', w: 2, path: [[-4.2, 20.4], [-3.4, 21.5], [-2.9, 22.6], [-2.8, 23.4]] },
            { id: 'top', w: 3, front: 9, path: top }, { id: 'curl', w: 4, front: 9, path: curl }, { id: 'low', w: 3, front: 9, path: low },
            hair(5, 1, 18.8, 52.4), hair(4, 0.8, 34, 48.6), hair(3, 0.6, 37.6, 44.4), hair(2, 0.4, 37.6, 48.6), hair(1, 0.2, 37.6, 44.4),
          ]), hair(0, 0, 34.6, 53),
        ],
        fills: [
          { shape: { points: [...left, [9.8, 13.4], ...[...crease].reverse(), ...under, [13.6, 14.4], ...[...out].reverse()] }, stitch: 'k' },
          { shape: { ellipse: [0, 25.4, 2.6, 2.3] }, stitch: 'k', puff: 0.15 },
          { shape: mirrored([[0, 28.6], ...top, [8.2, 31], ...curl, ...[...low].reverse(), [0, 31.2]]), stitch: 'k' },
        ],
        knobs: pompom,
      },
      back: { size: [51, 54], ground: 'p', knobs: snow([[0, 8], [-8, 14], [8, 17], [-14, 24], [1, 25], [14, 28], [-7, 34], [7, 37], [-15, 42], [0, 45], [15, 46]]) }, sleeve: { size: [35, 59], ground: 'p', strands: rope('cane', 0, 2, 58, { w: 6, every: 8 }) },
    },
  };
};
