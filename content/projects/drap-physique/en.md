---
tagline: Cloth simulated in C++ that falls, folds and can be grabbed with the mouse
short: >-
  A real-time cloth simulation written in C++ with OpenGL: a mesh of points and springs, moved by Verlet integration,
  that falls on objects, catches the wind and is driven from a command console.
---
## The problem

A piece of cloth has no shape of its own: it comes from gravity, from what it touches and from the tension between its
fibres. The project reproduces this from a grid of points, computed again on every image.

## How it works

Each point is tied to its four neighbours by a damped spring. On every substep the program adds up gravity, tension, wind,
collisions and mouse grabbing, then moves the points with Verlet integration: speed is deduced from the previous position.
Sphere, box, cylinder, cone and disk each have their own collision response. Self-collision sorts the points into a
spatial hash table so that only neighbours are compared.

A console, read on its own thread, switches each force and object on or off while the simulation runs. It can also write
one OBJ file per frame, to import into Blender.

## Technical choices

Point data is laid out as a structure of arrays: positions, speeds and normals in separate vectors, which suits the loops
parallelised with OpenMP. Settings (mesh, forces, camera, light) are read from a JSON file, with no need to rebuild.

## In the demo

The engine was ported to TypeScript and the rendering rebuilt in WebGL2. Differences from the original: diagonal and
bending springs are added to the four neighbours, and they are solved as constraints (XPBD), which stay stable at any
stiffness.

- Pull the fabric, change the object, pin the corners, raise the wind.
- Show points and links, coloured by how stretched they are, then step one image at a time.
- Open the console: each setting writes its command there, or its `config.json` key when there is none. `help` lists them.
