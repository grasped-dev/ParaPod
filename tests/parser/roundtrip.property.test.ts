// Feature: parapod, Property 1: Scenario Spec Round-Trip
// **Validates: Requirements 7.5**

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { parseAndValidate } from '../../src/parser/validator.ts';
import { serialize } from '../../src/parser/serializer.ts';
import type { ScenarioSpec, Character, NarrativeSegment, DecisionPoint, FeedbackSpec } from '../../src/parser/types.ts';

// ─── Arbitraries ───

/** Generates a non-empty alphanumeric kebab-case string (e.g. "abc-def-123") */
const kebabCaseId = fc
  .array(
    fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 8 }),
    { minLength: 1, maxLength: 3 },
  )
  .map((parts) => parts.join('-'));

/** Generates a non-empty printable string (no leading/trailing whitespace-only) */
const nonEmptyString = fc.stringOf(
  fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')),
  { minLength: 1, maxLength: 40 },
).filter((s) => s.trim().length > 0);

/** Generates a valid Character with a unique id */
function characterArb(id: string): fc.Arbitrary<Character> {
  return fc.record({
    id: fc.constant(id),
    name: nonEmptyString,
    voiceId: nonEmptyString,
  });
}

/** Generates a FeedbackSpec */
const feedbackSpecArb: fc.Arbitrary<FeedbackSpec> = fc.record({
  text: nonEmptyString,
});

/** Generates a NarrativeSegment referencing one of the given character ids */
function narrativeSegmentArb(characterIds: string[]): fc.Arbitrary<NarrativeSegment> {
  return fc.record({
    type: fc.constant('narrative' as const),
    characterId: fc.constantFrom(...characterIds),
    text: nonEmptyString,
  });
}

/** Generates a DecisionPoint */
const decisionPointArb: fc.Arbitrary<DecisionPoint> = fc.record({
  type: fc.constant('decision_point' as const),
  promptText: nonEmptyString,
  criteria: fc.record({
    description: nonEmptyString,
  }),
  positiveFeedback: feedbackSpecArb,
  negativeFeedback: feedbackSpecArb,
});

/** Generates a valid ScenarioSpec with 1-3 characters, mixed segments, and a recap */
const scenarioSpecArb: fc.Arbitrary<ScenarioSpec> = fc
  .integer({ min: 1, max: 3 })
  .chain((numChars) => {
    // Generate unique character ids
    const charIds = Array.from({ length: numChars }, (_, i) => `char-${i}`);

    return fc
      .tuple(
        kebabCaseId,
        nonEmptyString,
        nonEmptyString,
        fc.integer({ min: 1, max: 120 }),
        fc.boolean(),
        // Characters — one per id
        fc.tuple(...charIds.map((id) => characterArb(id))),
        // Segments: 0-3 narrative segments before a mandatory decision point, then 0-2 more mixed
        fc.tuple(
          fc.array(narrativeSegmentArb(charIds), { minLength: 0, maxLength: 3 }),
          decisionPointArb,
          fc.array(
            fc.oneof(narrativeSegmentArb(charIds), decisionPointArb),
            { minLength: 0, maxLength: 2 },
          ),
        ),
        // Recap: 1-3 FeedbackSpec segments
        fc.array(feedbackSpecArb, { minLength: 1, maxLength: 3 }),
      )
      .map(([id, title, description, duration, preview, characters, segmentParts, recapSegments]) => {
        const [preNarrative, mandatoryDP, postSegments] = segmentParts;
        const segments = [...preNarrative, mandatoryDP, ...postSegments];

        return {
          id,
          title,
          description,
          estimatedDurationMinutes: duration,
          preview,
          characters: characters as Character[],
          segments,
          recap: { segments: recapSegments },
        } satisfies ScenarioSpec;
      });
  });

// ─── Helpers ───

/** Converts a ScenarioObject's characters Map to a sorted array for deep equality comparison */
function scenarioObjectToComparable(scenario: { characters: Map<string, Character>; [key: string]: unknown }) {
  const { characters, ...rest } = scenario;
  return {
    ...rest,
    characters: Array.from(characters.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, char]) => char),
  };
}

// ─── Property Test ───

describe('Property 1: Scenario Spec Round-Trip', () => {
  it('parse → serialize → parse produces an equivalent ScenarioObject', () => {
    fc.assert(
      fc.property(scenarioSpecArb, (spec) => {
        // Step a: Parse the spec
        const result1 = parseAndValidate(spec, 'roundtrip-test.json');
        expect(result1.ok).toBe(true);
        if (!result1.ok) return;

        // Step b: Serialize back to ScenarioSpec
        const serialized = serialize(result1.scenario);

        // Step c: Parse the serialized spec again
        const result2 = parseAndValidate(serialized, 'roundtrip-test-2.json');
        expect(result2.ok).toBe(true);
        if (!result2.ok) return;

        // Step d: Compare the two ScenarioObjects (converting Maps to sorted arrays)
        const comparable1 = scenarioObjectToComparable(result1.scenario);
        const comparable2 = scenarioObjectToComparable(result2.scenario);

        expect(comparable2).toEqual(comparable1);
      }),
      { numRuns: 100 },
    );
  });
});
