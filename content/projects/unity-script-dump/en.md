---
tagline: Generating a house plan room by room, then checking that everything can be reached
short: >-
  Unity scripts gathered in a repository: a level generator that lays rooms on a grid, merges them, places walls and
  doors, then walks the plan from the entrance. Here "Dump" means this repository of scripts.
---
## What the repository holds

Three C# files: a generator, the record of one tile and the description of a room. There is no complete Unity project and
no prefab. "Dump" means that scripts were gathered there, nothing is extracted from a game.

## How it works

The `Start()` method chains about fifteen steps. The grid is cut into square blocks, each block gets a type, a few blocks
on the edge are destroyed, then neighbours of the same type merge. Walls are first noted as flags on each tile, and doors
replace them.

A walk then starts from the front door and marks the tiles that can be reached. If some are missing, a door is created and
the walk starts again.

## In the demo

- Follow the generation, step back or jump to any call of `Start()`.
- Change the seed and the size of the grid.
- Open the prepared cases: access fixed, endless generation, crash.
- Seeds do not give the same plans as Unity.

## Summary

A prototype. The check opens a door when tiles are cut off; the demo also shows the cases it misses. To redo: handle a missing entrance
door and non-square plans, then give the rooms an appearance.
