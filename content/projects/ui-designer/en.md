---
tagline: Draw an interface with the mouse, get a single HTML file
short: >-
  A desktop application to lay out web pages and game interfaces the way you would in an image editor. It generates a
  self-contained HTML file as you draw, readable by a person as well as by an AI.
---
## Why

Describing an interface to an AI in words is slow and vague. Drawing it takes two minutes. UI Designer turns the drawing into a
single HTML file, with a header that explains the layout and the tree of elements.

## How it is built

The application is written in TypeScript, without any interface framework, and split into layers:

- **domain**: a document is an immutable tree of elements, so undoing means going back to the previous tree;
- **application**: the editor, a 200-step history, saving;
- **infrastructure**: Electron, files, HTML export, logs;
- **presentation**: the canvas, the panels, the drawing tools.

The interface only knows the system through a typed contract. That is what makes it possible to run it here.

## In the demo

This is the application itself, not an imitation: only the Electron side is replaced by what a browser offers.

- Click an element, move it, resize it; it snaps to the grid.
- Pick a tool on the left and draw a box, a button or a list.
- Open "Aperçu" to try the page, then "Code" to read the generated HTML.
- Undo with Ctrl + Z, export with the arrow-shaped icon.

The interface is in French and is meant for a large screen.

## What I learned

Keeping the domain apart from the display from day one paid off twice: geometry and export rules are tested without a window,
and the browser version on this page took a single file.
