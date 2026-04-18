import { describe, it, expect } from 'vitest';
import { validateSpec } from '../src/parser/validator.ts';
import { parseAndValidate } from '../src/parser/validator.ts';

import transitionRefusal from '../content/scenarios/transition-refusal.json';
import preCrisisDeEscalation from '../content/scenarios/pre-crisis-de-escalation.json';
import behaviorPlanImplementation from '../content/scenarios/behavior-plan-implementation.json';
import aacSupport from '../content/scenarios/aac-support.json';
import lunchSupervision from '../content/scenarios/lunch-supervision.json';
import busArrival from '../content/scenarios/bus-arrival.json';
import fireDrill from '../content/scenarios/fire-drill.json';

const voicedSpecs = [
  { name: 'transition-refusal', spec: transitionRefusal },
  { name: 'pre-crisis-de-escalation', spec: preCrisisDeEscalation },
  { name: 'behavior-plan-implementation', spec: behaviorPlanImplementation },
  { name: 'aac-support', spec: aacSupport },
];

const previewSpecs = [
  { name: 'lunch-supervision', spec: lunchSupervision },
  { name: 'bus-arrival', spec: busArrival },
  { name: 'fire-drill', spec: fireDrill },
];

describe('Voiced scenario specs validation', () => {
  for (const { name, spec } of voicedSpecs) {
    it(`${name} passes validation`, () => {
      const result = validateSpec(spec);
      if (!result.valid) {
        console.error(`Validation errors for ${name}:`, result.errors);
      }
      expect(result.valid).toBe(true);
    });

    it(`${name} has preview: false`, () => {
      expect((spec as any).preview).toBe(false);
    });

    it(`${name} has audioFile paths on narrative segments`, () => {
      const narrativeSegments = (spec as any).segments.filter(
        (s: any) => s.type === 'narrative',
      );
      for (const seg of narrativeSegments) {
        expect(seg.audioFile).toBeDefined();
        expect(typeof seg.audioFile).toBe('string');
        expect(seg.audioFile).toMatch(/^\/audio\//);
      }
    });

    it(`${name} parses and validates successfully`, () => {
      const result = parseAndValidate(spec, `${name}.json`);
      expect(result.ok).toBe(true);
    });
  }
});

describe('Preview scenario specs validation', () => {
  for (const { name, spec } of previewSpecs) {
    it(`${name} passes validation`, () => {
      const result = validateSpec(spec);
      if (!result.valid) {
        console.error(`Validation errors for ${name}:`, result.errors);
      }
      expect(result.valid).toBe(true);
    });

    it(`${name} has preview: true`, () => {
      expect((spec as any).preview).toBe(true);
    });

    it(`${name} parses and validates successfully`, () => {
      const result = parseAndValidate(spec, `${name}.json`);
      expect(result.ok).toBe(true);
    });
  }
});

describe('Scenario content requirements', () => {
  const allSpecs = [...voicedSpecs, ...previewSpecs];

  it('there are exactly 4 voiced scenarios', () => {
    expect(voicedSpecs).toHaveLength(4);
  });

  it('there are exactly 3 preview scenarios', () => {
    expect(previewSpecs).toHaveLength(3);
  });

  for (const { name, spec } of allSpecs) {
    it(`${name} has at least 2 decision points`, () => {
      const dps = (spec as any).segments.filter(
        (s: any) => s.type === 'decision_point',
      );
      expect(dps.length).toBeGreaterThanOrEqual(2);
    });

    it(`${name} has 2-3 characters`, () => {
      const chars = (spec as any).characters;
      expect(chars.length).toBeGreaterThanOrEqual(2);
      expect(chars.length).toBeLessThanOrEqual(3);
    });

    it(`${name} has 1-3 recap segments`, () => {
      const recapSegs = (spec as any).recap.segments;
      expect(recapSegs.length).toBeGreaterThanOrEqual(1);
      expect(recapSegs.length).toBeLessThanOrEqual(3);
    });

    it(`${name} has a realistic duration (5-15 min)`, () => {
      const duration = (spec as any).estimatedDurationMinutes;
      expect(duration).toBeGreaterThanOrEqual(5);
      expect(duration).toBeLessThanOrEqual(15);
    });
  }
});
