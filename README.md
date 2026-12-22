# Knitting designer

Describe a jumper to Claude and get a hand-knitting pattern for it. The picture is made of raised cables and stitch textures, all in one colour.

![Six jumpers made with it](pictures/six-jumpers.jpg)

You get one web page with the jumper in 3D, the full written pattern and a chart to print. It works offline.

## Free patterns

**[See all twelve patterns](patterns/README.md)**, including three Santas, a flaming skull and an octopus. You don't need Claude for these: each has the written pattern and a download with the chart.

## Install it

It runs on your own computer or in your own Claude account. There is no server, no sign-up and no key, and it sends nothing anywhere by itself. You do need a Claude account.

**In the Claude app.** Download [jumper-designer.zip](https://github.com/FenwickTutoring/knitting-designer/raw/main/jumper-designer.zip). Don't unzip it (Safari may do that by itself: if so, use another browser). In Claude, open **Customize**, then **Skills**, then **+**, then **Upload a skill**, and choose the zip. (In newer versions look for **Plugins**, then **Add**, then **Upload**.) Code execution must be switched on in **Settings**, under **Capabilities**.

**In Claude Code.** You need Node 18 or newer. Type these two lines in Claude Code:

```
/plugin marketplace add FenwickTutoring/knitting-designer
/plugin install knitting-designer@knitting
```

## Use it

Just ask. For example:

> Design a jumper with an owl on the front, made of cables. Size women's L, aran wool.

> Here's a photo of our dog. Can you put him on the back of a child's jumper, age 6?

Claude draws it, looks at its own drawing, improves it, and then writes the pattern. Ask for changes until you like it.

## Will it work when I knit it?

**Checked by computer, for every pattern:**
- A second program reads the finished words and follows them stitch by stitch, as a knitter would. Every stitch count has to agree.
- The words, the chart and the 3D jumper have to hold the same stitches.
- No cable is wider than 8 stitches, and there is always a plain round between two cable rounds.

If any of that fails, no pattern is written.

**Not checked:** nobody has knitted these jumpers. Everyone knits at their own tension, and cables pull knitting in by an amount that depends on your hands and your yarn. So every pattern starts with a small practice square: a piece of the real picture, then a plain strip. Knit it, wash it, and tell Claude its three measurements and its code. The whole pattern is then worked out again to fit your knitting. **Please don't skip it.**

## What it can't do

Only seamless raglan jumpers knitted from the neck down, in one colour, with a crew neck, short turtle, folded turtleneck, funnel, cowl or boat neck. No cardigans, hoods, V-necks, colourwork or crochet yet.

## Licence

MIT: use it, change it, share it. Patterns you make with it are yours. The 3D view uses three.js, which is also MIT licensed.
