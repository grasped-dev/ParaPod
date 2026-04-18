// Tests for ScenarioPlayer — Tasks 6.7, 6.8, 6.9, 6.10

import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import { ScenarioPlayer } from '../../src/engine/player';
import type { PlayerDependencies } from '../../src/engine/player';
import type {
  ScenarioObject,
  NarrativeSegment,
  DecisionPoint,
  PlayerState,
  PlayerError,
  CompletionRecord,
} from '../../src/parser/types';

// ─── Helpers ───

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
      ['char-2', { id: 'char-2', name: 'Bob', voiceId: 'voice-bob' }],
    ]),
    segments,
    recap: { segments: [{ text: 'Great job!' }] },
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

// ─── Arbitraries ───

/** Generates a random character ID from the two available characters. */
const charIdArb = fc.constantFrom('char-1', 'char-2');

/** Generates a narrative segment with a random character assignment. */
const narrativeSegmentArb: fc.Arbitrary<NarrativeSegment> = fc
  .tuple(charIdArb, fc.string({ minLength: 1, maxLength: 50 }))
  .map(([charId, text]) => makeNarrativeSegment(charId, text));

/** Generates a decision point with random prompt text. */
const decisionPointArb: fc.Arbitrary<DecisionPoint> = fc
  .string({ minLength: 1, maxLength: 50 })
  .map((prompt) => makeDecisionPoint({ promptText: prompt }));

// ─── Property 2 (Task 6.7): Narrative Playback Fidelity ───
// Feature: parapod, Property 2: Narrative Playback Fidelity
// **Validates: Requirements 2.2, 2.3**

