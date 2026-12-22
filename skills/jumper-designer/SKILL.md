---
name: jumper-designer
description: Designs hand-knitted jumpers (sweaters) from a description, a photo or a sketch. Draws the picture in raised cables and stitch textures in one colour, then writes a full knitting pattern for a given size and yarn, checks every stitch, and makes a 3D model and chart. Use when someone wants a knitting pattern, a cable design, a jumper, sweater or pullover with a motif, or wants to adjust a pattern to their tension or swatch.
---

# Jumper designer

You design; the scripts do the stitch arithmetic. Never write knitting instructions, stitch counts or charts yourself, and never edit the ones the script writes: change the design and run it again. That is what keeps the pattern knittable.

It makes one kind of garment: a seamless jumper knitted in the round from the neck down, with raglan sleeves and a round neck, in one colour. Pictures are drawn in raised lines (cables), areas of knit against purl, gently swollen areas and bobbles. If someone asks for a cardigan, hood, V-neck, colourwork, stripes in two colours or crochet, say in one sentence that this tool can't do that, offer the nearest thing it can do, and carry on with the rest. For stripes, that is bands of smooth and bumpy knitting (`rows` fills). For a hood, it is a high neck. Pale, bright or mid colours are fine. Very dark ones hide the cables.

Everything runs with Node 18 or newer. There is nothing to install and nothing is sent anywhere. If `node --version` fails, tell the user they need Node from nodejs.org, and stop.

## Steps

1. **Find out** the size (or chest measurement), the yarn, and what the picture should be. Ask only for what is missing, in one message. If they don't mind, use size `woman-M` and yarn `dk`, and say so.
2. **Plan the picture** in one or two sentences before drawing: what it is, where it sits (back, front or both), and what each part is made of. Read [references/drawing.md](references/drawing.md) for the drawing format and what cables can and can't do.
3. **Write the design** as a `.mjs` file in the user's folder. [examples/](examples/) has six finished ones. Open the nearest: `tree-of-knots` (weaves, leaves), `tumbling-blocks` (geometry shaded with textures), `tangle` (traditional cables made of separate strands), `flaming-skull` (bold solid shapes), `fish-in-seaweed` (an animal, plants), `octopus` (long tapering arms).
4. **Look at it:**
   `node "${CLAUDE_SKILL_DIR}/scripts/app/knit.mjs" my-design.mjs --look`
   If that path wasn't filled in, use the folder this file is in. Then open the PNG it names and look at it as a stranger would. Can you tell what it is without being told? Fix every line starting `MUST FIX`. Read each `Note`.
5. **Improve and repeat step 4** until it reads clearly. Expect 4 to 10 rounds; the first drawing is never good enough. Bigger shapes, fewer lines and more empty space around them nearly always help.
6. **Make the pattern:** run it again without `--look`, with `--out some-folder`. It refuses to write a pattern that has mistakes in it. If it prints `PATTERN ERROR`, change the design slightly, and tell the user if it won't go away.
7. **Hand over** `jumper.html` (3D jumper, pattern and chart in one page that works offline) and `pattern.txt`. Show the PNG too.

## What to tell the user

Always say these, in plain words:
- The stitches have been checked by computer: every count adds up, and the words, chart and 3D model match. Nobody has knitted it.
- Knit the practice square first. Their tension, and how far their cables pull in, are estimates until then. After washing and drying it, they send you three measurements in cm (width across the cables, height up to the scrap of yarn they tied on where the plain part begins, width of the plain part) and the four-letter code printed with it.
- Never call a pattern "tested" or "proven".

When they send the measurements, add `swatch: { width, height, plain, code }` to the design, **change nothing else**, and run it again. The whole pattern is worked out afresh for their knitting. Don't add `sts` or `rows` as well: the plain part already gives their tension. The code belongs to one exact design, so if the drawing, size or yarn changes afterwards, the tool refuses the old square. Then take `swatch` out, and they knit the new square.

## Design settings

Only `picture` is required. Unknown settings are refused, with a list of the right ones.

| Setting | Values |
|---|---|
| `name` | title of the pattern |
| `size` | `baby-6m` `baby-12m` `child-2` `-4` `-6` `-8` `-10` `-12` `-14`, `woman-XS` `-S` `-M` `-L` `-XL` `-2X` to `-5X`, `man-S` `-M` `-L` `-XL` `-2X` `-3X` |
| `measurements` | to replace parts of the size, in cm: `{ chest, upperArm, wrist, sleeve, armhole, toHip }` |
| `yarn` | `4ply` `sport` `dk` `aran` `chunky` `super-chunky`. Finer yarn means more stitches, so more detail |
| `needle`, `sts`, `rows` | needle in mm; tension to 10 cm in plain knitting, if they already know it before the practice square is printed |
| `ease` | cm of room beyond the chest (8 is usual) |
| `neck` / `length` / `sleeve` | `crew` `high` (short turtle) `turtle` (long, folded over) `funnel` `cowl` `wide` (boat) / `cropped` `hip` `tunic` / `short` `elbow` `three-quarter` `long` |
| `bodyCm`, `sleeveCm`, `rib` | exact lengths from the underarm; `1x1` or `2x2` |
| `colour` | for the pictures only, such as `#d8c9ae`. Pale colours show cables best |
| `picture` | `{ back, front, sleeve, ground }`: drawings, any can be left out. `ground` (`p` or `k`) is for pieces without one |
| `swatch` | `{ width, height, plain, code }` from the washed practice square, such as `{ width: 14.5, height: 13.3, plain: 15.5, code: 'KTRW' }` |

A design usually carries over to other sizes in the same yarn, because the drawing is stretched to fit. Look at it again after any change. It often doesn't carry over to thick yarn or a small child: a 6-year-old's back in chunky has about 50 stitches and 69 rounds, against 114 and 161 for a woman's M in `dk`. Draw a new, simpler picture for those, with one bold shape.
