---
tagline: Track your progress in League of Legends, game after game
short: >-
  A dashboard that fetches a player's games from the Riot Games API, stores them and shows what is really improving:
  participation, minions, vision, deaths.
---
## The problem

The game shows the figures of a match, then forgets them. It is hard to tell whether you play better than a month ago.
Level.Up keeps every game and plots how four indicators evolve, with a trend line.

## How it works

You enter a name and a region. The PHP server queries the Riot Games API, then stores the player and their games in MySQL.
An update asks for the list of the last ten games and only fetches the details of the missing ones: the API limits the number
of calls, so nothing is requested twice.

Averages are recalculated for every filter (ranked games, champion), and the full history can be exported as CSV.

## In the demo

- Type any name: a made-up history appears, always the same for a given name.
- "Update" replays the real sequence of calls, shown under the curve.
- Hover the curve or the list: each one highlights the other. Arrow keys work too.
- "Export" downloads a real CSV file.

## What I learned

This is my oldest project still online, worked on between 2020 and 2023. It taught me to deal with an API that has its own
rules, and to keep the external call, the database and the calculation apart. Today I would use prepared statements and a single
games table instead of one table per player.
