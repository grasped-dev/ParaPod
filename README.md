# Para Training Pod

Voice-based scenario training for special education paraprofessionals. Built for ElevenHacks #5 with Kiro and ElevenLabs.

## What it does

Listen to a scenario unfold in multiple voices (student, teacher, supervisor, para). Speak your response at decision points. Get voice-based feedback. No login, works on phone.

## Why it exists

Paras are roughly 40% of America's special education workforce and receive the least structured training. ParaPod gives them training they can do on a commute or during downtime.

## Built with

- [Kiro](https://kiro.dev) — spec-driven AI IDE
- [ElevenLabs](https://elevenlabs.io) — voice synthesis and conversational AI
- Vite + TypeScript

## How it works

Scenarios are spec files in `content/scenarios/`. Districts can fork the repo, edit the specs, and the training rewrites itself for their local context.

## Hackathon submission

Built for [ElevenHacks #5 — Kiro Hackathon](https://hacks.elevenlabs.io/hackathons/4) (April 2026).
