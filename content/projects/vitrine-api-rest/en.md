---
tagline: A REST API to create, read, update and delete members and their projects
short: >-
  A learning project: the Express server behind the team showcase, with two Mongoose schemas and the basic operations on
  members and projects.
---
## The problem

The showcase written in Angular reads its data from files. This API is its server: it keeps members and projects in
MongoDB and lets you change them.

## How it works

A single file declares eleven routes: five for members, five for projects and a diagnostic route listing the collections.
The two Mongoose schemas describe the required fields, the default values, the uniqueness of the identifier and the five
block types of a project.

Updates go through `findOneAndUpdate` with validators turned on. A field missing from the body is left alone, a required
field sent empty is refused.

## In the demo

An API client on the real routes, with a made-up database running in the page.

- Send an incomplete body: the error message is the one Mongoose produces with these schemas.
- Delete a member: their projects remain, without an owner.
- Change a single field with PUT and watch the record in the database.

## Summary

A first API, a small one. Left to do: answer 400 rather than 500 to a validation error, handle the links between collections
when deleting, add authentication and tests.
