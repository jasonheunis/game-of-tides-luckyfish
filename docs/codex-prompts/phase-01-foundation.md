# Phase 01: Foundation

Build the LuckyFish MVP foundation in a Next.js App Router project.

Goals:
- keep the app standalone
- use TypeScript throughout
- define event, entrant, winner, and audit types
- add local storage persistence
- add seeded demo data
- create a strong ocean-stage visual baseline

Guardrails:
- the draw animation must never decide randomness
- use `crypto.getRandomValues()` or equivalent browser-safe secure randomness
- keep import and reveal features as separate concerns

Done when:
- the app starts
- demo data loads automatically
- event settings can be edited
- the project structure is clean enough for later agent handoff
