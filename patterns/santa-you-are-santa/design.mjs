// Santa 3, "You're Santa": your own head is Santa's. The beard falls from the neckband over his coat, buttons, belt and buckle.
const width = (y) => (y < 17 ? 10.4 + 2.8 * Math.sin((Math.PI / 2) * Math.max(0, y - 10.6) / 6.4) : 13.2 * Math.max(0, 1 - ((y - 17) / 18.5) ** 1.6) + 0.5);
function hair(k, place, top, end) {
  const path = [];
  for (let y = top; y <= end; y += 1.1) path.push([place * width(y) + 0.4 * Math.sin(y * 0.8 + k * 0.6) * Math.min(1, (y - top) / 3), y]);
  return { id: `hair${k}`, w: place === 1 ? 4 : 3, path };
}
export default ({ both, rope }) => {
  const top = [[0.9, 1], [4, 2.4], [7, 4.6], [9.2, 7.2], [10, 9.6]], low = [[0.6, 4.6], [2.2, 6.4], [4.4, 7.9], [6.8, 9], [8.6, 10]]; // the moustache, right under the neckband
  const belt = [37.2, 43.4], box = (x, a, b) => [[-x, a], [x, a], [x, b], [-x, b]];
  const hem = Array.from({ length: 19 }, (_, i) => rope(`hem${i}`, (i - 9) * 2.25, 47.8, 51.8, { w: 4, every: i % 2 ? 6 : -6 })).flat();
  return {
    name: "Santa: you're Santa", size: 'woman-M', yarn: 'dk', colour: '#cf4034',
    picture: {
      ground: 'p',
      front: {
        size: [51, 54], ground: 'p',
        strands: [
          ...both([{ id: 'top', w: 4, front: 9, path: top }, { id: 'low', w: 3, front: 9, path: low }, hair(5, 1, 11, 33.4), hair(4, 0.8, 13.4, 28.6), hair(3, 0.6, 12.4, 23), hair(2, 0.4, 11, 28.6), hair(1, 0.2, 9.4, 23)]), hair(0, 0, 7.4, 34.4),
          ...both([{ id: 'buckle', w: 4, path: [[-5.6, 36], [-5.6, 45]] }]), { id: 'pin', w: 3, path: [[0, 37.4], [0, 43]] }, ...hem,
        ],
        fills: [
          { shape: { rows: belt }, stitch: 'k' }, { shape: { points: box(7.3, 35, 46) }, stitch: 'p' }, // a dark gap round the buckle
          { shape: { points: box(5.9, 36, 45) }, stitch: 'k' }, { shape: { points: box(3.6, 37.4, 43.2) }, stitch: 'p' },
          ...both([{ shape: { points: [[0, 1], ...top, ...[...low].reverse(), [0, 4]] }, stitch: 'k' }]),
        ],
        knobs: [[-15.4, 20], [-15, 28.6], [15.4, 20], [15, 28.6]].map((at) => ({ at, size: 'big' })),
      },
      back: { size: [51, 54], ground: 'p', strands: hem, fills: [{ shape: { rows: belt }, stitch: 'k' }] },
      sleeve: { size: [35, 59], ground: 'p', strands: Array.from({ length: 9 }, (_, i) => rope(`cuff${i}`, (i - 4) * 2.1, 53, 58.6, { w: 4, every: 6 })).flat() },
    },
  };
};
