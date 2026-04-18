// ─── Scenario Spec Types (raw spec format — JSON on disk) ───

export interface Character {
  id: string;
  name: string;
  voiceId: string;
}

export interface NarrativeSegment {
  type: 'narrative';
  characterId: string;
  text: string;
  audioFile?: string;
}

export interface AcceptanceCriteria {
  description: string;
  keywords?: string[];
}

export interface FeedbackSpec {
  text: string;
  audioFile?: string;
}

export interface DecisionPoint {
  type: 'decision_point';
  promptText: string;
  promptAudioFile?: string;
  criteria: AcceptanceCriteria;
  positiveFeedback: FeedbackSpec;
  negativeFeedback: FeedbackSpec;
}

export interface RecapSpec {
  segments: FeedbackSpec[];
}

export interface ScenarioSpec {
  id: string;
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  preview: boolean;
  characters: Character[];
  segments: (NarrativeSegment | DecisionPoint)[];
  recap: RecapSpec;
}

// ─── In-Memory Parsed Form ───

export interface ScenarioObject {
  id: string;
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  preview: boolean;
  characters: Map<string, Character>;
  segments: (NarrativeSegment | DecisionPoint)[];
  recap: RecapSpec;
}

// ─── Completion & Summary ───

export interface CompletionRecord {
  scenarioId: string;
  scenarioTitle: string;
  completedAt: string;
}

export interface ScenarioSummary {
  id: string;
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  preview: boolean;
  completedAt?: string;
  skillTag?: string;
}

// ─── Parser Result ───

export type ParseResult =
  | { ok: true; scenario: ScenarioObject }
  | { ok: false; filename: string; errors: string[] };

// ─── Player / Engine Types ───

export type PlayerPhase =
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

export interface PlayerState {
  phase: PlayerPhase;
  segmentIndex: number;
  decisionPointIndex: number;
  lastFeedback?: FeedbackResult;
  transcript?: string;
  captionText?: string;
  rating?: 'good' | 'acceptable' | 'not_recommended';
  awaitingRetryChoice?: boolean;
}

export interface PlayerOptions {
  scenario: ScenarioObject;
  onStateChange: (state: PlayerState) => void;
  onComplete: (record: CompletionRecord) => void;
  onError: (error: PlayerError) => void;
}

export interface PlayerError {
  phase: PlayerPhase;
  message: string;
  retryable: boolean;
}

// ─── Recorder Types ───

export interface RecorderOptions {
  maxDurationMs: number;
  silenceTimeoutMs: number;
  onSilenceTimeout: () => void;
  onMaxDuration: () => void;
}

export interface RecordingResult {
  audioBlob: Blob;
  durationMs: number;
}

// ─── Evaluator Types ───

export interface EvaluationRequest {
  audioBlob: Blob;
  criteria: AcceptanceCriteria;
  scenarioContext?: string;
}

export interface FeedbackResult {
  meetsCriteria: boolean;
  feedbackText: string;
  coachingTone: 'affirming' | 'redirecting';
}

// ─── ElevenLabs TTS Client Types ───

export interface TTSRequest {
  text: string;
  voiceId: string;
  modelId?: string;
}

// ─── ElevenLabs Evaluation Client Types ───

export interface EvalRequest {
  audioBlob: Blob;
  criteria: string;
}

export interface EvalResponse {
  meetsCriteria: boolean;
  rationale: string;
}
