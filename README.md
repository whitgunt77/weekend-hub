# Weekend Hub &mdash; Community Weekend Planner

A lightweight community hub for weekend events, RSVPs, announcements, and shared resources.

## Why this exists

Weekend challenges and study groups often struggle with coordination:

- "When are we meeting?"
- "Who's hosting?"
- "Where do I share links?"
- "Wait... who RSVP'd?"

Weekend Hub keeps it simple with a single-page app and LocalStorage.

## Features

- Create events (title, host, date/time, type, notes)
- RSVP toggle + RSVP counts
- Search events + filters (upcoming, hosted-by-me)
- Announcements (post/remove/clear)
- Resources (pin links, remove/clear)
- Theme toggle (saved)
- Responsive + keyboard-friendly

## Tech

- HTML + CSS
- Vanilla JavaScript
- LocalStorage

## Run locally

Just open `index.html` in your browser.

Or use a local server:

- VS Code extension: “Live Server”
- Or: `python -m http.server`

## Data & privacy

All data stays in your browser using LocalStorage.

## Ideas for next version

- Export/import JSON
- Shareable event links
- Multi-user sync (Firebase/Supabase)
- Calendar (.ics) export
