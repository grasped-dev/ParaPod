// Tests for Response Evaluator — Tasks 7.3, 7.4

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { evaluateResponse } from '../../src/engine/evaluator';
import { ScenarioPlayer } from '../../src/engine/player';
import type { PlayerDependencies } from '../../src/engine/player';
import type {
  EvaluationRequest,
  FeedbackResult,
  ScenarioObject,
  NarrativeSegment,
  DecisionPoint,
  PlayerState,
  CompletionRecord,
  PlayerError,
} from '../../src/parser/types';

// Mock the ElevenLabs evaluate module used by evaluator.ts
vi.mock('../../src/elevenlabs/evaluate', () => ({
  evaluate: vi.fn(),
}));

import { evaluate as evaluateApi } from '../../src/elevenlabs/evaluate';

// ─── Helpers (reused from player.test.ts pattern) ───

function makeDecisionPoint(overrides?: Partial<DecisionPoint>): DecisionPoint {
  return {
    type: 'decision_point',
    promptText: 'What would you do?',
    criteria: { description: 'Respond appropriately' },
    positiveFeedback: { text: 'Great job!' },
    negativeFeedback: { text: 'Try again.' },
    ...overrides,
  };
}

function makeNarrativeSegment(
  characterId: string,
  text?: string,
): NarrativeSegment {
  return {
    type: 'narrative',
    characterId,
    text: text ?? `Line by ${characterId}`,
  };
}

function makeTestScenario(
  segments: (NarrativeSegment | DecisionPoint)[],
): ScenarioObject {
  return {
    id: 'test-scenario',
    title: 'Test',
    description: 'Test scenario',
    estimatedDurationMinutes: 5,
    preview: false,
    characters: new Map([
      ['char-1', { id: 'char-1', name: 'Alice', voiceId: 'voice-alice' }],
    ]),
    segments,
    recap: { segments: [{ text: 'Great job completing the scenario!' }] },
  };
}

function makeStubDeps(
  overrides?: Partial<PlayerDependencies>,
): PlayerDependencies {
  return {
    synthesize: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
    evaluate: vi
      .fn()
      .mockResolvedValue({ meetsCriteria: true, rationale: 'Good' }),
    playAudio: vi.fn().mockResolvedValue(undefined),
    recordAudio: vi
      .fn()
      .mockResolvedValue({ audioBlob: new Blob(), durationMs: 5000 }),
    completionStore: { save: vi.fn().mockReturnValue(true) },
    speakText: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function makeEvalRequest(overrides?: Partial<EvaluationRequest>): EvaluationRequest {
  return {
    audioBlob: new Blob(['test-audio'], { type: 'audio/webm' }),
    criteria: { description: 'Greet the student warmly' },
    ...overrides,
  };
}

// ─── Setup ───

beforeEach(() => {
  vi.restoreAllMocks();
});

// ─── Task 7.3: meetsCriteria branching ───

describe('evaluateResponse — meetsCriteria branching (Task 7.3)', () => {
  it('meetsCriteria=true returns affirming coachingTone', async () => {
    vi.mocked(evaluateApi).mockResolvedValue({
      meetsCriteria: true,
      rationale: 'The response addressed the criteria well.',
    });

    const result = await evaluateResponse(makeEvalRequest());

    expect(result.meetsCriteria).toBe(true);
    expect(result.coachingTone).toBe('affirming');
    expect(result.feedbackText).toBe('The response addressed the criteria well.');
  });

  it('meetsCriteria=false returns redirecting coachingTone', async () => {
    vi.mocked(evaluateApi).mockResolvedValue({
      meetsCriteria: false,
      rationale: 'The response did not address the criteria.',
    });

    const result = await evaluateResponse(makeEvalRequest());

    expect(result.meetsCriteria).toBe(false);
    expect(result.coachingTone).toBe('redirecting');
    expect(result.feedbackText).toBe('The response did not address the criteria.');
  });

  it('integration: when evaluate returns meetsCriteria=true, player advances to complete', async () => {
    const scenario = makeTestScenario([
      makeNarrativeSegment('char-1', 'Hello'),
      makeDecisionPoint(),
    ]);

    const deps = makeStubDeps({
      evaluate: vi
        .fn()
        .mockResolvedValue({ meetsCriteria: true, rationale: 'Well done' }),
    });

    const phases: string[] = [];
    const onStateChange = vi.fn((state: PlayerState) => {
      phases.push(state.phase);
    });
    const onComplete = vi.fn();
    const onError = vi.fn();

    const player = new ScenarioPlayer(
      { scenario, onStateChange, onComplete, onError },
      deps,
    );

    await player.start();

    expect(phases).toContain('complete');
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('integration: when evaluate returns meetsCriteria=false, player still completes (MVP — always advances)', async () => {
    const scenario = makeTestScenario([
      makeNarrativeSegment('char-1', 'Hello'),
      makeDecisionPoint(),
    ]);

    const deps = makeStubDeps({
      evaluate: vi
        .fn()
        .mockResolvedValue({ meetsCriteria: false, rationale: 'Needs work' }),
    });

    const phases: string[] = [];
    const onStateChange = vi.fn((state: PlayerState) => {
      phases.push(state.phase);
    });
    const onComplete = vi.fn();
    const onError = vi.fn();

    const player = new ScenarioPlayer(
      { scenario, onStateChange, onComplete, onError },
      deps,
    );

    await player.start();

    // MVP behavior: player always advances, even when criteria not met
    expect(phases).toContain('complete');
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Verify the lastFeedback was set with redirecting tone
    const feedbackStates = onStateChange.mock.calls
      .map((c: [PlayerState]) => c[0])
      .filter((s: PlayerState) => s.lastFeedback !== undefined);
    expect(feedbackStates.length).toBeGreaterThan(0);

    const lastFeedbackState = feedbackStates[feedbackStates.length - 1];
    expect(lastFeedbackState.lastFeedback!.coachingTone).toBe('redirecting');
    expect(lastFeedbackState.lastFeedback!.meetsCriteria).toBe(false);
  });
});

// ─── Task 7.4: ElevenLabs evaluation API error handling ───

describe('evaluateResponse — API error handling (Task 7.4)', () => {
  it('when the ElevenLabs API throws, returns FeedbackResult with meetsCriteria=false and non-empty feedbackText', async () => {
    vi.mocked(evaluateApi).mockRejectedValue(
      new Error('ElevenLabs STT error: 500 Internal Server Error'),
    );

    const result = await evaluateResponse(makeEvalRequest());

    // Should not throw — returns a structured result
    expect(result.meetsCriteria).toBe(false);
    expect(result.feedbackText.length).toBeGreaterThan(0);
    expect(result.coachingTone).toBe('redirecting');
  });

  it('when the API returns partial data (empty rationale), provides a default feedbackText', async () => {
    vi.mocked(evaluateApi).mockResolvedValue({
      meetsCriteria: false,
      rationale: '',
    });

    const result = await evaluateResponse(makeEvalRequest());

    expect(result.meetsCriteria).toBe(false);
    expect(result.feedbackText.length).toBeGreaterThan(0);
    // Should use the default text, not an empty string
    expect(result.feedbackText).not.toBe('');
    expect(result.coachingTone).toBe('redirecting');
  });
});
