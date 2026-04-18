# Design Document: ParaPod

## Overview

ParaPod is a voice-first, mobile-optimized training application for special education paraprofessionals. It runs entirely in the browser (client-side only, no backend server for MVP) and uses the ElevenLabs API for text-to-speech synthesis and response evaluation.

The app presents a library of training scenarios, each defined by a spec file. A Para selects a scenario, listens to a multi-character audio narrative, speaks responses at decision points, receives AI-coached voice feedback, and ends with a spoken recap. Completion records are stored in `localStorage`.

### Key Design Goals

- **Voice-first**: All instructional content is delivered by voice. Screen reading is optional.
- **Spec-driven content**: No scenario content is hardcoded in application logic. Districts author training content by editing spec files.
- **Client-side only**: No backend server. ElevenLabs API is the only external call.
- **Resilient**: Invalid specs are skipped without crashing. API errors degrade gracefully.
- **Mobile-first**: Targets iOS Safari 16+ and Android Chrome (Android 10+).

---

## Architecture

The application follows a layered, event-driven architecture. The core playback engine drives the scenario state machine; UI components react to state changes via a shared store.

```mermaid
graph TD
    subgraph Browser
        A[main.ts - App Entry] --> B[Scenario Library View]
        A --> C[Player View]
        A --> D[Progress View]

        B --> E[src/parser - Spec Loader & Validator]
        E -->|ScenarioObject[]| B

        C --> F[src/engine/player.ts - Playback Sequencer]
        F --> G[src/engine/recorder.ts - Microphone Recorder]
        F --> H[src/engine/evaluator.ts - Response Evaluator]
        F --> I[src/elevenlabs/tts.ts - TTS Client]
        H --> J[src/elevenlabs/evaluate.ts - Evaluation Client]

        F --> K[src/storage - localStorage R/W]
        D --> K
    end

    I -->|HTTPS| L[ElevenLabs TTS API]
    J -->|HTTPS| M[ElevenLabs Evaluation API]
```

### State Machine

The player is implemented as an explicit finite state machine. This makes the complex interaction between audio playback, recording, evaluation, and error handling traceable and testable.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> LoadingAudio: scenario selected
    LoadingAudio --> PlayingNarrative: audio ready
    LoadingAudio --> Error: API/load failure
    PlayingNarrative --> AtDecisionPoint: narrative segment complete
    AtDecisionPoint --> PlayingPrompt: play DP prompt
    PlayingPrompt --> Recording: prompt complete
    Recording --> Evaluating: speech detected + silence / 60s
    Recording --> SilenceReminder: 10s silence
    SilenceReminder --> Recording: Para speaks
    SilenceReminder --> SkipOrReplayChoice: 10s silence again
    Evaluating --> PlayingFeedback: evaluation complete
    PlayingFeedback --> PlayingNarrative: criteria met
    PlayingFeedback --> RetryOrContinueChoice: criteria not met
    RetryOrContinueChoice --> Recording: Para chooses retry
    RetryOrContinueChoice --> PlayingNarrative: Para chooses continue
    PlayingNarrative --> PlayingRecap: all DPs complete
    PlayingRecap --> Complete: recap done
    Complete --> [*]
    Error --> Idle: Para dismisses
```

---

## Components and Interfaces

### UI Components (`src/components/`)

#### `ScenarioList`
Renders the Scenario Library. Accepts a list of `ScenarioSummary` objects and a `CompletionRecord[]`. Emits a `selectScenario(id: string)` event.

#### `PlayerView`
Renders the minimal in-scenario view: an audio-active indicator, a tap target for manual recording stop, and status messages. Subscribes to `PlayerState`.

#### `ProgressView`
Renders all `CompletionRecord` objects sorted by date descending. Includes a "Clear all" action.

---

### Engine (`src/engine/`)

#### `player.ts` — Playback Sequencer

The central coordinator. Owns the scenario state machine. Consumes a `ScenarioObject` and drives the interaction from start to completion.

```typescript
interface PlayerOptions {
  scenario: ScenarioObject;
  onStateChange: (state: PlayerState) => void;
  onComplete: (record: CompletionRecord) => void;
  onError: (error: PlayerError) => void;
}

interface PlayerState {
  phase: PlayerPhase;
  segmentIndex: number;
  decisionPointIndex: number;
  lastFeedback?: FeedbackResult;
}

