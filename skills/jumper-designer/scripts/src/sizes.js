// Body sizes (cm) and yarns. From published size tables; a few are estimates, marked below.
// Chest, upper arm, armhole, sleeve: Craft Yarn Council. Women's neck and wrist: Ysolda Teague's chart.
// Men's neck: US national standard. Men's and children's wrists, all children's necks: estimates.
//   neck    around the neck itself (used for the mannequin)
//   opening relaxed length of a crew-neck edge; children's are relatively bigger so heads fit
//   toHip   underarm to hem for a hip-length jumper
const columns = ['id', 'label', 'chest', 'neck', 'opening', 'upperArm', 'wrist', 'armhole', 'sleeve', 'backLength', 'toHip', 'head'];
const rows = [
  ['baby-6m', '6 months', 43, 23, 30, 15.5, 12, 9, 16.5, 17.5, 15, 43],
  ['baby-12m', '12 months', 45.5, 24, 31, 16.5, 12.5, 9.5, 19, 19, 16.5, 45],
  ['child-2', '2 years', 53, 25, 33, 17.5, 13, 10.5, 21.5, 21.5, 19, 48],
  ['child-4', '4 years', 58.5, 26, 34.5, 19, 13.5, 12, 26.5, 24, 22, 50],
  ['child-6', '6 years', 63.5, 27, 36, 20.5, 14, 12.5, 29, 26.5, 25, 51],
  ['child-8', '8 years', 67, 28, 37, 21.5, 14.5, 14, 31.5, 31.5, 28, 52],
  ['child-10', '10 years', 71, 29, 38, 22, 15, 15.5, 34.5, 35.5, 31, 53],
  ['child-12', '12 years', 76, 30.5, 39.5, 23, 15, 16.5, 38, 38, 34, 54],
  ['child-14', '14 years', 80, 32, 40.5, 23.5, 15.5, 17.5, 40.5, 39.5, 35, 55],
  ['woman-XS', 'Women XS', 73.5, 32.5, 39, 25, 13.5, 16, 42, 42, 38, 55],
  ['woman-S', 'Women S', 83.5, 34.5, 41, 26, 14, 17, 43, 43, 38, 56],
  ['woman-M', 'Women M', 94, 37.3, 43.5, 28, 15, 18, 43, 43.5, 38, 56],
  ['woman-L', 'Women L', 104, 39.8, 46, 30.5, 16, 19.5, 44.5, 44.5, 37.5, 57],
  ['woman-XL', 'Women XL', 114, 42.3, 48.5, 34.5, 17, 21, 44.5, 45, 36.5, 57],
  ['woman-2X', 'Women 2X', 124.5, 45, 51, 39.5, 17.8, 22, 45.5, 45.5, 36, 58],
  ['woman-3X', 'Women 3X', 134.5, 47.5, 53, 43, 18.8, 23.5, 45.5, 45.5, 35, 58],
  ['woman-4X', 'Women 4X', 144.5, 50, 55, 47, 19.8, 25, 47, 47, 35, 58],
  ['woman-5X', 'Women 5X', 155, 52.5, 57, 49.5, 20.7, 26, 47, 47, 34, 58],
  ['man-S', 'Men S', 89, 36.5, 45, 30.5, 16.5, 22, 45.5, 44, 36, 58],
  ['man-M', 'Men M', 99, 38.8, 47, 33, 17.5, 23.5, 47, 46, 39, 59],
  ['man-L', 'Men L', 109, 41.3, 49, 38, 18.5, 25, 49.5, 47, 40, 59],
  ['man-XL', 'Men XL', 119, 43.8, 51, 39.5, 19, 26, 50.5, 48, 42, 60],
  ['man-2X', 'Men 2X', 129.5, 46, 53, 42, 19.5, 28, 52, 49, 42, 60],
  ['man-3X', 'Men 3X', 139.5, 48, 55, 44.5, 20, 29, 52, 50, 42, 60],
];
export const sizes = rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i]])));
export const sizeById = (id) => sizes.find((s) => s.id === id) || sizes.find((s) => s.id === 'woman-M');

/** Closest size in a group ('woman', 'man', 'child') for a chest measurement. */
export const nearestSize = (group, chest) =>
  sizes.filter((s) => s.id.startsWith(group)).reduce((a, b) => (Math.abs(b.chest - chest) < Math.abs(a.chest - chest) ? b : a));

// sts = typical stitches per 10 cm on the typical needle. needles = usual range (mm).
export const yarns = {
  '4ply': { name: '4 ply (fingering)', sts: 28, needle: 3.25, needles: [2.25, 4], metresPer50g: 200 },
  sport: { name: '5 ply (sport)', sts: 24, needle: 3.75, needles: [3.25, 4], metresPer50g: 150 },
  dk: { name: 'DK (light worsted)', sts: 22, needle: 4, needles: [3.5, 4.5], metresPer50g: 115 },
  aran: { name: 'Aran (worsted)', sts: 18, needle: 5, needles: [4.5, 5.5], metresPer50g: 85 },
  chunky: { name: 'Chunky (bulky)', sts: 14, needle: 6.5, needles: [5.5, 8], metresPer50g: 60 },
  'super-chunky': { name: 'Super chunky', sts: 9, needle: 10, needles: [7, 12.75], metresPer50g: 35 },
};
export const needleSizes = [2.25, 2.75, 3, 3.25, 3.5, 3.75, 4, 4.5, 5, 5.5, 6, 6.5, 7, 8, 9, 10, 12, 15];
export const usNeedles = { 2.25: '1', 2.75: '2', 3: '2½', 3.25: '3', 3.5: '4', 3.75: '5', 4: '6', 4.5: '7', 5: '8', 5.5: '9', 6: '10', 6.5: '10½', 7: '10¾', 8: '11', 9: '13', 10: '15', 15: '19' };
/** The size normally used for ribbing: one step or so smaller. */
export const ribNeedle = (n) => needleSizes.filter((s) => s <= n - 0.5 && s <= n * 0.92).at(-1) || needleSizes[0];
/** Which yarn it probably is, going by the needle size. */
export const yarnForNeedle = (n) => Object.entries(yarns).reduce((a, b) => (Math.abs(b[1].needle - n) < Math.abs(a[1].needle - n) ? b : a))[0];
