---
tagline: See which TFT augments carry top players to the top
short: >-
  A small C# program that walks the leaderboard of a Teamfight Tactics statistics site, reads the latest games of the best
  players and writes the average placement of each augment to a CSV file.
---
## The problem

Teamfight Tactics players pick augments during a game. Seeing which ones finish best among top players meant opening
profiles one by one on tactics.tools.

## How it works

The program asks for a region, a number of players (500 at most) and a number of games per player (50 at most). It does not
read the table on screen: each page carries its data as JSON inside a `__NEXT_DATA__` tag. The program cuts the page around
that tag, walks the JSON with `System.Text.Json`, keeps the identifier, patch, placement and augments of each game, then
averages the placement per augment and writes a semicolon separated file for a spreadsheet.

An incomplete game is dropped without stopping the rest. The reading does depend on the exact shape of the page, though:
once the site changes it, the program reads nothing.

## In the demo

- Run the reading, or move one element at a time: what is being read lights up in the page.
- Show the page source to see what the program really reads.
- Change the page and run again: each change reproduces a different failure of the code.
- Sort the result and download the CSV.

The page and the players are invented: the demo contacts no website.

## Summary

A short script, made in August 2023. Pulling data out of a page works quickly, but rests on a format that can change without
notice. First useful additions: more precise error messages, and tests on saved pages.