type PlayerPhase =
  | 'idle'
  | 'loading'
  | 'playing_narrative'
  | 'at_decision_point'
  | 'recording'
  | 'evaluating'
  | 'playing_feedback'
  | 'playing_recap'
  | 'complete'
  | 'error';
```

#### `recorder.ts` — Microphone Recorder

Wraps the MediaRecorder API. Handles permission requests, silence detection (10s threshold), and 60s max-duration guard.

```typescript
interface RecorderOptions {
  maxDurationMs: number;       // 60000
  silenceTimeoutMs: number;    // 10000
  onSilenceTimeout: () => void;
  onMaxDuration: () => void;
}

interface RecordingResult {
  audioBlob: Blob;
  durationMs: number;
}
```

#### `evaluator.ts` — Response Evaluator

Sends the recorded audio blob to the ElevenLabs evaluation endpoint along with the acceptance criteria from the spec.

```typescript
interface EvaluationRequest {
  audioBlob: Blob;
  criteria: AcceptanceCriteria;
  scenarioContext?: string;
}

interface FeedbackResult {
  meetsCriteria: boolean;
  feedbackText: string;
  coachingTone: 'affirming' | 'redirecting';
}
```

---

### ElevenLabs Clients (`src/elevenlabs/`)

#### `tts.ts` — Text-to-Speech Client

```typescript
interface TTSRequest {
  text: string;
  voiceId: string;         // ElevenLabs voice ID from spec
  modelId?: string;
}

// Returns an ArrayBuffer of audio data
async function synthesize(req: TTSRequest): Promise<ArrayBuffer>
```

Caches synthesized audio for pre-voiced scenarios (keyed by a hash of text + voiceId) to avoid redundant API calls within a session.

#### `evaluate.ts` — Speech Evaluation Client

```typescript
interface EvalRequest {
  audioBlob: Blob;
  criteria: string;        // Plain-language acceptance criteria from spec
}

interface EvalResponse {
  meetsCriteria: boolean;
  rationale: string;       // Used to generate feedback text
}

async function evaluate(req: EvalRequest): Promise<EvalResponse>
```

---

### Parser (`src/parser/`)

#### `loader.ts`

Loads all spec files from `src/specs/` at startup. Returns `ParseResult[]`.

```typescript
interface ParseResult {
  ok: true;
  scenario: ScenarioObject;
} | {
  ok: false;
  filename: string;
  errors: string[];
}
```

#### `validator.ts`

Validates a raw parsed object against the `ScenarioSpec` schema. Returns structured validation errors.

#### `serializer.ts`

Converts a `ScenarioObject` back to the canonical spec format. Used to support the round-trip property (Requirement 7.5).

---

### Storage (`src/storage/`)

```typescript
interface CompletionStore {
  getAll(): CompletionRecord[];
  save(record: CompletionRecord): void;
  clear(): void;
}
```

Keys completion records in `localStorage` as `parapod:completions` — a JSON-serialized array.

---

## Data Models

### `ScenarioSpec` (raw spec format — JSON/YAML on disk)

```typescript
interface ScenarioSpec {
  id: string;               // Unique kebab-case identifier
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  preview: boolean;         // true = spec-only, no pre-synthesized audio
  characters: Character[];
  segments: (NarrativeSegment | DecisionPoint)[];
  recap: RecapSpec;
}

interface Character {
  id: string;               // Referenced by NarrativeSegment.characterId
  name: string;
  voiceId: string;          // ElevenLabs voice ID
}

interface NarrativeSegment {
  type: 'narrative';
  characterId: string;
  text: string;
  audioFile?: string;       // Path to pre-synthesized file (voiced scenarios only)
}

interface DecisionPoint {
  type: 'decision_point';
  promptText: string;
  promptAudioFile?: string;
  criteria: AcceptanceCriteria;
  positiveFeedback: FeedbackSpec;
  negativeFeedback: FeedbackSpec;
}

interface AcceptanceCriteria {
  description: string;      // Plain language passed to ElevenLabs evaluator
  keywords?: string[];      // Optional hints for the evaluator
}

interface FeedbackSpec {
  text: string;
  audioFile?: string;
}

