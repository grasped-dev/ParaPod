// Feature: parapod, Property 7: Spec Validation — Required Fields, Recap Invariant, and Error Isolation
// **Validates: Requirements 5.2, 7.2, 7.4**

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { parseAndValidate, validateSpec } from '../../src/parser/validator.ts';
import type { ScenarioSpec } from '../../src/parser/types.ts';

// ─── Arbitraries (reused / adapted from roundtrip test) ───

/** Non-empty printable string */
const nonEmptyString = fc
  .stringOf(
    fc.constantFrom(
      ...'abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split(''),
    ),
    { minLength: 1, maxLength: 30 },
  )
  .filter((s) => s.trim().length > 0);

/** Generates a valid FeedbackSpec */
const feedbackSpecArb = fc.record({
  text: nonEmptyString,
});

/** Generates a valid DecisionPoint segment referencing no character */
const decisionPointArb = fc.record({
  type: fc.constant('decision_point' as const),
  promptText: nonEmptyString,
  criteria: fc.record({ description: nonEmptyString }),
  positiveFeedback: feedbackSpecArb,
  negativeFeedback: feedbackSpecArb,
});

/** Generates a valid NarrativeSegment referencing a given character id */
function narrativeSegmentArb(charId: string) {
  return fc.record({
    type: fc.constant('narrative' as const),
    characterId: fc.constant(charId),
    text: nonEmptyString,
  });
}

/** Generates a complete valid ScenarioSpec */
const validSpecArb: fc.Arbitrary<ScenarioSpec> = fc
  .tuple(
    nonEmptyString, // id
    nonEmptyString, // title
    nonEmptyString, // description
    fc.integer({ min: 1, max: 120 }), // estimatedDurationMinutes
    fc.boolean(), // preview
    nonEmptyString, // character name
    nonEmptyString, // character voiceId
    fc.array(feedbackSpecArb, { minLength: 1, maxLength: 3 }), // recap segments
  )
  .map(([id, title, description, duration, preview, charName, charVoiceId, recapSegs]) => ({
    id,
    title,
    description,
    estimatedDurationMinutes: duration,
    preview,
    characters: [{ id: 'char-0', name: charName, voiceId: charVoiceId }],
    segments: [
      { type: 'narrative' as const, characterId: 'char-0', text: 'Some narrative text' },
      {
        type: 'decision_point' as const,
        promptText: 'What would you do?',
        criteria: { description: 'Responds appropriately' },
        positiveFeedback: { text: 'Well done' },
        negativeFeedback: { text: 'Try again' },
      },
    ],
    recap: { segments: recapSegs },
  }));

// ─── Required field names that can be removed one at a time ───

const requiredTopLevelFields = [
  'title',
  'description',
  'estimatedDurationMinutes',
] as const;

// ─── Property Tests ───

