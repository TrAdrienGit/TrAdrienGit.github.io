---
tagline: Staging Cobblemon battles with a camera, intros and ambiances
short: >-
  A client-side Fabric mod for Minecraft: it films Cobblemon battles, plays intros, redraws the moves and changes the scenery.
  It works on any Cobblemon server.
---
## The problem

A Cobblemon battle is watched through the player's eyes, behind a screen of buttons. Battle Showtime films it like a match
and asks nothing of the server: other players install nothing and the battle keeps its usual pace.

## How it works

The mod reads Cobblemon's battle packets through mixins. From them it knows who attacks whom, and the camera chains its
shots: waiting shots around the field, one behind the attacker, then a cut to the target on the hit. Before a shot starts,
it is sampled over its whole length; if a block hides the subject, another variant is picked. The eye and the point it looks
at are damped by springs.

Ambiances, stadiums, intros and moves are described by data (JSON) that a resource pack can extend. A public API lets another
mod provide its own stage.

## Technical choices

- 884 redrawn moves, 181 of them by hand. The others are composed from each move's own data (type, category, projectile,
  sound wave), so that nothing depends on assets from the games.
- Java 21, Fabric mixins and four screen effects in GLSL.
- About 44,000 lines of Java. The JUnit tests (90) cover pure logic; rendering is checked in game.

## In the demo

The demo rebuilds the principle in the browser, with invented creatures.

- The intro plays on opening: eyes meet, challenge, then both send-outs.
- The strip shows the coming shots, with their cuts and blends. A move interrupts the planned sequence.
- Five ambiances take the colours and particles of their data files.
- The free camera follows the mouse, a finger or the keyboard.
