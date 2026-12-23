---
tagline: A "Download" button under the video, with format and quality of your choice
short: >-
  A Firefox extension that adds a button to YouTube video pages and hands the work to a local Python program driving yt-dlp
  and FFmpeg. For your own videos and freely licensed content.
---
## The problem

The way YouTube serves videos changes often. An extension that downloaded them by itself would break quickly.

## How it works

The extension is only the interface. It sends JSON messages to a native Python host, which runs yt-dlp and then FFmpeg.
Everything happens on the computer: no third-party server, no account.

## Technical choices

- The quality list comes from the video itself, and codec order depends on the chosen container.
- The format selector has fallbacks: a missing codec does not make the download fail.
- The address is rebuilt from the eleven-character id, and formats are checked against a list.
- yt-dlp updates itself every week, in the background.
- The only thing tied to the site layout is the list of places for the button.

The repository has 29 tests that need no network, in Python and JavaScript, run by GitHub Actions.

## In the demo

- Pick a format and a quality, and follow the messages on the right.
- Open more tabs: each download has its own process.
- Close a tab while it works: the download goes on and a notification follows.
- One of the sample videos fails on the first try: start it again.

The site and videos of the demo are made up, nothing is downloaded.
