// Feature: parapod, fast-check smoke test
import { describe, it } from 'vitest';
import * as fc from 'fast-check';

describe('fast-check configuration', () => {
  it('should run property-based tests', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => {
        return a + b === b + a; // commutativity
      }),
      { numRuns: 100 }
    );
  });
});
