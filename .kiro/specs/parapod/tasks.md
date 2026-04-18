# Tasks

## Task List

- [x] 1 Project Scaffolding and Configuration
  - [x] 1.1 Initialize project with Vite + React + TypeScript (or vanilla TS if preferred) and configure for mobile-first web
  - [x] 1.2 Set up directory structure: `src/components/`, `src/engine/`, `src/specs/`, `src/parser/`, `src/storage/`, `src/elevenlabs/`, `public/`, `tests/`
  - [x] 1.3 Configure environment variable handling for ElevenLabs API key (`.env.local`, gitignored)
  - [x] 1.4 Install and configure fast-check for property-based testing
  - [x] 1.5 Configure test runner (Vitest) with coverage reporting
  - [x] 1.6 Add `npm run dev`, `npm test`, `npm run build` scripts to `package.json`

- [x] 2 Scenario Spec Format and Parser
  - [x] 2.1 Define `ScenarioSpec` TypeScript interfaces and types (`src/parser/types.ts`)
  - [x] 2.2 Write `src/parser/validator.ts` — validates a raw parsed object against the spec schema, returns structured errors for missing/invalid fields
  - [x] 2.3 Write `src/parser/serializer.ts` — converts a `ScenarioObject` back to canonical spec format
  - [x] 2.4 Write `src/parser/loader.ts` — loads all spec files from `src/specs/` at startup, returns `ParseResult[]`
  - [x] 2.5 Write unit tests for validator: valid specs pass, each required field missing causes a descriptive error
  - [x] 2.6 Write property-based test for spec round-trip (Property 1: parse → serialize → parse produces equivalent object)
  - [x] 2.7 Write property-based test for spec validation — required fields + recap invariant + error isolation (Property 7)

- [x] 3 Local Storage — Completion Records
  - [x] 3.1 Implement `src/storage/index.ts` — `CompletionStore` with `getAll()`, `save()`, `clear()` backed by `localStorage`
  - [x] 3.2 Write unit test: save a record, getAll returns it; save multiple, all returned
  - [x] 3.3 Write property-based test for completion record persistence round-trip (Property 11)
  - [x] 3.4 Write property-based test for clear empties store (Property 12)
  - [x] 3.5 Write property-based test for completion records sorted most-recent first (Property 10)
  - [x] 3.6 Handle `QuotaExceededError` gracefully — catch the error, log warning, notify user if write fails

- [x] 4 ElevenLabs API Clients
  - [x] 4.1 Implement `src/elevenlabs/tts.ts` — `synthesize(req: TTSRequest): Promise<ArrayBuffer>` wrapping the ElevenLabs TTS API
  - [x] 4.2 Add session-level audio cache in `tts.ts` (keyed by hash of text + voiceId) to avoid redundant API calls
  - [x] 4.3 Implement `src/elevenlabs/evaluate.ts` — `evaluate(req: EvalRequest): Promise<EvalResponse>` wrapping the ElevenLabs speech evaluation API
  - [x] 4.4 Write unit tests for TTS client: correct request format, cache hit avoids second fetch, network error propagated
  - [x] 4.5 Write unit tests for evaluation client: correct request format, error response propagated
  - [x] 4.6 Write property-based test for evaluator always producing structured FeedbackResult (Property 5)

- [x] 5 Microphone Recorder
  - [x] 5.1 Implement `src/engine/recorder.ts` — wraps MediaRecorder API with silence detection (10s threshold) and 60s max-duration guard
  - [x] 5.2 Implement microphone permission request flow with voice explanation before first use
  - [x] 5.3 Implement text-based fallback input when microphone permission is denied
  - [x] 5.4 Write unit tests: silence timeout triggers `onSilenceTimeout`, max-duration triggers at ≤60s, permission denial triggers fallback
  - [x] 5.5 Write property-based test for recording max-duration invariant (Property 4)

- [x] 6 Scenario Playback Engine (Player)
  - [x] 6.1 Implement `src/engine/player.ts` state machine with phases: `idle`, `loading`, `playing_narrative`, `at_decision_point`, `recording`, `evaluating`, `playing_feedback`, `playing_recap`, `complete`, `error`
  - [x] 6.2 Implement narrative playback: call TTS for each segment in order using character-assigned voiceId; wire up `playing_narrative` → `at_decision_point` transitions
  - [x] 6.3 Implement decision point flow: play prompt → start recording → evaluate → deliver feedback → advance or retry
  - [x] 6.4 Implement silence reminder flow: 10s silence → voice reminder → restart timer; second 10s → offer skip/replay
  - [x] 6.5 Implement recap playback and completion record creation after final DP is passed
  - [x] 6.6 Implement error handling for TTS errors during narrative (voice notification + retry offer) and feedback synthesis (fallback TTS or on-screen message)
  - [x] 6.7 Write property-based test for narrative playback fidelity — correct voiceId and sequential order (Property 2)
  - [x] 6.8 Write property-based test for decision point prompt sequence (Property 3)
  - [x] 6.9 Write property-based test for player advances on passing evaluation (Property 6)
  - [x] 6.10 Write unit tests for all error handling paths (TTS error, evaluation error, API unavailable)

