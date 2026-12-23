---
tagline: Sharing bans between Twitch channels that chose to form a network
short: >-
  A web app and a Discord bot: registered channels pool their bans, and each one picks with filters those that will be
  applied on its side.
---
## The problem

Someone banned from a channel can start again next door. Arias_bot pools the work of moderation teams: what one channel
banned can be banned on the others, without reading any chat.

## How it works

A channel registers on a Flask portal with a one-time code asked to the Discord bot, then authorises the app through Twitch.
Every day a task goes through the channels in three steps: read the bans, update the shared list in MySQL, then ban
according to each channel's filters.

## Technical choices

- Bans made by the bot carry a unique comment, so they can be recognised and undone.
- Each account gets tags (duration, comment or not, category, affiliated channel) used by the filters.
- A channel can only give (Give-Only) or only receive (Receive-Only).
- The daily task and the bot run in two separate processes.

## In the demo

- Run `!update` and follow the three steps.
- Try `!code`, read the private message, then register a channel from the "Portal" tab.
- Unban someone and update again: the account leaves the shared list.
- `!log start` copies the log to a second channel.
- Switch to the "Member" role: admin commands stop answering.

## Summary

A short project that combines a database, two APIs and a bot. To redo today: prepared statements, a single ban table instead of
one per channel, and tests.
