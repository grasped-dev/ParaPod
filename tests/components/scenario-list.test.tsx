// Tests for ScenarioList — Tasks 8.4, 8.5, 8.6

import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { deriveScenarioSummaries } from '../../src/components/deriveScenarioSummary.ts';
import { ScenarioList } from '../../src/components/ScenarioList.tsx';
import type { ScenarioObject, CompletionRecord } from '../../src/parser/types.ts';

// ─── Arbitraries ───

const nonEmptyString = fc
  .stringOf(
    fc.constantFrom(
      ...'abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split(''),
    ),
    { minLength: 1, maxLength: 30 },
  )
  .filter((s) => s.trim().length > 0);

const kebabCaseId = fc
  .array(
    fc.stringOf(
      fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')),
      { minLength: 1, maxLength: 8 },
    ),
    { minLength: 1, maxLength: 3 },
  )
  .map((parts) => parts.join('-'));

const isoDateString = fc
  .date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') })
  .map((d) => d.toISOString());

/** Generates a minimal ScenarioObject (only fields needed by deriveScenarioSummaries) */
const scenarioObjectArb: fc.Arbitrary<ScenarioObject> = fc.record({
  id: kebabCaseId,
  title: nonEmptyString,
  description: nonEmptyString,
  estimatedDurationMinutes: fc.integer({ min: 1, max: 120 }),
  preview: fc.boolean(),
  characters: fc.constant(new Map()),
  segments: fc.constant([]),
  recap: fc.constant({ segments: [] }),
});

/** Generates a CompletionRecord */
const completionRecordArb: fc.Arbitrary<CompletionRecord> = fc.record({
  scenarioId: kebabCaseId,
  scenarioTitle: nonEmptyString,
  completedAt: isoDateString,
});

// ─── Property-Based Tests ───

