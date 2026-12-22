# Drawing with cables

## Contents
- The page you draw on
- Lines (strands)
- Areas (fills)
- Bobbles
- Ready-made parts
- Making a picture read
- What the messages mean

## The page you draw on

A drawing covers one whole piece, seen as it is worn. Sizes are in cm: `x` runs from the middle (minus is left, plus is right), `y` runs down from the neckband. The ribbing is not included.

```js
export default ({ both, mirror, ring, tongue, rope, braid }) => ({
  name: 'Leaf jumper', size: 'woman-M', yarn: 'dk',
  picture: { ground: 'p', back: { size: [51, 54], ground: 'p', strands: [], fills: [], knobs: [] } },
});
```

A woman's M back is about 51 wide and 54 tall, and a long sleeve about 35 wide and 59 tall (its middle line runs down the outside of the arm). `--look` prints the true size and how much room there is. The top is narrow: it starts about 8 cm either side of the middle at `y: 0` and widens to the full width at the underarm, about `y: 20`. The bigger the drawing, the more detail it can hold: one stitch is about 0.45 cm across and one round about 0.33 cm in `dk`. For other sizes and yarns, run `--look` on a design whose back is just `{ size: [51, 54] }`: it prints the real size, how many stitches and rounds there are, and how big each one is. Then draw to that size.

**Only the middle three quarters shows from straight in front or behind**: about 19 cm each side of the middle on a woman's M. The rest turns round the side of the body. `--look` marks the limit with red dashed lines. Keep everything that matters inside them, and let plain ropes or background run past.

`ground: 'p'` (purl) makes raised lines stand out. Use it unless there is a reason not to.

## Lines (strands)

`{ id, path: [[x, y], ...], w, front, rope, sharp }`

- A strand is a raised cable, `w` stitches wide (2 is usual, 3 or 4 for bold outlines, 1 for whiskers).
- **It runs downwards only**: every point must be lower than the one before. To draw a closed shape, use two strands, one for each side, that start together at the top and end together at the bottom (`ring`, `tongue`).
- **It can't go flat.** At its steepest it moves about 1.4 cm sideways for each 1 cm down, and half that looks smoother. Lines that also cross others need more room: plan for 1 cm sideways for each 1 cm down. A wide, flat top comes from starting the two sides further apart, or from the edge of a fill.
- Curves are smooth unless `sharp: true`.
- Where two strands' paths cross, they cross as a cable. The one with the higher `front` goes on top. With equal numbers they take turns, over then under, which is what makes knots and weaves look woven.
- A strand can be 1 to 6 stitches wide. Two that cross can be 4 wide at most.
- The same strands can cross again only after 4 rounds or more (about 1.5 cm in `dk`), more for wide ones: as many rounds as there are stitches in the crossing. Leave at least 1 cm between lines that aren't meant to touch.
- `rope: 6` twists an even strand round itself every 6 rounds. It must be at least `w`. A minus number twists it the other way. Ropes only twist where they run nearly straight down and aren't about to cross something.
- To make a line fork, end it and start two new ones about 0.5 cm lower, side by side.
- Two strands that start together make a flat top as wide as both. For a sharp tip, start one about 1.4 cm lower than the other (`tongue` does this).
- To pass behind a filled shape, a strand has to stop at its edge and carry on at the other side. `behind(strands, shape)` does that.
- Curls and hooks that turn back up are two strands on each side of the turn, meeting at the bottom.

## Areas (fills)

`{ shape, stitch, puff }`, later ones on top of earlier ones. Strands are always on top of fills.

- `shape`: `{ ellipse: [x, y, rx, ry] }`, `{ points: [[x, y], ...] }`, `{ between: ['idLeft', 'idRight'] }` (fills between two strands, however they move) or `{ rows: [y1, y2] }`.
- `stitch`: `k` smooth, `p` bumpy, `moss`, `doubleMoss`, `garter`, `rib`, or your own tile such as `['kkp', 'pkk']` (rows from the top). Ribbing pulls fabric in and the size sums don't allow for it, so for big areas break the ribs with a plain round: `['kkpp', 'kkpp', 'kkpp', 'pppp']`. Knit, ribs and purl side by side read as light, middle and dark, which is enough to make things look solid.
- `between` covers only the heights where both strands exist.
- Example: `fills: [{ shape: { between: ['eye<', 'eye>'] }, stitch: 'p' }, { shape: { ellipse: [0, 20, 9, 12] }, stitch: 'k', puff: 0.12 }]`.
- `puff: 0.12` knits 12% more stitches inside than there is room for, so the area swells out like a cushion. Only for `k`, at least 6 stitches across, and best between 0.08 and 0.15. More than 0.2 ruckles. Eyes, bobbles and lines on top of the area stop the swelling on those rounds, so keep a good stretch without any.

