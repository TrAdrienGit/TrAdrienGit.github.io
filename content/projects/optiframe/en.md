---
tagline: Compare two Warframe weapon setups before trying them in game
short: >-
  A C++ program fetches and files the public data of the game Warframe, and a Python script computes the damage per second
  of a setup, step by step, so two of them can be compared.
---
## The problem

In Warframe, the damage of a weapon depends on many multipliers: mods, critical hits, enemy weaknesses, temporary buffs,
status effects. Choosing between two setups by feel is unreliable.

## How it works

The C++ part downloads the index of the game's public export, decompresses it (LZMA), fetches four JSON manifests with
`cpr`, cleans them, then writes one file per weapon, warframe, upgrade and arcane, filed by category. Classes then read
those files back.

The Python part does the calculation. It splits damage into sixteenths of the base, as the game does, applies the
multipliers one by one, adds damage over time and derives damage per second, with and without reloading. The two parts are
not connected yet: the script reads values typed by hand.

## In the demo

- Change the figures of setup A or B: damage per second and every step follow.
- Switch target, buffs or the way critical hits are computed.
- Look at how each damage type is cut into sixteenths.
- The "Data filing" tab replays the sorting done by the C++ program.

The calculation is ported from the script and checked against its results. Weapons, targets and buff names are invented.

## Summary

An unfinished project, picked up now and then. Next steps: correct the armour formula and the weight of status effects, write
tests, then feed the calculation with the downloaded data.
