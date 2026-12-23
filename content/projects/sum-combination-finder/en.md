---
tagline: Find which numbers of a list add up to a given amount
short: >-
  A short Python script that takes a list of numbers and a target, then prints the first combination whose sum matches.
  The demo makes every try visible.
---
## The problem

You have a total and a list of amounts, and need to know which ones make it up. Nine amounts already give 512 possible
combinations, too many to try by hand.

## How it works

The script is a few dozen lines long and only uses the standard library. `itertools.combinations` produces every
combination, from the smallest to the largest. Each sum is rounded to two decimals before it is compared with the target,
so that floating point leftovers do not hide a result. The first combination that fits is printed and the script stops.

The method is the most direct one: build everything, then try everything. The number of combinations doubles with each
number added, which suits a short list and not a long one.

## In the demo

- The search starts by itself: the rods add up towards the target.
- Change an amount or the target, then run it again.
- "One try" moves forward one combination at a time.
- The map shows the sum of every combination, in the order it is tried. A click brings one back.

## Summary

A small tool. Long lists would call for combinations produced on the fly, and for dropping early the sums that already exceed
the target.
