# Architecture

Everything runs in the browser. `core` has no dependencies and knows nothing about the page; `web` shows what it finds.

## The way of a scan

1. `find.ts` takes the colour of the card from the border of the scan, marks what differs from it, and fits a straight line to each long side of every patch, leaving out points that print or dust has moved. Each strip is then read upright out of the scan. One pixel is cut off at each long edge, as its colour is mixed with the card's.
2. `match.ts` first turns all strips the same way. Lines of print lie at the same heights in every strip of a page, so the ink along one strip is like that along another, or like it read backwards.
3. It then gives every pair of strips a score (below), and looks once more for strips that fit better upside down, which the first step cannot tell in a table.
4. `order.ts` looks for the row whose joins have the largest sum. It joins strips from the best pair down, moves parts of the row as long as that helps, and tries again from 40 other starts.
5. `mend.ts` says how far each join can be trusted and draws the page.

Strips without print are taken out after the first step, as nothing says where they belong.

## The score

No letters, languages or fonts are built in. The strips show how print behaves: two columns of pixels a few apart within a strip are neighbours for certain. Nine places beside each side of such a gap are looked at, which gives one of 512 patterns on each side, and the pairs of patterns are counted. How much more often a pair is seen than chance would make it gives the weight of that pair, as a logarithm. The score of two strips is the sum of the weights down the cut.

Two corrections turned out to matter. Equal rows that follow each other count less and less, because a ruled line beside a cut is one thing seen and not four hundred. And where one edge has no print on it, the score cannot be above zero, because otherwise the ends of all lines are joined to their beginnings.

The width of the missing paper is not asked for. Seven widths are tried, and the one at which strips find the best partners is used.

## Trust

A join is judged by what the whole page would lose without it: the row is put together again with that join forbidden, and the difference is its margin. If this ever gives a better row, the search had missed it, and the better one is used. The limits for "sure" and "likely" were set on one shredding of the test pages and checked on others. See the [measurements](MEASUREMENTS.md).

## The page

A worker holds the strips and every step taken, so undo is taking back one step. The page draws each strip once and only moves it afterwards, which is why strips can be seen sliding to their new places.
