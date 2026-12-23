---
tagline: The server that keeps creatures shared between players honest
short: >-
  A Spring Boot and PostgreSQL backend for a Minecraft mod: creatures, presence, live trades and battles over REST and
  WebSocket. Every sensitive rule is checked again on the server and never left to the client.
---
## The problem

Phantasmon adds “Ghost” creatures to the Cobblemon mod, which players create, show and trade on any server. The client is a
mod, so it can be modified: it cannot be the source of truth. The backend is, and it depends on neither Minecraft nor a game
server.

## How it works

Players prove their Mojang session against a single-use challenge, then receive a JWT and a refresh token. REST handles
creatures, the PC and history. One WebSocket per player carries presence, Ghosts, trades and battles.

A live trade stays in memory while it is being negotiated. When both players are ready, a single transaction reads owners
and teams from the database again, swaps the two creatures and records the row. If anything differs, nothing is written.

## Technical choices

- One coarse lock guards the trade sessions: there are only a few at a time, so simplicity wins.
- Sensitive POSTs are idempotent: the key is reserved in the database before the action, in the same transaction.
- A presence with no heartbeat for 30 seconds is removed; a new connection replaces the old one without breaking the trade.
- PostgreSQL with typed columns and JSONB, 23 Flyway migrations, tests against a real database with Testcontainers.

The repository holds about 18,000 lines of Java, close to 60 REST routes and 260 tests.

## In the demo

- Click “I'm ready” on Aster's side: messages reach the server, the database changes, both clients are told.
- Try the hard cases: double confirmation, network cut, offering a creature that is not yours.
- Cut a client, then restore it before or after the expiry.
- Open the database, the message log and the API explorer.

The demo replays the rules in the browser. Players and creatures are made up.

## What I learned

The hard part is less the routes than the moments in between: a client that vanishes, two messages arriving together, a team
changed during a negotiation. Reading the database again at the last moment settles most of those cases.
