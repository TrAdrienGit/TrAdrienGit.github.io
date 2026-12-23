---
tagline: A team showcase where every project page is built from its data
short: >-
  An Angular learning project: an application presenting the members of a team and their projects, where each project
  page is assembled from a list of blocks.
---
## The problem

Show several people and their projects without writing one page per project. The application, Project Hub, was used to
learn Angular module by module: components, services, routing, RxJS.

## How it works

Four pages: home, a member's profile, a project and contact. The address holds the member's name and then the project's,
and the service finds the record from that text.

A project is a list of blocks of five types: title, text, image, gif and video. The content component picks the rendering
from the type, and the table of contents comes from the blocks. Adding a page means adding data.

## Technical choices

Services return `Observable`s, consumed by the `async` pipe in the templates. Data is read from JSON files with
`HttpClient`: moving to a real API only means changing the address and the services. Tailwind styles the components.

## In the demo

The team and the projects are made up, the illustrations were drawn for the demo, and the styling is new.

- Browse members and projects with the back arrow and the menu.
- Open "Model" on a project page, then point at a block or at the line describing it.
- Type an unknown address: the page stays on its loading state, as the application does.

## Summary

An exercise, with its limits: the contact form does not send anything yet, and a missing record displays no error message.
