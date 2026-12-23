---
tagline: Running game nights on a Minecraft server that allows no server mods
short: >-
  A client add-on and its backend module for community events: live copies of areas, tournaments, trainers to challenge
  and a nine-player betrayal game. All the logic lives in the backend, Minecraft only displays it.
---
## The problem

The community server accepts no mods. There is no way to add a door, a timer or a vote to it. Events does without:
each player's mod draws what the game adds (fake blocks, clickable objects, screens), while a separate server holds the
state and applies the rules.

## What it does

- Mirror hubs: an area of the server copied live into the organiser's single-player world.
- Swiss and double-elimination tournaments.
- Non-player trainers, each with an AI level, a battle format and an ambiance.
- A betrayal game: puzzle rooms solved by three, then a secret vote, ally or betray.

## Technical choices

- The backend decides, the client displays. A vote, a role or a puzzle solution only goes to the players who are allowed
  to see it.
- The rules are pure functions, kept apart. Every draw starts from a seed: the same seed gives the same game, which makes
  testing possible.
- The server module plugs into the Phantasmon backend without changing it.

The repository holds about 87,000 lines of Java and 576 test methods. Tournaments and hubs have been validated in game.
The betrayal game is written and deployed, but has not been played with real people yet.

## In the demo

- A whole betrayal game with eight fake players: three rounds, then the final door.
- Three of the twenty room mechanisms: wiring, rotating tiles, code breaker.
- The "Game master" point of view, to see the roles, solutions and votes that players never receive.
