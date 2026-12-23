---
tagline: Drawing a line cell by cell between two points of a grid
short: >-
  A 2020 learning exercise in C++ and OpenGL: two points are typed in, the program works out which cells to colour
  between them and shows them in a grid.
---
## The exercise

A screen is a grid of pixels: drawing a segment means choosing which ones to light. The program makes that choice at a
large scale, with 10 pixel cells in a window of 1276 by 715.

## How it works

The typed coordinates are truncated to integers. The number of steps is the larger of the two gaps, horizontal or vertical.
At each step the program takes a point between the centres of the two end cells, then keeps the cell that contains it. The
segment computed by OpenGL is drawn on top for comparison.

## In the demo

- Drag points A and B, or type their coordinates.
- Follow the computation point by point, with the enlargement and the table.
- Change the cell size: the bound announced by the program becomes wrong for most values.

## Summary

A first attempt, in a single file. The grid is walked pixel by pixel instead of cell by cell: far more squares are drawn than
needed.
