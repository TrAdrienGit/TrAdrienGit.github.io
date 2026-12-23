---
tagline: Building a terrain from a list of integers and sine arcs
short: >-
  A short Python script that generates coherent noise and plots it with Matplotlib. It was written for another need,
  with a starting sequence that loops and moves one notch at a time.
---
## What the script does

PerlinNoise is a small script: a single file, under two hundred lines. Despite its name, it does not use Ken Perlin's
gradient algorithm. It is value noise: a list of integers laid on a grid, with sine arcs between neighbouring points.

## How it works

The starting sequence holds about 2,000 integers between −5 and 5. Each one differs from the previous one by exactly 1, and
generation goes on until the end can be joined back to the start, so the list can loop without a step.

A one-dimensional profile joins those values every 20 units. Each extra octave tightens the grid (10, 5, then 20/6) and the
octaves are averaged with equal weight. The height of a point is the mean of a profile along x and a profile along y, read
4,213 steps further in the same list.

## In the demo

- Go from the grey map to the relief, then turn it.
- Click a point: both profiles show the grid, the values, the arcs and the mean.
- Change the seed, the amplitude, the spacing, the octaves or the extent.
- With seed 1000, amplitude 5 and one octave, the numbers are those of the script.

## Summary

A short script. The height adds two independent profiles, which leaves visible alignments in the relief. To
redo: an amplitude halved at each octave, and a real two-dimensional calculation.
