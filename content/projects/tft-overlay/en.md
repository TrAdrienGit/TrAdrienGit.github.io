---
tagline: A helper on top of a strategy game, stopped at its foundations
short: >-
  A C++ attempt at an overlay for Teamfight Tactics: fetch compositions from a guide website, cut up a screenshot and draw a
  transparent window over the game. The project stopped before showing any advice.
---
## The problem

Following a composition during a game means switching from the game to a guide in the browser. The idea was to bring both
together: advice on top of the game, chosen from what the screen shows.

## How it works

At launch, the program compares the list of requested guides with the lists kept on disk. It only downloads the pages with
libcurl if the list changed, then extracts the compositions into a JSON file: units per phase, positioning, items,
synergies.

OpenCV then opens a saved screenshot and marks out the zones for gold, level, shop and synergies. Last, GLFW opens a
full-screen window, without borders, transparent and always on top, with a Dear ImGui interface. The Insert key lets the
mouse through to the game.

## Technical choices

The extraction reads the HTML one character at a time and looks for the class names of the website. It is direct to write and
fragile: a change in the page breaks it.

## In the demo

- Click a card of the shop, then press Insert: the overlay takes or releases the mouse.
- Show the zones cut at the coordinates written in the code.
- Change the list of guides and run again: the console says what is downloaded or computed again.

The game of the demo is invented. Its interface follows the coordinates of the program.

## Where it stands

Stopped at the foundations: fetching the guides, cutting up the screen and the transparent window are written, each on its own.
Reading what the areas contain, which was meant to connect them, is not written.
