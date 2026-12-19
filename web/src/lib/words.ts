import type { Trust } from '@piecemeal/core'
import type { Trouble } from './usePage.ts'

/** Joins that a person should look at. */
export const isOpen = (t: Trust) => t !== 'sure' && t !== 'said'

export const JOIN: Record<Trust, { name: string; why: string }> = {
  said: { name: 'You said so', why: 'These two stay together, whatever else moves.' },
  sure: { name: 'Sure', why: 'The print runs on across the cut, and no other order of the page comes close.' },
  likely: { name: 'Likely', why: 'The print runs on across the cut. Another order is possible and fits somewhat less well, so read the words across the cut.' },
  guess: { name: 'A guess', why: 'Other strips would fit here nearly as well. Look whether letters and lines run on across the cut.' },
  blank: { name: 'Cannot be told', why: 'One of the two edges has nothing printed on it, so any blank edge would fit here. Read the words on both sides.' },
  break: { name: 'They do not fit', why: 'The print stops at the cut. A strip may be missing here, or another page begins.' },
}

export const TROUBLE: Record<Trouble, string> = {
  unreadable: 'This file could not be read as a picture. Use a JPEG, PNG or WebP.',
  none: 'No strips were found. Lay them side by side on card of a strong colour, so that they do not touch, and leave a border of card all round.',
  few: 'Fewer than two strips with print on them were found, so there is nothing to put in order.',
  example: 'The example could not be loaded. Check the connection and try again.',
  broken: 'This page was too much for the browser. Try a smaller scan, or fewer strips at once.',
}

export const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