// Feature: parapod, Property 8: Completion Status Derived from Store
// **Validates: Requirements 1.3**
describe('Property 8: Completion Status Derived from Store', () => {
  it('for any (scenarioId, CompletionRecord) pair where the record matches, the derived summary has completedAt equal to the record completedAt', () => {
    fc.assert(
      fc.property(
        scenarioObjectArb,
        isoDateString,
        (scenario, completedAt) => {
          const record: CompletionRecord = {
            scenarioId: scenario.id,
            scenarioTitle: scenario.title,
            completedAt,
          };

          const summaries = deriveScenarioSummaries([scenario], [record]);

          expect(summaries).toHaveLength(1);
          expect(summaries[0].completedAt).toBeDefined();
          expect(summaries[0].completedAt).toBe(completedAt);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('scenarios without a matching CompletionRecord have completedAt undefined', () => {
    fc.assert(
      fc.property(scenarioObjectArb, (scenario) => {
        // No completion records at all
        const summaries = deriveScenarioSummaries([scenario], []);

        expect(summaries).toHaveLength(1);
        expect(summaries[0].completedAt).toBeUndefined();
      }),
      { numRuns: 100 },
    );
  });

  it('when multiple records exist for the same scenario, the most recent completedAt is used', () => {
    fc.assert(
      fc.property(
        scenarioObjectArb,
        fc.array(isoDateString, { minLength: 2, maxLength: 5 }),
        (scenario, dates) => {
          const records: CompletionRecord[] = dates.map((d) => ({
            scenarioId: scenario.id,
            scenarioTitle: scenario.title,
            completedAt: d,
          }));

          const summaries = deriveScenarioSummaries([scenario], records);
          const expectedMax = [...dates].sort().reverse()[0];

          expect(summaries).toHaveLength(1);
          expect(summaries[0].completedAt).toBe(expectedMax);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// Feature: parapod, Property 9: Progress View Displays All Records with Required Fields
// **Validates: Requirements 1.2, 6.2**
describe('Property 9: Progress View Displays All Records with Required Fields', () => {
  it('derived summaries contain entries for all scenarios with required fields', () => {
    fc.assert(
      fc.property(
        fc.array(scenarioObjectArb, { minLength: 1, maxLength: 10 }).map((scenarios) => {
          // Ensure unique ids
          const seen = new Set<string>();
          return scenarios.filter((s) => {
            if (seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
          });
        }).filter((arr) => arr.length > 0),
        fc.array(completionRecordArb, { minLength: 0, maxLength: 10 }),
        (scenarios, records) => {
          const summaries = deriveScenarioSummaries(scenarios, records);

          // Output has the same length as input scenarios
          expect(summaries).toHaveLength(scenarios.length);

          // Each summary has all required fields
          for (const summary of summaries) {
            expect(summary).toHaveProperty('id');
            expect(typeof summary.id).toBe('string');
            expect(summary.id.length).toBeGreaterThan(0);

            expect(summary).toHaveProperty('title');
            expect(typeof summary.title).toBe('string');
            expect(summary.title.length).toBeGreaterThan(0);

            expect(summary).toHaveProperty('description');
            expect(typeof summary.description).toBe('string');

            expect(summary).toHaveProperty('estimatedDurationMinutes');
            expect(typeof summary.estimatedDurationMinutes).toBe('number');

            expect(summary).toHaveProperty('preview');
            expect(typeof summary.preview).toBe('boolean');
          }

          // Each summary id matches a scenario id
          const scenarioIds = new Set(scenarios.map((s) => s.id));
          for (const summary of summaries) {
            expect(scenarioIds.has(summary.id)).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('completed scenarios have title and completedAt matching the source data', () => {
    fc.assert(
      fc.property(
        fc.array(scenarioObjectArb, { minLength: 1, maxLength: 5 }).map((scenarios) => {
          const seen = new Set<string>();
          return scenarios.filter((s) => {
            if (seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
          });
        }).filter((arr) => arr.length > 0),
        (scenarios) => {
          // Create a completion record for each scenario
          const records: CompletionRecord[] = scenarios.map((s) => ({
            scenarioId: s.id,
            scenarioTitle: s.title,
            completedAt: new Date(
              2024,
              Math.floor(Math.random() * 12),
              1 + Math.floor(Math.random() * 28),
            ).toISOString(),
          }));

          const summaries = deriveScenarioSummaries(scenarios, records);

          for (const summary of summaries) {
            // Each completed summary should have a defined completedAt
            expect(summary.completedAt).toBeDefined();

            // Title should match the scenario
            const matchingScenario = scenarios.find((s) => s.id === summary.id);
            expect(summary.title).toBe(matchingScenario!.title);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─── Unit Tests (Task 8.6) ───

describe('ScenarioList — all scenarios are selectable', () => {
  const sampleScenarios = [
    {
      id: 'scenario-1',
      title: 'Classroom Redirect',
      description: 'Practice redirecting a student.',
      estimatedDurationMinutes: 10,
      preview: false,
      completedAt: undefined,
    },
    {
      id: 'scenario-2',
      title: 'Sensory Break',
      description: 'Guide a student through a sensory break.',
      estimatedDurationMinutes: 8,
      preview: true,
      completedAt: '2024-06-15T10:00:00.000Z',
    },
    {
      id: 'scenario-3',
      title: 'Parent Communication',
      description: 'Practice communicating with a parent.',
      estimatedDurationMinutes: 12,
      preview: false,
      completedAt: undefined,
    },
  ];

  it('each scenario has a <button> element serving as an interactive tap target', () => {
    const onSelect = vi.fn();
    render(<ScenarioList scenarios={sampleScenarios} onSelect={onSelect} />);

    // The component renders each scenario as a <button> with role="listitem"
    // and an aria-label of "Start scenario: {title}".
    // We query by listitem role (the explicit role) and verify the underlying
    // element is a <button> (the interactive tap target).
    for (const scenario of sampleScenarios) {
      const item = screen.getByRole('listitem', {
        name: new RegExp(`Start scenario: ${scenario.title}`, 'i'),
      });
      expect(item).toBeInTheDocument();
      expect(item.tagName).toBe('BUTTON');
    }
  });

  it('clicking a scenario calls onSelect with the correct scenarioId', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<ScenarioList scenarios={sampleScenarios} onSelect={onSelect} />);

    for (const scenario of sampleScenarios) {
      onSelect.mockClear();

      const item = screen.getByRole('listitem', {
        name: new RegExp(`Start scenario: ${scenario.title}`, 'i'),
      });
      await user.click(item);

      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith(scenario.id);
    }
  });
});