describe('Property 2: Narrative Playback Fidelity', () => {
  it('synthesize is called once per narrative segment, in order, with the correct voiceId', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(narrativeSegmentArb, { minLength: 1, maxLength: 5 }),
        async (narrativeSegments) => {
          // Append one decision point so the scenario has a valid DP
          const segments: (NarrativeSegment | DecisionPoint)[] = [
            ...narrativeSegments,
            makeDecisionPoint(),
          ];
          const scenario = makeTestScenario(segments);

          const deps = makeStubDeps();
          const onStateChange = vi.fn();
          const onComplete = vi.fn();
          const onError = vi.fn();

          const player = new ScenarioPlayer(
            { scenario, onStateChange, onComplete, onError },
            deps,
          );

          await player.start();

          // Collect all synthesize calls
          const synthCalls = (deps.synthesize as ReturnType<typeof vi.fn>).mock
            .calls;

          // The player also calls synthesize for:
          //   - the DP prompt (1 call)
          //   - the feedback text (1 call)
          //   - the recap segment (1 call)
          // So the first N calls correspond to the narrative segments.
          const narrativeCalls = synthCalls.slice(
            0,
            narrativeSegments.length,
          );

          expect(narrativeCalls.length).toBe(narrativeSegments.length);

          for (let i = 0; i < narrativeSegments.length; i++) {
            const seg = narrativeSegments[i];
            const call = narrativeCalls[i];
            const character = scenario.characters.get(seg.characterId)!;

            // Correct voiceId
            expect(call[0].voiceId).toBe(character.voiceId);
            // Correct text
            expect(call[0].text).toBe(seg.text);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─── Property 3 (Task 6.8): Decision Point Prompt Sequence ───
// Feature: parapod, Property 3: Decision Point Prompt Sequence
// **Validates: Requirements 3.1**

describe('Property 3: Decision Point Prompt Sequence', () => {
  it('the player reaches at_decision_point exactly M times for M decision points, in order', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(decisionPointArb, { minLength: 1, maxLength: 3 }),
        async (decisionPoints) => {
          // Interleave: narrative before each DP
          const segments: (NarrativeSegment | DecisionPoint)[] = [];
          for (const dp of decisionPoints) {
            segments.push(makeNarrativeSegment('char-1'));
            segments.push(dp);
          }

          const scenario = makeTestScenario(segments);
          const deps = makeStubDeps();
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

          // Count how many times at_decision_point appeared
          const dpPhases = phases.filter((p) => p === 'at_decision_point');
          expect(dpPhases.length).toBe(decisionPoints.length);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─── Property 6 (Task 6.9): Player Advances on Passing Evaluation ───
// Feature: parapod, Property 6: Player Advances on Passing Evaluation
// **Validates: Requirements 4.5, 5.1**

describe('Property 6: Player Advances on Passing Evaluation', () => {
  it('when evaluate returns meetsCriteria: true, the player reaches complete phase', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(decisionPointArb, { minLength: 1, maxLength: 3 }),
        async (decisionPoints) => {
          // Build scenario: narrative + DP pairs
          const segments: (NarrativeSegment | DecisionPoint)[] = [];
          for (const dp of decisionPoints) {
            segments.push(makeNarrativeSegment('char-1'));
            segments.push(dp);
          }

          const scenario = makeTestScenario(segments);
          const deps = makeStubDeps({
            evaluate: vi
              .fn()
              .mockResolvedValue({ meetsCriteria: true, rationale: 'Good' }),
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

          // The player should reach the complete phase
          expect(phases).toContain('complete');
          expect(onComplete).toHaveBeenCalledTimes(1);

          // Verify it went through playing_feedback for each DP.
          // The player emits playing_feedback twice per DP (transition + lastFeedback update),
          // so count transitions INTO playing_feedback from a different phase.
          let feedbackTransitions = 0;
          for (let i = 0; i < phases.length; i++) {
            if (
              phases[i] === 'playing_feedback' &&
              (i === 0 || phases[i - 1] !== 'playing_feedback')
            ) {
              feedbackTransitions++;
            }
          }
          expect(feedbackTransitions).toBe(decisionPoints.length);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─── Unit Tests (Task 6.10): Error Handling Paths ───

describe('ScenarioPlayer — error handling (Task 6.10)', () => {
  let onStateChange: ReturnType<typeof vi.fn>;
  let onComplete: ReturnType<typeof vi.fn>;
  let onError: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    onStateChange = vi.fn();
    onComplete = vi.fn();
    onError = vi.fn();
  });

  it('TTS error during narrative: onError called with retryable=true', async () => {
    const scenario = makeTestScenario([
      makeNarrativeSegment('char-1', 'Hello'),
      makeDecisionPoint(),
    ]);

    const deps = makeStubDeps({
      synthesize: vi.fn().mockRejectedValue(new Error('TTS API down')),
    });

    const player = new ScenarioPlayer(
      { scenario, onStateChange, onComplete, onError },
      deps,
    );

    await player.start();

    expect(onError).toHaveBeenCalled();
    const error: PlayerError = onError.mock.calls[0][0];
    expect(error.retryable).toBe(true);
    expect(error.message).toContain('TTS');
  });

  it('evaluation error: onError called', async () => {
    const scenario = makeTestScenario([
      makeNarrativeSegment('char-1', 'Hello'),
      makeDecisionPoint(),
    ]);

    const deps = makeStubDeps({
      evaluate: vi.fn().mockRejectedValue(new Error('Evaluation API error')),
    });

    const player = new ScenarioPlayer(
      { scenario, onStateChange, onComplete, onError },
      deps,
    );

    await player.start();

    expect(onError).toHaveBeenCalled();
    const error: PlayerError = onError.mock.calls[0][0];
    expect(error.message).toContain('Evaluation failed');
  });

  it('feedback TTS error: speakText fallback is called', async () => {
    const scenario = makeTestScenario([
      makeNarrativeSegment('char-1', 'Hello'),
      makeDecisionPoint(),
    ]);

    let callCount = 0;
    const speakText = vi.fn().mockResolvedValue(undefined);

    const deps = makeStubDeps({
      synthesize: vi.fn().mockImplementation(() => {
        callCount++;
        // First call = narrative segment (succeed)
        // Second call = DP prompt (succeed)
        // Third call = feedback synthesis (fail)
        if (callCount === 3) {
          return Promise.reject(new Error('Feedback TTS failed'));
        }
        return Promise.resolve(new ArrayBuffer(8));
      }),
      speakText,
    });

    const player = new ScenarioPlayer(
      { scenario, onStateChange, onComplete, onError },
      deps,
    );

    await player.start();

    // speakText should have been called as fallback for the feedback TTS failure
    expect(speakText).toHaveBeenCalled();
  });

  it('recording error: player does not crash and continues', async () => {
    const scenario = makeTestScenario([
      makeNarrativeSegment('char-1', 'Hello'),
      makeDecisionPoint(),
      makeNarrativeSegment('char-1', 'Goodbye'),
    ]);

    const deps = makeStubDeps({
      recordAudio: vi
        .fn()
        .mockRejectedValue(new Error('Microphone unavailable')),
    });

    const player = new ScenarioPlayer(
      { scenario, onStateChange, onComplete, onError },
      deps,
    );

    // Should not throw
    await player.start();

    // Player should still reach complete (it skips the DP on recording failure)
    const phases = onStateChange.mock.calls.map(
      (c: [PlayerState]) => c[0].phase,
    );
    expect(phases).toContain('complete');
  });
});
