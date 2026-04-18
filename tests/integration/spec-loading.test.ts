import { describe, it, expect } from 'vitest';
import { parseAndValidate } from '../../src/parser/validator.ts';
import type { ScenarioSpec } from '../../src/parser/types.ts';

function makeValidSpec(id: string): ScenarioSpec {
  return {
    id,
    title: `Scenario ${id}`,
    description: `Description for ${id}`,
    estimatedDurationMinutes: 10,
    preview: false,
    characters: [{ id: 'char-1', name: 'Alice', voiceId: 'voice-alice' }],
    segments: [
      { type: 'narrative', characterId: 'char-1', text: 'Hello.' },
      {
        type: 'decision_point',
        promptText: 'What would you do?',
        criteria: { description: 'Respond appropriately' },
        positiveFeedback: { text: 'Great!' },
        negativeFeedback: { text: 'Try again.' },
      },
    ],
    recap: { segments: [{ text: 'Key takeaway.' }] },
  };
}

describe('Spec loading integration', () => {
  it('N valid specs → N scenarios loaded', () => {
    const specs = [
      makeValidSpec('scenario-1'),
      makeValidSpec('scenario-2'),
      makeValidSpec('scenario-3'),
    ];

    const results = specs.map((spec, i) => parseAndValidate(spec, `spec-${i}.json`));
    const validResults = results.filter((r) => r.ok);

    expect(validResults).toHaveLength(3);
  });

  it('N valid + 1 invalid → N scenarios loaded, no crash', () => {
    const validSpecs = [
      makeValidSpec('scenario-1'),
      makeValidSpec('scenario-2'),
      makeValidSpec('scenario-3'),
    ];
    const invalidSpec = { id: 'bad', title: '' }; // Missing required fields

    const allSpecs = [...validSpecs, invalidSpec];
    const results = allSpecs.map((spec, i) => parseAndValidate(spec, `spec-${i}.json`));

    const validResults = results.filter((r) => r.ok);
    const invalidResults = results.filter((r) => !r.ok);

    expect(validResults).toHaveLength(3);
    expect(invalidResults).toHaveLength(1);
    // No crash — all results are ParseResult objects
    expect(results).toHaveLength(4);
  });

  it('all invalid specs → 0 scenarios, no crash', () => {
    const invalidSpecs = [
      { title: '' },
      { id: 123 },
      null,
      'not an object',
    ];

    const results = invalidSpecs.map((spec, i) => parseAndValidate(spec, `bad-${i}.json`));
    const validResults = results.filter((r) => r.ok);

    expect(validResults).toHaveLength(0);
    expect(results).toHaveLength(4);
    // All results should be ok: false
    for (const r of results) {
      expect(r.ok).toBe(false);
    }
  });
});
