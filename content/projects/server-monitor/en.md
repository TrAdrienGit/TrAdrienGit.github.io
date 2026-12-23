---
tagline: Watch and drive a personal Linux server from a private web page
short: >-
  A web page that shows the state of a machine (processor, memory, temperatures, disks, journals) and can start or
  restart its services. It can only be reached through a private network.
---
## The problem

A server without a screen stays silent when it overheats, when a service stops or when a disk fills up. This page
gathers those answers and the few useful commands, with no terminal to open.

## How it works

A single Python program, built on the HTTP server of the standard library, with psutil as its only dependency. It reads
`/proc` and `/sys`, asks `systemd`, `journalctl`, `smartctl` and Docker Compose, then answers in JSON to a single page
with no build step. Temperature and battery are recorded every minute in SQLite and kept for thirty days. A file
browser in the manner of WinDirStat holds the disk scan in memory and draws it as a map of rectangles.

## Technical choices

The page acts on the machine, so it says no by default. It only listens on the Tailscale private network and rejects
other addresses. Only the services of an allowlist are visible, and some are protected. Every command needs a header
that a third-party site cannot send, and stopping the machine also needs a confirmation.

An automatic wake-up completes it: the alarm of the hardware clock is pushed back again and again. If the server goes
down without anyone asking, the alarm eventually rings and starts it.

## In the demo

The machine, its services and its figures are made up.

- One service has failed when the page opens: "Start" brings it back.
- Start transcription, then image generation, and follow the curves, the alerts and the thermal journal.
- Stop the cloud, reboot or shut down the server.
- Walk through the disk in the file browser.

## What I learned

This is a small personal tool, with no test suite in its repository. Most of the work went into what the page is not
allowed to do.
