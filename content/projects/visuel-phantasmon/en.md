---
tagline: Making clips from a file that describes the scenes
short: >-
  A chain that starts from a scene file and produces a clip: synthetic voices, music, sound effects, generated pictures,
  then editing by a home-made engine in TypeScript. The project is at the first drafts stage.
---
## The problem

Announcing or telling the events of a game server takes clips. The project does without 3D: layered pictures, brought to
life by camera moves, parallax, light and particles.

## How it works

Each clip is described in a `scene.yaml` file: shots, their lines, their background, their cut-out elements, their camera
and their effects. A Python script generates the voices, the music, the sound effects and the pictures, then writes a
timeline. A shot lasts as long as its lines.

The rendering engine draws on a canvas the exact picture of a given instant: the same instant always gives the same picture.
Preview and export therefore share the same code. The export draws every frame in a headless browser and pipes it to FFmpeg.

## Technical choices

Every generated file carries a fingerprint of what produced it. Running the build again only redoes what changed, which
matters when one picture costs tens of seconds of computing. The models run on my own machines.

## In the demo

- Add rain or move the camera: the picture and the YAML follow at once, with nothing to generate again.
- Rewrite a line or change the seed of the background: the chain says what has to be redone.
- Step frame by frame, then run the export.

The scenes of the demo are invented, the program draws the pictures in place of the image generation and there is no sound.
The demo shows a vertical format; the first drafts of the project are landscape, the engine accepting both.

## Where it stands

Three first drafts of clips exist. The choice of voices is still open.
