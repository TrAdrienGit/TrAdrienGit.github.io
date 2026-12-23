---
tagline: Generating terrain in chunks around players, with biomes and stacked cubes
short: >-
  Two Luau scripts gathered in a repository: terrain generation in blocks of 20 by 20 around players, and a biome spread
  that was set aside. Here "Dump" means this repository of scripts.
---
## What the repository holds

Two files, without the rest of the game: no client, no models, no interface. "Dump" means that scripts were gathered
there, nothing is extracted from a game.

## How it works

Every 121 frames, the server reads each player's position and creates the missing chunks within a radius of six, inside a
border of 100. Each column gets a biome, from three sines per axis and a Perlin noise copied into the file, then a stack of
cubes whose height follows other sines multiplied by that noise.

## In the demo

- Move the player: chunks arrive on the next run, and the current chunk is shown in blocks.
- Go to the border of the world.
- Switch to the spread that was set aside and run the loop: some columns stay blank.
- Seed 0 is the one in the script, but the numbers drawn are not those of Roblox.

## Summary

A prototype: generation by chunks is complete, while the biome spread stayed an experiment, shown as it is in the demo. To redo:
finish that spread or remove it, and move the settings to a separate file.
