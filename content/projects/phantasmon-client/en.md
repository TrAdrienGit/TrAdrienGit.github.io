---
tagline: Create, store and trade creatures on a Minecraft server without touching that server
short: >-
  A client-only mod for Minecraft and Cobblemon: a 16-box PC, an editor, live trades and battles. The data lives in a
  separate backend, and only players who run the mod see the creatures.
---
## The problem

On a Cobblemon server you cannot freely choose the Pokémon in your team, and a player cannot install a server-side mod.
Phantasmon adds fully custom "Ghost" Pokémon without changing anything on the server: the mod only talks to its own
backend, over REST for data and one WebSocket for presence, trades and battles.

## How it works

The backend is the source of truth. Moving a creature means sending its destination: the server decides whether it is a
move or a swap. During a live trade, the screen only reflects the messages received, and any change of offer withdraws
both players' agreement. IVs and EVs are checked again on the server.

## Technical choices

The screens are drawn on a scaled 1600 × 900 canvas, with their own fields, lists and buttons: the game's widgets did not
render properly at that scale. Logic that does not need Minecraft (Showdown parsing, natures, Hidden Power, the state of a
trade) is kept apart from display and covered by JUnit. Rendering and the world are checked by hand, in game.

The repository holds about 36,000 lines of Java in 214 files, 26 of them test files, and 224 commits.

## In the demo

- Drag a creature from one slot to another, with a mouse, a finger or the keyboard: the request sent shows under the window.
- Search for a type, a move or a nature; the other creatures fade.
- In the editor, go over 510 EVs and save: the server refuses.
- In the trade, get ready and watch what the other player does.

The creatures, moves and players of the demo are made up.
