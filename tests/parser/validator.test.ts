import { describe, it, expect } from 'vitest';
import { validateSpec, parseAndValidate } from '../../src/parser/validator.ts';
import type { ScenarioSpec } from '../../src/parser/types.ts';

// ─── Helper: minimal valid ScenarioSpec ───

function makeValidSpec(): ScenarioSpec {
  return {
    id: 'test-scenario',
    title: 'Test Scenario',
    description: 'A test scenario for validation',
    estimatedDurationMinutes: 10,
    preview: false,
    characters: [
      { id: 'char-1', name: 'Alice', voiceId: 'voice-alice' },
    ],
    segments: [
      { type: 'narrative', characterId: 'char-1', text: 'Hello there.' },
      {
        type: 'decision_point',
        promptText: 'What would you do?',
        criteria: { description: 'Responds with empathy' },
        positiveFeedback: { text: 'Great job!' },
        negativeFeedback: { text: 'Try again.' },
      },
    ],
    recap: {
      segments: [{ text: 'Key takeaway: be empathetic.' }],
    },
  };
}

// ─── validateSpec ───

describe('validateSpec', () => {
  it('returns valid: true for a fully valid spec', () => {
    const result = validateSpec(makeValidSpec());
    expect(result.valid).toBe(true);
  });

  it('returns error mentioning "id" when id is missing', () => {
    const spec = makeValidSpec();
    delete (spec as Record<string, unknown>).id;
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('id'))).toBe(true);
    }
  });

  it('returns error mentioning "title" when title is missing', () => {
    const spec = makeValidSpec();
    delete (spec as Record<string, unknown>).title;
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('title'))).toBe(true);
    }
  });

  it('returns error mentioning "description" when description is missing', () => {
    const spec = makeValidSpec();
    delete (spec as Record<string, unknown>).description;
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('description'))).toBe(true);
    }
  });

  it('returns error mentioning "estimatedDurationMinutes" when missing', () => {
    const spec = makeValidSpec();
    delete (spec as Record<string, unknown>).estimatedDurationMinutes;
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('estimateddurationminutes'))).toBe(true);
    }
  });

  it('returns error mentioning "preview" when preview is missing', () => {
    const spec = makeValidSpec();
    delete (spec as Record<string, unknown>).preview;
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('preview'))).toBe(true);
    }
  });

  it('returns error mentioning "characters" when characters array is empty', () => {
    const spec = makeValidSpec();
    spec.characters = [];
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('characters'))).toBe(true);
    }
  });

  it('returns error mentioning "voiceId" when a character is missing voiceId', () => {
    const spec = makeValidSpec();
    delete (spec.characters[0] as Record<string, unknown>).voiceId;
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('voiceid'))).toBe(true);
    }
  });

  it('returns error mentioning "segments" when segments array is empty', () => {
    const spec = makeValidSpec();
    spec.segments = [];
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('segments'))).toBe(true);
    }
  });

  it('returns error mentioning "decision_point" when no decision point segment exists', () => {
    const spec = makeValidSpec();
    spec.segments = [
      { type: 'narrative', characterId: 'char-1', text: 'Just narrative.' },
    ];
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('decision_point'))).toBe(true);
    }
  });

  it('returns error mentioning "characterId" when narrative references invalid character', () => {
    const spec = makeValidSpec();
    spec.segments = [
      { type: 'narrative', characterId: 'nonexistent', text: 'Hello.' },
      {
        type: 'decision_point',
        promptText: 'What would you do?',
        criteria: { description: 'Responds with empathy' },
        positiveFeedback: { text: 'Great!' },
        negativeFeedback: { text: 'Try again.' },
      },
    ];
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('characterid'))).toBe(true);
    }
  });

  it('returns error mentioning "promptText" when decision point is missing promptText', () => {
    const spec = makeValidSpec();
    const dp = spec.segments.find((s) => s.type === 'decision_point')!;
    delete (dp as Record<string, unknown>).promptText;
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('prompttext'))).toBe(true);
    }
  });

  it('returns error mentioning "criteria.description" when criteria description is missing', () => {
    const spec = makeValidSpec();
    const dp = spec.segments.find((s) => s.type === 'decision_point')! as Record<string, unknown>;
    dp.criteria = {};
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('criteria.description'))).toBe(true);
    }
  });

  it('returns error mentioning "recap.segments" when recap has 0 segments', () => {
    const spec = makeValidSpec();
    spec.recap = { segments: [] };
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('recap.segments'))).toBe(true);
    }
  });

  it('returns error mentioning "recap.segments" when recap has 4 segments (max 3)', () => {
    const spec = makeValidSpec();
    spec.recap = {
      segments: [
        { text: 'One' },
        { text: 'Two' },
        { text: 'Three' },
        { text: 'Four' },
      ],
    };
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.toLowerCase().includes('recap.segments'))).toBe(true);
    }
  });

  it('returns error when input is not an object', () => {
    const result = validateSpec('not an object');
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it('collects multiple errors in a single validation', () => {
    const spec = makeValidSpec();
    delete (spec as Record<string, unknown>).id;
    delete (spec as Record<string, unknown>).title;
    const result = validateSpec(spec);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.length).toBeGreaterThanOrEqual(2);
      expect(result.errors.some((e) => e.toLowerCase().includes('id'))).toBe(true);
      expect(result.errors.some((e) => e.toLowerCase().includes('title'))).toBe(true);
    }
  });
});

// ─── parseAndValidate ───

describe('parseAndValidate', () => {
  it('returns ok: true with ScenarioObject (characters as Map) for valid spec', () => {
    const spec = makeValidSpec();
    const result = parseAndValidate(spec, 'test.json');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.scenario.id).toBe('test-scenario');
      expect(result.scenario.characters).toBeInstanceOf(Map);
      expect(result.scenario.characters.get('char-1')).toEqual({
        id: 'char-1',
        name: 'Alice',
        voiceId: 'voice-alice',
      });
    }
  });

  it('returns ok: false with filename and errors for invalid spec', () => {
    const spec = makeValidSpec();
    delete (spec as Record<string, unknown>).id;
    const result = parseAndValidate(spec, 'bad-spec.json');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.filename).toBe('bad-spec.json');
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });
});
