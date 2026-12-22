// How to knit a band of entrelac round the body. The method was proved stitch by stitch: see research/entrelac.md.

/** n = stitches in a block, blocks = blocks round the body, tiers = tiers of whole blocks (always odd), P = body stitches. */
export function entrelacLines({ n, blocks, tiers, twoColour }, P) {
  const total = blocks * n, rest = blocks - 1, less = P - total, pair = (t) => (twoColour ? ` in ${t % 2 ? 'the second colour' : 'the main colour'}` : '');
  const down = 'from the point down to the valley', up = 'from the valley up to the point';
  return [
    `Entrelac: ${blocks} blocks of ${n} stitches, ${tiers} ${tiers === 1 ? 'tier' : 'tiers'} of blocks.`,
    'Work back and forth over a few stitches at a time. “w&t” means wrap the next stitch and turn: slip it, bring the yarn round it, slip it back, then turn. When you come to a wrapped stitch later, work the wrap together with it.',
    `Set-up round: knit, working knit 2 together ${less} times spread evenly round: ${total} stitches. It has to be this many fewer, because a block is much wider than its stitches.`,
    `Triangles at the top${pair(0)}: *k2, w&t, p2, turn; k3, w&t, p3, turn; carry on, one more stitch each time, until you have worked k${n - 1}, w&t, p${n - 1}, turn; then k${n} and don’t turn. That’s one triangle. Repeat from * for ${blocks} triangles.`,
    `Tier 1${tiers > 1 ? ' and every odd tier' : ''}${pair(1)}. First block: with the right side still facing, pick up and knit ${n} along the free edge of the next piece, ${up}. Turn. **P${n - 1}, p2tog (the last stitch of the block with the next stitch of its neighbour), turn, k${n}, turn. Repeat from ** until you have worked p2tog ${n} times, ending after a p2tog. Don’t turn.`,
    `The other ${rest} blocks: with the wrong side still facing, pick up and purl ${n} along the next free edge, ${down}. Turn, k${n}, turn. **P${n - 1}, p2tog, turn, k${n}, turn. Repeat from ** until you have worked p2tog ${n} times, ending after a p2tog. Don’t turn.`,
    tiers > 1 && `Tier 2 and every even tier${pair(2)}. First block: with the wrong side still facing, pick up and purl ${n} along the next free edge, ${up}. Turn. **K${n - 1}, ssk (the last stitch of the block with the next stitch of its neighbour), turn, p${n}, turn. Repeat from ** until you have worked ssk ${n} times, ending after an ssk. Don’t turn.`,
    tiers > 1 && `The other ${rest} blocks: with the right side still facing, pick up and knit ${n} along the next free edge, ${down}. Turn, p${n}, turn. **K${n - 1}, ssk, turn, p${n}, turn. Repeat from ** until you have worked ssk ${n} times, ending after an ssk. Don’t turn.`,
    `Work ${tiers} ${tiers === 1 ? 'tier' : 'tiers'} in all. There are ${total} stitches after every tier.`,
    `Triangles at the bottom${pair(0)}. First triangle: with the wrong side still facing, pick up and purl ${n} along the next free edge, ${up}. Turn. K${n - 1}, ssk, turn, p${n - 1}, w&t. K${n - 2}, ssk, turn, p${n - 2}, w&t. Carry on, one fewer each time, to k1, ssk, turn, p1, w&t. Ssk. Don’t turn.`,
    `The other ${rest} triangles: with the right side still facing, pick up and knit ${n} along the next free edge, ${down}. Turn, p${n}, turn. Then work as for the first triangle from “K${n - 1}, ssk”.`,
    `You are back at the start of the round with ${total} stitches. Next round: knit, increasing ${less} evenly: ${P} stitches.`,
    twoColour && 'Carry the resting colour up the back of the first block of each tier, so you never need to cut it.',
  ].filter(Boolean);
}
