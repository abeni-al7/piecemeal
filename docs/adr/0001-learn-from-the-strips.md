# 1. The strips teach the score

## Decision

How well two edges fit is learned from the inside of the strips of the same scan. There is no trained model and no reading of text.

## Why

A model trained on pages I can make would know my fonts and languages and would have to be downloaded. The inside of the strips has the same font, language, scanner and paper as the cuts, and 24 positions in each of 30 strips give about two million rows to count.

Comparing the pixels of the two edges directly was not tried for long: with a millimetre or a fraction of one missing, the strokes of a letter no longer touch, and equal rows of white are most of what is compared.

## What it costs

A page with very little print teaches little. Places where no letter crosses the cut cannot be decided by this at all, and a person has to read the words.