- [x] 7 Response Evaluator
  - [x] 7.1 Implement `src/engine/evaluator.ts` — sends audio to ElevenLabs evaluation client with acceptance criteria, returns `FeedbackResult`
  - [x] 7.2 Ensure evaluator returns structured `FeedbackResult` (meetsCriteria + non-empty feedbackText) even on partial/ambiguous API responses
  - [x] 7.3 Write unit test: meetsCriteria=true advances player, meetsCriteria=false triggers retry/continue offer
  - [x] 7.4 Write unit test: ElevenLabs evaluation API error triggers appropriate error-state handling

- [x] 8 Scenario Library UI
  - [x] 8.1 Implement `src/components/ScenarioList.tsx` — renders list of `ScenarioSummary` objects with title, description, duration, and completion status
  - [x] 8.2 Derive `ScenarioSummary` from parsed `ScenarioObject` + `CompletionStore` — completed scenarios show `completedAt`
  - [x] 8.3 Mark preview scenarios (spec-only) with a visible label in the library
  - [x] 8.4 Write property-based test for completion status derived from store (Property 8)
  - [x] 8.5 Write property-based test for progress view displays all records with required fields (Property 9)
  - [x] 8.6 Write unit test: all scenarios in the library are selectable (have an interactive tap target)

- [x] 9 Progress View UI
  - [x] 9.1 Implement `src/components/ProgressView.tsx` — renders all `CompletionRecord` objects sorted by date descending with scenario title and completion date
  - [x] 9.2 Implement "Clear all" action with confirmation — deletes all records from `CompletionStore`, shows empty state
  - [x] 9.3 Make Progress View accessible from the Scenario Library

- [x] 10 Player View UI
  - [x] 10.1 Implement `src/components/PlayerView.tsx` — minimal in-scenario view: audio-active indicator, tap target for manual recording stop, on-screen status messages for error states
  - [x] 10.2 Ensure all instructional content phases (narrative, DP prompt, feedback, recap) trigger a TTS call — no phase requires the Para to read the screen
  - [x] 10.3 Write unit test: `playing_narrative` state renders the audio-active indicator

- [x] 11 App Entry Point and Routing
  - [x] 11.1 Implement `src/main.ts` — initializes app, loads and parses all spec files, handles parse errors (log + skip), populates Scenario Library
  - [x] 11.2 Implement simple client-side routing/view switching: Library ↔ Player ↔ Progress View
  - [x] 11.3 Write integration test: N valid spec files loaded → library shows N scenarios; 1 invalid spec mixed in → N-1 scenarios, no crash

- [x] 12 Scenario Content — MVP Scenarios
  - [x] 12.1 Author five fully voiced scenario spec files in `src/specs/` with complete narrative, decision points, feedback, and recap content
  - [x] 12.2 Pre-synthesize ElevenLabs audio for the five voiced scenarios and place files in `public/`
  - [x] 12.3 Author five preview scenario spec files in `src/specs/` (content complete, `preview: true`, no pre-synthesized audio)
  - [x] 12.4 Verify all ten scenarios load correctly and appear in the Scenario Library at startup
  - [x] 12.5 Write example test: exactly 5 voiced scenarios (preview: false) and 5 preview scenarios (preview: true) at startup

- [x] 13 Error Handling and Offline States
  - [x] 13.1 Handle TTS API error during narrative: voice notification "audio temporarily unavailable" + retry offer
  - [x] 13.2 Handle TTS API error during feedback synthesis: fallback browser TTS or on-screen message + replay offer
  - [x] 13.3 Handle evaluation API error: voice notification + offer to retry or skip DP
  - [x] 13.4 Handle preview scenario selected while offline: voice/on-screen "requires network connection"
  - [x] 13.5 Write unit tests for each of the four error paths (13.1–13.4)

- [x] 14 Mobile-First Accessibility and Browser Compatibility
  - [x] 14.1 Test the full scenario flow on iOS 16+ Safari (voice playback, microphone recording, localStorage)
  - [x] 14.2 Test the full scenario flow on Android 10+ Chrome
  - [x] 14.3 Verify all interactions are single-tap or voice only — no multi-finger gestures or hover-dependent UI
  - [x] 14.4 Verify viewport meta tag and CSS ensure correct rendering on mobile screen sizes
  - [x] 14.5 Manual voice-only audit: complete a full scenario without looking at the screen
