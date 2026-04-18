# Tech Stack

## Platform
- Mobile-first web app (no native install required)
- Target browsers: iOS Safari 16+, Android Chrome (Android 10+)
- Runs almost entirely client-side

## Frontend
- Framework: TBD (likely React or vanilla JS — confirm when scaffolded)
- Audio playback: Web Audio API / HTML5 `<audio>`
- Speech recording: MediaRecorder API / Web Speech API
- Storage: `localStorage` for completion records

## External APIs
- **ElevenLabs TTS**: Synthesizes narrative character voices and feedback/recap audio
- **ElevenLabs Speech Evaluation**: Assesses Para responses against scenario acceptance criteria
- API keys must be kept out of source control (use environment variables or a config file excluded from git)

## Scenario Spec Files
- Format: JSON or YAML (to be confirmed when format is finalized)
- Loaded at app startup; parsed into in-memory Scenario objects
- Schema validation runs on parse; invalid specs are logged and skipped — the app must not crash

## Common Commands
> Update this section once the project is scaffolded.

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

## Key Constraints
- No backend server for the MVP — all logic runs in the browser
- No user authentication or remote data storage
- ElevenLabs API calls require a network connection; handle offline/error states gracefully
- Microphone permission must be requested before the first Decision Point
