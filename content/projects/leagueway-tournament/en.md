---
tagline: The groundwork of a mod to run tournaments on a Minecraft server
short: >-
  The start of a Fabric mod: the model of a tournament and its players, the states it goes through and a service that
  manages them, with its first tests. Matches and brackets are not written yet.
---
## The project

A small project that stopped at its foundations. It sets out what a tournament needs to know before any match exists: a
name, an identifier, a state and a list of players.

## How it is built

- A Java model (`Tournament`, `TournamentPlayer`) and six states, from `CREATED` to `FINISHED` or `CANCELLED`.
- A single service, `TournamentService`, that creates, lists, registers and changes the state. Tournaments stay in memory.
- Two JUnit tests and an automatic build on GitHub.

There is no in-game command, interface or storage. Registration is only accepted in the `CREATED` state, and a change of
state is not checked: these are the first two points to revisit.

## In the demo

The demo reproduces the service as it is, error messages included.

- Register players, switch to "Registration open" and try again.
- Register the same person twice and read what the service answers.
- Create another tournament and replay the two tests of the repository.
