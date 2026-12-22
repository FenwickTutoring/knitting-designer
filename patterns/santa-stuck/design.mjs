// Santa 2, "Stuck": two boots waving out of a snowy brick chimney.
const snow = (spots) => spots.map(([x, y], i) => ({ at: [x, y], size: i % 3 ? 'small' : 'big' }));

/** One leg, upside down, at height `drop`: heel and sole on top, toe pointing outwards, then a fur cuff and the trouser leg. side = -1 or 1. */
function leg(side, drop, end) {
  const at = (list) => list.map(([x, y]) => [side * x, y + drop]), name = side < 0 ? 'l' : 'r';
  return {
    strands: [
      { id: `${name}heel`, w: 3, path: at([[2.9, 11], [2.7, 13.4], [3, 16], [3.2, 18.6]]) }, { id: `${name}shin`, w: 3, path: at([[7.6, 15.4], [7.1, 16.6], [7, 18.6]]) }, { id: `${name}toe`, w: 3, path: at([[12.7, 11], [13.7, 12.4], [13.4, 14], [12.4, 15.2]]) },
      ...[0, 1, 2, 3].map((i) => ({ id: `${name}cuff${i}`, w: 4, rope: i % 2 ? 6 : -6, path: at([[1.9 + i * 2.15, 19.4], [1.9 + i * 2.15, 23.2]]) })),
      { id: `${name}in`, w: 2, path: [...at([[2.9, 24]]), [side * 2.4, 29], [side * 1.9, end]] }, { id: `${name}out`, w: 2, path: [...at([[7.1, 24]]), [side * 6.8, 29], [side * 6.6, end]] },
    ],
    fills: [
      { shape: { points: at([[2.4, 7.8], [5.8, 7.8], [5.8, 9], [13, 9], [13, 10], [2.4, 10]]) }, stitch: 'k' }, // heel and sole
      { shape: { points: at([[2.7, 11], [12.8, 11], [13.7, 12.4], [13.4, 14], [12.2, 15.4], [7.6, 15.8], [7, 18.6], [3.2, 18.6]]) }, stitch: 'k' },
      { shape: { points: [...at([[2.9, 24], [7.1, 24]]), [side * 6.6, end], [side * 1.9, end]] }, stitch: 'k' },
    ],
  };
}

export default ({ both }) => {
  const left = leg(-1, 1.8, 33.4), right = leg(1, -0.8, 33.4), bricks = [];
  for (let row = 0; row < 4; row++) for (let i = -3; i <= 3; i++) {
    const y = 39.2 + row * 3.8, mid = i * 6.2 + (row % 2 ? 3.1 : 0), x0 = Math.max(-13.6, mid - 2.65), x1 = Math.min(13.6, mid + 2.65);
    if (x1 - x0 > 1.4) bricks.push({ shape: { points: [[x0, y], [x1, y], [x1, y + 2.8], [x0, y + 2.8]] }, stitch: 'k' });
  }
  // Snow lying on the rim: a smooth heap with soft drips along the bottom.
  const heap = [[-17, 35], [-16, 33.6], [-12, 33], [-6, 33.4], [0, 32.8], [6, 33.4], [12, 33], [16, 33.6], [17, 35]], drips = [[16.6, 37.4], [14.4, 38], [12.4, 36.2], [9.4, 37.6], [6.6, 36], [3.6, 37.8], [0.6, 36.1], [-2.6, 37.4], [-5.4, 36], [-8.6, 38], [-11.4, 36.2], [-14.2, 37.6], [-16.4, 37]];
  return {
    name: 'Santa: stuck', size: 'woman-M', yarn: 'dk', colour: '#cf4034',
    picture: {
      ground: 'p',
      front: {
        size: [51, 54], ground: 'p',
        strands: [...left.strands, ...right.strands, ...both([{ id: 'wall', w: 4, path: [[-15.2, 39], [-15.2, 53.8]] }])],
        fills: [...left.fills, ...right.fills, { shape: { points: [...heap, ...drips] }, stitch: 'k' }, ...bricks],
        knobs: snow([[-7.6, 6], [-17, 23], [-12, 28.4], [15.6, 20], [11.6, 25.4], [16.6, 29.6], [-17, 31], [0, 15], [1.6, 4], [0, 28]]),
      },
      back: { size: [51, 54], ground: 'p', knobs: snow([[0, 8], [-8, 14], [8, 17], [-14, 24], [1, 25], [14, 28], [-7, 34], [7, 37], [-15, 42], [0, 45], [15, 46]]) },
      sleeve: { size: [35, 59], ground: 'p', knobs: snow([[0, 10], [-6, 16], [5, 22], [-5, 29], [6, 36], [-4.5, 43], [4, 50]]) },
    },
  };
};
