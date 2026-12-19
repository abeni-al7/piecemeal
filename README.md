# Piecemeal

Somebody put the wrong letter through the shredder. Piecemeal takes a scan of the strips, puts them back in order, and says which joins it is not sure of.

Live: https://piecemeal-strips.vercel.app

![Piecemeal demo](docs/media/piecemeal-demo.gif)

## What it does

- Finds the strips on a scan, however they lie: in any order, askew, upside down.
- Puts them in order by how print runs on across the cuts. It knows no letters and no language. It learns how print behaves from the inside of the strips themselves.
- Marks each join as sure, likely or a guess, and opens the first doubtful one close up.
- Takes your word. Say that two strips do not belong together, or choose the one that does from four others, and the rest moves to suit. In the demo, two answers repair the last wrong strips.
- Saves the page as a picture.

Nothing is uploaded. There is no server and no trained model.

## How well it works

I shredded seven printed pages with a program, into 24, 30 and 36 strips, with about 0.1 or 0.25 mm of paper lost at each cut and another pixel at each blurred edge, and counted the joins that were right. The limits had been set on other shreddings of the same pages.

| Page | Joins right |
|---|---|
| A letter | 144 of 144 (100%) |
| A report | 144 of 144 (100%) |
| Two columns | 140 of 144 (97%) |
| A typed page | 125 of 144 (86%) |
| Half a page of text | 125 of 142 (88%) |
| A letter with a table (the example) | 121 of 146 (82%) |
| Nothing but a table | 83 of 144 (57%) |

Of the 755 joins it called sure, 6 were wrong. Of the 253 it asked to have checked, 120 were.

All measurements, and how to repeat them, are in [docs/MEASUREMENTS.md](docs/MEASUREMENTS.md).

## Limits

I have not yet tried it on paper from a real shredder. Real strips curl, fray and are cut a little crooked, and I expect worse results from them. Pages with a lot of table and little text go wrong often, because the same lines cross every strip. Small cross-cut pieces do not work at all. The strips need card of a strong colour under them.

## Run it

```
npm install
npm run dev
npm test
```

Node 22.18 or newer.

## Documentation

- [Specification](docs/SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- Decisions: [the strips teach the score](docs/adr/0001-learn-from-the-strips.md), [a person has the last word](docs/adr/0002-a-person-has-the-last-word.md)
- [Design](web/DESIGN.md)