describe('Property 7: Spec Validation — Required Fields, Recap Invariant, and Error Isolation', () => {
  // 1. Required field rejection
  describe('Required field rejection', () => {
    it('rejects specs with a required top-level field removed', () => {
      fc.assert(
        fc.property(
          validSpecArb,
          fc.constantFrom(...requiredTopLevelFields),
          (spec, fieldToRemove) => {
            const raw = { ...spec } as Record<string, unknown>;
            delete raw[fieldToRemove];

            const result = parseAndValidate(raw, 'test.json');
            expect(result.ok).toBe(false);
            if (!result.ok) {
              expect(result.errors.length).toBeGreaterThan(0);
              // Error should mention the missing field
              const hasFieldError = result.errors.some((e) =>
                e.toLowerCase().includes(fieldToRemove.toLowerCase()),
              );
              expect(hasFieldError).toBe(true);
            }
          },
        ),
        { numRuns: 100 },
      );
    });

    it('rejects specs with empty segments array (no segments)', () => {
      fc.assert(
        fc.property(validSpecArb, (spec) => {
          const raw = { ...spec, segments: [] };
          const result = parseAndValidate(raw, 'test.json');
          expect(result.ok).toBe(false);
          if (!result.ok) {
            expect(result.errors.some((e) => e.toLowerCase().includes('segments'))).toBe(true);
          }
        }),
        { numRuns: 100 },
      );
    });

    it('rejects specs with no decision point in segments', () => {
      fc.assert(
        fc.property(validSpecArb, (spec) => {
          // Replace segments with only narrative segments (no decision point)
          const raw = {
            ...spec,
            segments: [
              { type: 'narrative', characterId: 'char-0', text: 'Just narrative' },
            ],
          };
          const result = parseAndValidate(raw, 'test.json');
          expect(result.ok).toBe(false);
          if (!result.ok) {
            expect(
              result.errors.some((e) => e.toLowerCase().includes('decision_point')),
            ).toBe(true);
          }
        }),
        { numRuns: 100 },
      );
    });

    it('rejects specs with missing recap', () => {
      fc.assert(
        fc.property(validSpecArb, (spec) => {
          const raw = { ...spec } as Record<string, unknown>;
          delete raw.recap;
          const result = parseAndValidate(raw, 'test.json');
          expect(result.ok).toBe(false);
          if (!result.ok) {
            expect(result.errors.some((e) => e.toLowerCase().includes('recap'))).toBe(true);
          }
        }),
        { numRuns: 100 },
      );
    });
  });

  // 2. Recap invariant — recap segments count outside 1-3 range
  describe('Recap invariant', () => {
    it('rejects specs with 0 recap segments', () => {
      fc.assert(
        fc.property(validSpecArb, (spec) => {
          const raw = { ...spec, recap: { segments: [] } };
          const result = parseAndValidate(raw, 'test.json');
          expect(result.ok).toBe(false);
          if (!result.ok) {
            expect(
              result.errors.some((e) => e.toLowerCase().includes('recap.segments')),
            ).toBe(true);
          }
        }),
        { numRuns: 100 },
      );
    });

    it('rejects specs with more than 3 recap segments', () => {
      fc.assert(
        fc.property(
          validSpecArb,
          fc.integer({ min: 4, max: 10 }),
          (spec, count) => {
            const tooManyRecapSegs = Array.from({ length: count }, (_, i) => ({
              text: `Recap segment ${i}`,
            }));
            const raw = { ...spec, recap: { segments: tooManyRecapSegs } };
            const result = parseAndValidate(raw, 'test.json');
            expect(result.ok).toBe(false);
            if (!result.ok) {
              expect(
                result.errors.some((e) => e.toLowerCase().includes('recap.segments')),
              ).toBe(true);
            }
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // 3. Error isolation — valid specs pass, invalid specs fail, independently
  describe('Error isolation', () => {
    it('valid specs produce ok: true and invalid specs produce ok: false independently', () => {
      // Generate a mix of valid and invalid specs
      const invalidSpecArb = validSpecArb.map((spec) => {
        // Remove title to make it invalid
        const raw = { ...spec } as Record<string, unknown>;
        delete raw.title;
        return raw;
      });

      fc.assert(
        fc.property(
          fc.array(validSpecArb, { minLength: 1, maxLength: 5 }),
          fc.array(invalidSpecArb, { minLength: 1, maxLength: 5 }),
          (validSpecs, invalidSpecs) => {
            // Process each valid spec — should all pass
            for (const spec of validSpecs) {
              const result = parseAndValidate(spec, 'valid.json');
              expect(result.ok).toBe(true);
            }

            // Process each invalid spec — should all fail
            for (const spec of invalidSpecs) {
              const result = parseAndValidate(spec, 'invalid.json');
              expect(result.ok).toBe(false);
            }

            // Now interleave them and verify isolation:
            // processing an invalid spec doesn't corrupt subsequent valid spec results
            const interleaved: Array<{ raw: unknown; shouldPass: boolean }> = [];
            const maxLen = Math.max(validSpecs.length, invalidSpecs.length);
            for (let i = 0; i < maxLen; i++) {
              if (i < invalidSpecs.length) {
                interleaved.push({ raw: invalidSpecs[i], shouldPass: false });
              }
              if (i < validSpecs.length) {
                interleaved.push({ raw: validSpecs[i], shouldPass: true });
              }
            }

            for (const { raw, shouldPass } of interleaved) {
              const result = parseAndValidate(raw, 'mixed.json');
              expect(result.ok).toBe(shouldPass);
            }
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // 4. Never throws — arbitrary unknown values never cause an exception
  describe('Never throws', () => {
    it('validateSpec never throws on arbitrary unknown values', () => {
      const arbitraryUnknown = fc.oneof(
        fc.string(),
        fc.integer(),
        fc.double(),
        fc.boolean(),
        fc.constant(null),
        fc.constant(undefined),
        fc.array(fc.anything()),
        fc.anything(),
      );

      fc.assert(
        fc.property(arbitraryUnknown, (input) => {
          // Must not throw — always returns a result
          const result = validateSpec(input);
          expect(result).toBeDefined();
          expect(typeof result).toBe('object');
          expect('valid' in result).toBe(true);

          if (result.valid) {
            expect(result.spec).toBeDefined();
          } else {
            expect(Array.isArray(result.errors)).toBe(true);
            expect(result.errors.length).toBeGreaterThan(0);
          }
        }),
        { numRuns: 100 },
      );
    });

    it('parseAndValidate never throws on arbitrary unknown values', () => {
      const arbitraryUnknown = fc.oneof(
        fc.string(),
        fc.integer(),
        fc.double(),
        fc.boolean(),
        fc.constant(null),
        fc.constant(undefined),
        fc.array(fc.anything()),
        fc.anything(),
      );

      fc.assert(
        fc.property(arbitraryUnknown, (input) => {
          // Must not throw — always returns a ParseResult
          const result = parseAndValidate(input, 'fuzz.json');
          expect(result).toBeDefined();
          expect(typeof result).toBe('object');
          expect('ok' in result).toBe(true);

          if (result.ok) {
            expect(result.scenario).toBeDefined();
          } else {
            expect(result.filename).toBe('fuzz.json');
            expect(Array.isArray(result.errors)).toBe(true);
            expect(result.errors.length).toBeGreaterThan(0);
          }
        }),
        { numRuns: 100 },
      );
    });
  });
});