**Knit on purl is the strongest contrast there is**: smooth areas look light and bumpy ones dark. Use solid knit for bold shapes. The other side of that: strands lying on a knit area almost vanish, so keep outlines on purl, or leave a gap of 1 cm of purl between an outline and the knit inside it.

## Bobbles

`knobs: [{ at: [x, y], size: 'big' | 'small' }]`. Good for eyes, bubbles, berries, stars. (Two ringed bobbles side by side on a chest will be read as something else. Put a solid pupil in eyes there.) Keep them 1.5 cm apart.

## Ready-made parts

These are handed to the design function, as in the example at the top. Their code is in `scripts/src/shapes.js`.

- `both(list)` gives a list plus its mirror image. Mirrored ids end in `'`.
These all give lists, and lists inside lists are fine: `strands: [rope(...), both([ring(...), ...])]`.

- `ring(id, [x, y, rx, ry], more)` is a closed outline. A cable can't go flat, so a round ring comes out a little pointed at the top and bottom, and one wider than it is tall comes out as a diamond. For a truly round shape, use a knit `ellipse` with a smaller purl one inside. Its sides are `id<` and `id>`, so `{ between: ['eye<', 'eye>'] }` fills it.
- `tongue(id, tip, left, right, { belly, lean })` is a flame, leaf or petal that starts at a sharp point and opens downwards.
- `behind(strands, shape, gap)` cuts away the parts that pass behind an `{ ellipse }` or `{ points }`. The lower pieces are called `id.2`, `id.3`; a fill `between` the first names follows them too.
- `rope(id, x, y1, y2, { w, every })` is a rope cable.
- `braid(id, x, y1, y2, { n, wide, tall })` is a plait (`n: 3`) or a basket weave (`n: 4` to `8`). `wide` is about `0.9 * n` when the strands touch; for `w: 3` strands use about `1.35 * n`; make it wider for an open lattice, and then make `tall` (cm for one full weave) bigger too. These sizes are for `dk`. In thicker yarn give your own: `wide` about `1.1 * n` and `tall` about `3.6 * n` in `aran`, `1.4 * n` and `4.4 * n` in `chunky`.

`more` can hold `w`, `front` and so on. A design file is ordinary JavaScript, so use loops and functions for repeats.

## Making a picture read

- Go big. A motif should fill at least half of the piece. Nothing smaller than 3 cm, or 8 stitches in thick yarn, will be recognised.
- Draw the outline first and get that right before adding anything inside.
- Use three depths: raised strands for outlines, knit areas for bodies, purl for holes and background.
- Leave empty purl round the main thing. If two parts run together, move them apart.
- Exact mirror symmetry looks designed; flames, hair and seaweed look alive when each one is a little different.
- Traditional cables and free drawing mix well: ropes at the sides frame a picture and make it look like a jumper rather than a poster.

## What the messages mean

`crossings` counts only places where one strand passes over another or a rope twists. A drawing full of slanting lines can have none and still be full of cable moves.

- `goes back up`: a strand's path rises. Split it into two.
- `no room to start`: a strand begins on top of another. Move its first point.
- `drawn off the knitting`: it is outside the fabric there, usually near the narrow top. Move it in, or start it lower.
- `ends up N cm from where it was drawn`: it moves sideways too fast, or other strands were in the way. Spread that part over more height, or space things out.
- `too close to the edge` or `raglan line`: the shaping needs the outer stitches there. Move the line nearer the middle, or end it sooner.
- `runs off the edge`: a sleeve gets narrower towards the cuff, and there was no room left for all the lines. End some sooner.
- `too wide to cross`: make both strands 4 stitches or narrower.
- `no room for the bobble`: it is on or beside a strand.
