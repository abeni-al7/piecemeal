# Measurements

`core/conformance/pages.mjs` prints six pages from the texts of my other projects, in serif, sans serif and typewriter fonts, at 300 dpi. The seventh is the example letter, at 250 dpi. `core/conformance/measure.ts` shreds each of them with a program, lays the strips on blue card in a wrong order, up to two degrees askew and half of them upside down, adds the grain of a scanner, and counts the joins that come out right. Strips without print are left out of the count.

These are the results of 42 shreddings, with 1 or 3 pixels lost at each cut. Both losses are added up here: 452 of 504 joins were right with the smaller and 430 of 504 with the larger.

| Page | 24 strips | 30 strips | 36 strips |
|---|---|---|---|
| A letter | 38 of 38 | 48 of 48 | 58 of 58 |
| A report | 38 of 38 | 48 of 48 | 58 of 58 |
| Two columns | 36 of 38 | 48 of 48 | 56 of 58 |
| A typed page | 31 of 38 | 48 of 48 | 46 of 58 |
| Half a page of text | 38 of 38 | 42 of 48 | 45 of 56 |
| A letter with a table (the example) | 34 of 38 | 41 of 50 | 46 of 58 |
| Nothing but a table | 28 of 38 | 21 of 48 | 34 of 58 |

Altogether 882 of 1008. 22 strips stayed upside down, all of them in the page that is nothing but a table.

## Trust

| Called | Right | Wrong |
|---|---|---|
| sure | 749 | 6 |
| guess | 55 | 73 |
| likely | 61 | 16 |
| blank | 14 | 26 |
| break | 3 | 5 |

The limits between these were set on shreddings with other seeds. The pages were the same, and so was the choice of the nine places that are compared, so the numbers for pages like these are fair and those for other pages may be lower.

## Time

Between 3 and 13 seconds for a page, on a laptop that was busy with other work.

## Not measured

Paper. No page from a real shredder has been tried. The program's cuts are straight, its strips are flat, and nothing is missing but the width of the cut.

## To repeat it

```
node core/conformance/pages.mjs <folder>
FROM=60 node core/conformance/measure.ts <folder> 24,30,36
```

`pages.mjs` reads the texts of the other projects in the repository this one came from, and needs Chromium and pdftoppm. `measure.ts` takes any folder of `.ppm` pages. `web/scripts/example.mjs <file>` saves the example letter as one.