interface RecapSpec {
  segments: FeedbackSpec[]; // Max 3 per Requirement 5.2
}
```

### `ScenarioObject` (in-memory, parsed form)

```typescript
interface ScenarioObject {
  id: string;
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  preview: boolean;
  characters: Map<string, Character>;
  segments: (NarrativeSegment | DecisionPoint)[];
  recap: RecapSpec;
}
```

### `CompletionRecord`

```typescript
interface CompletionRecord {
  scenarioId: string;
  scenarioTitle: string;
  completedAt: string;      // ISO 8601 date string
}
```

### `ScenarioSummary` (subset used by ScenarioList component)

```typescript
interface ScenarioSummary {
  id: string;
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  preview: boolean;
  completedAt?: string;     // undefined = not yet completed
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Scenario Spec Round-Trip

*For any* valid `ScenarioSpec` object, parsing its serialized form and re-serializing the result SHALL produce an object that is deeply equal to the original parsed form.

**Validates: Requirements 7.5**

---

### Property 2: Narrative Playback Fidelity

*For any* valid `ScenarioSpec` with N narrative segments, the player SHALL call the TTS client exactly N times, in the same order as the segments array, and each call SHALL use the `voiceId` of the character assigned to that segment as specified in the spec.

**Validates: Requirements 2.2, 2.3**

---

### Property 3: Decision Point Prompt Sequence

*For any* valid `ScenarioSpec` with M decision points, the player SHALL pause narrative playback and play the DP prompt exactly M times in the order the decision points appear in the segments array.

**Validates: Requirements 3.1**

---

### Property 4: Recording Max-Duration Invariant

*For any* recording session, the recorder SHALL stop recording and submit audio at or before 60,000 milliseconds from the moment recording begins, regardless of whether silence is detected or the Para continues speaking.

**Validates: Requirements 3.3**

---

### Property 5: Evaluator Always Produces Structured Feedback

*For any* (audioBlob, AcceptanceCriteria) input pair, the evaluator SHALL return a `FeedbackResult` object with a boolean `meetsCriteria` field and a non-empty `feedbackText` string, even when the ElevenLabs response is ambiguous or partial.

**Validates: Requirements 4.2**

---

### Property 6: Player Advances on Passing Evaluation

*For any* scenario and any decision point within it, when the evaluator returns `meetsCriteria: true`, the player SHALL transition to the next narrative segment or decision point (or to the recap if the final DP has been completed) after delivering feedback.

**Validates: Requirements 4.5, 5.1**

---

### Property 7: Spec Validation — Required Fields, Recap Invariant, and Error Isolation

*For any* collection of spec objects, the parser SHALL: (a) reject any spec missing required fields (title, description, estimatedDurationMinutes, at least one segment, at least one decision point, and a recap with 1–3 segments) and return a `ParseResult` with `ok: false` containing a descriptive error; (b) include all specs that pass validation in the library; and (c) never throw an exception — the result is always a `ParseResult[]`.

**Validates: Requirements 5.2, 7.2, 7.4**

---

### Property 8: Completion Status Derived from Store

*For any* (scenarioId, CompletionRecord) pair where the record's scenarioId matches, the `ScenarioSummary` derived from the store for that scenario SHALL have `completedAt` defined and equal to the record's `completedAt` value.

**Validates: Requirements 1.3**

---

### Property 9: Progress View Displays All Records with Required Fields

*For any* array of `CompletionRecord` objects saved to the store, the rendered Progress View SHALL contain exactly as many list entries as records in the store, and each entry SHALL display the scenario title and the formatted completion date.

**Validates: Requirements 1.2, 6.2**

---

### Property 10: Completion Records Sorted Most-Recent First

*For any* non-empty array of `CompletionRecord` objects in the store, `getAll()` SHALL return them in descending order by `completedAt`, such that no record appears before another record with a later `completedAt`.

**Validates: Requirements 6.3**

---

### Property 11: Completion Record Persistence Round-Trip

*For any* `CompletionRecord`, after calling `save(record)` and then re-initializing the `CompletionStore` (simulating a new session by re-reading from `localStorage`), `getAll()` SHALL return an array containing a record with a matching `scenarioId` and `completedAt`.

**Validates: Requirements 5.3, 6.1, 6.4**

---

### Property 12: Clear Empties the Store

*For any* state of the `CompletionStore` — regardless of how many records have been saved — calling `clear()` and then `getAll()` SHALL return an empty array.

**Validates: Requirements 6.5**

---

## Error Handling

| Condition | Detection | Response |
|---|---|---|
| ElevenLabs TTS error during narrative | HTTP error / network timeout | Voice notification "audio temporarily unavailable", retry offer |
| ElevenLabs TTS error during feedback | HTTP error / network timeout | Fallback browser TTS or on-screen message; offer replay |
| ElevenLabs evaluation API error | HTTP error / network timeout | Voice notification; offer to retry evaluation or skip DP |
| Scenario spec validation failure | Parser returns `ok: false` | Log error with filename and message; skip that scenario |
| Microphone permission denied | `getUserMedia` rejection | Voice explanation of impact; text-based fallback for DP responses |
| Preview scenario + no network | `navigator.onLine === false` or API error | Voice/on-screen message: "Scenario requires network connection" |
| Para silence (first 10s) | Silence detection in recorder | Voice reminder; restart 10s timer |
| Para silence (second 10s) | Silence detection in recorder | Offer skip or replay preceding segment |
| Recording exceeds 60s | Max-duration guard in recorder | Auto-stop; proceed to evaluation |
| `localStorage` quota exceeded | `QuotaExceededError` catch | Log warning; attempt to save; notify user if write fails |

---

## Testing Strategy

### Approach

The testing strategy uses a **dual-layer approach**: property-based tests for universal correctness properties and unit/integration tests for specific behaviors and error paths.

**Property-based testing library**: [fast-check](https://github.com/dubzzz/fast-check) (TypeScript-native, runs in Node/browser environments, well-maintained).

Each property test is configured to run a **minimum of 100 iterations**. Each test is tagged with a comment referencing the design property it validates:

```typescript
// Feature: parapod, Property 1: Scenario Spec Round-Trip
```

### Unit Tests

Focus areas:
- `parser/validator.ts`: Valid and invalid spec structures, missing required fields, type mismatches
- `storage/`: Save, retrieve, sort, and clear operations
- `engine/recorder.ts`: Silence timeout logic, max-duration guard
- `engine/evaluator.ts`: `meetsCriteria` branching, error response handling
- `elevenlabs/tts.ts`: Cache hit/miss behavior, error propagation
- `components/`: Scenario list rendering with/without completion records, progress view sort order

### Property-Based Tests

| Test | Property | Library Arbitraries |
|---|---|---|
| Spec round-trip | Property 1 | `fc.record(...)` generating valid `ScenarioSpec` shapes |
| Narrative playback fidelity (voiceId + order) | Property 2 | `fc.array(fc.record({characterId, text}))` for N segments |
| Decision point prompt sequence | Property 3 | `fc.array(fc.record({type:'decision_point', ...}))` |
| Recording max-duration | Property 4 | `fc.integer({ min: 60001, max: 300000 })` for simulated elapsed time |
| Evaluator always returns FeedbackResult | Property 5 | `fc.record(...)` for (audioBlob placeholder, AcceptanceCriteria) |
| Player advances on passing evaluation | Property 6 | `fc.record(...)` for ScenarioSpec with N segments, meetsCriteria=true |
| Spec validation — required fields + recap invariant + error isolation | Property 7 | Mixed valid/invalid spec objects; `fc.array(fc.string(), {min:1,max:3})` for recap |
| Completion status derived from store | Property 8 | `fc.record(...)` for (scenarioId, CompletionRecord) pairs |
| Progress view completeness | Property 9 | `fc.array(fc.record(...))` for CompletionRecord[] |
| Completion records sorted descending | Property 10 | `fc.array(fc.record({ completedAt: fc.date() }))` |
| Completion record persistence round-trip | Property 11 | `fc.record(...)` for CompletionRecord |
| Clear empties store | Property 12 | `fc.array(fc.record(...))` for arbitrary pre-populated store |

### Integration Tests

- ElevenLabs TTS client: mocked fetch, assert correct voice ID and text are sent
- ElevenLabs evaluation client: mocked fetch, assert criteria string is forwarded
- Full player state machine: driven with stub audio/eval clients, verify state transitions

### Accessibility / Manual Tests

- iOS Safari 16+ and Android Chrome: microphone permission flow, audio playback
- Voice-only navigation: all instructional content reachable without reading screen
- Single-tap interaction: no multi-finger gestures required
