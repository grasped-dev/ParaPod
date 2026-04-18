# Project Structure

> This reflects the intended architecture based on requirements. Update as the project is scaffolded.

```
/
├── content/
│   └── scenarios/         # Scenario spec files (JSON) — canonical location
│       └── *.json         # One file per scenario
├── src/
│   ├── components/        # UI components (scenario list, player, progress view)
│   ├── engine/            # Core scenario playback engine
│   │   ├── player.ts      # Narrative playback sequencer
│   │   ├── recorder.ts    # Microphone recording and silence detection
│   │   └── evaluator.ts   # Response evaluation via ElevenLabs
│   ├── parser/            # Scenario spec loader, validator, and parser
│   ├── storage/           # localStorage read/write for completion records
│   ├── elevenlabs/        # ElevenLabs API client wrappers (TTS + evaluation)
│   └── main.ts            # App entry point
├── public/                # Static assets, pre-synthesized audio files
├── tests/                 # Unit and property-based tests
├── .kiro/
│   ├── specs/             # Kiro feature specs
│   └── steering/          # Steering rules (this file lives here)
└── package.json
```

## Key Architectural Patterns

### Scenario Spec System
- All scenario content (narrative, characters, decision points, feedback, recap) lives in spec files under `content/scenarios/`
- No scenario content is hardcoded in application logic
- The parser validates each spec on startup; failures are logged and that scenario is excluded — the app never crashes on a bad spec
- Specs must satisfy a round-trip property: serialize → parse → serialize produces an equivalent object

### Voice-First UI
- All instructional content is delivered by voice; screen reading is optional, not required
- Visual elements serve as secondary confirmation only (e.g., "audio active" indicator)
- Interactions are limited to voice responses and single taps — no gestures requiring precise targeting

### Client-Side Only
- No server calls except to the ElevenLabs API
- Completion records stored in `localStorage` keyed by scenario ID
- No user accounts, sessions, or remote persistence

### Error Handling
- ElevenLabs API errors during playback: notify user by voice, offer retry
- ElevenLabs API errors during feedback synthesis: fallback synthesizer or on-screen message
- Microphone permission denied: voice explanation + text-based fallback for decision points
- Invalid scenario spec: log descriptive error, skip scenario, continue loading others
