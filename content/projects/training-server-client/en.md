---
tagline: A Python socket exercise with a server, clients and a shared map
short: >-
  A 2020 learning exercise: a TCP server holds a small map, clients change it with text commands and a Pygame window
  keeps redrawing it.
---
## The exercise

Learning to make two programs talk over the network. The server holds a map of 5 by 5 cells, grass or void, and saves it
as JSON. One program types commands, another one shows the map.

## How it works

`server.py` listens on port 12800 and watches its connections with `select`, without one thread per client. Every message
is a piece of text: `/ping`, `/display`, `/dig 1 3`, `/fill all`, `/broadcast`. A separate thread can fill a random cell
every two seconds. `client_listner.py` asks for the map twice a second and draws it with Pygame.

## What the demo shows

The demo follows the rules of the code, flaws included.

- Send a command and follow the bytes there and back.
- Send `/broadcast`, then something else from another client: it first reads the message still in its buffer.
- Type `bonjour`: the server answers nothing and the client stays blocked.
- Type `/dig a b`: the server stops, because it does not check its arguments.

## Summary

TCP carries a stream of bytes, not messages: one `recv` does not have to match one send. To redo: delimit the messages, read
them continuously in a separate thread, and check them before use.
