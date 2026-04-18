// Tests for CompletionStore — Tasks 3.2, 3.3, 3.4, 3.5, 3.6

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { CompletionStore } from '../../src/storage/index.ts';
import type { CompletionRecord } from '../../src/parser/types.ts';

// ─── Arbitraries ───

const nonEmptyString = fc.stringOf(
  fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')),
  { minLength: 1, maxLength: 30 },
).filter((s) => s.trim().length > 0);

const completionRecordArb: fc.Arbitrary<CompletionRecord> = fc.record({
  scenarioId: nonEmptyString,
  scenarioTitle: nonEmptyString,
  completedAt: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }).map((d) => d.toISOString()),
});

// ─── Setup ───

beforeEach(() => {
  localStorage.clear();
});

// ─── Unit Tests (Task 3.2) ───

describe('CompletionStore — unit tests', () => {
  it('getAll returns empty array when no records saved', () => {
    const store = new CompletionStore();
    expect(store.getAll()).toEqual([]);
  });

  it('save a single record → getAll returns it', () => {
    const store = new CompletionStore();
    const record: CompletionRecord = {
      scenarioId: 'scenario-1',
      scenarioTitle: 'Test Scenario',
      completedAt: new Date('2024-06-15T10:00:00Z').toISOString(),
    };

    store.save(record);
    const all = store.getAll();

    expect(all).toHaveLength(1);
    expect(all[0]).toEqual(record);
  });

  it('save multiple records → getAll returns all of them', () => {
    const store = new CompletionStore();
    const records: CompletionRecord[] = [
      { scenarioId: 'a', scenarioTitle: 'Scenario A', completedAt: new Date('2024-01-01').toISOString() },
      { scenarioId: 'b', scenarioTitle: 'Scenario B', completedAt: new Date('2024-02-01').toISOString() },
      { scenarioId: 'c', scenarioTitle: 'Scenario C', completedAt: new Date('2024-03-01').toISOString() },
    ];

    for (const r of records) {
      store.save(r);
    }

    const all = store.getAll();
    expect(all).toHaveLength(3);

    // All records should be present (order may differ due to sorting)
    for (const r of records) {
      expect(all).toContainEqual(r);
    }
  });

  it('clear removes all records', () => {
    const store = new CompletionStore();
    store.save({ scenarioId: 'x', scenarioTitle: 'X', completedAt: new Date().toISOString() });
    store.save({ scenarioId: 'y', scenarioTitle: 'Y', completedAt: new Date().toISOString() });

    store.clear();

    expect(store.getAll()).toEqual([]);
  });
});

// ─── QuotaExceededError Test (Task 3.6) ───

describe('CompletionStore — QuotaExceededError handling', () => {
  it('save returns false and does not crash when localStorage.setItem throws QuotaExceededError', () => {
    const store = new CompletionStore();
    const record: CompletionRecord = {
      scenarioId: 'quota-test',
      scenarioTitle: 'Quota Test',
      completedAt: new Date().toISOString(),
    };

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      const err = new DOMException('Storage quota exceeded', 'QuotaExceededError');
      throw err;
    });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = store.save(record);

    expect(result).toBe(false);
    expect(warnSpy).toHaveBeenCalled();

    setItemSpy.mockRestore();
    warnSpy.mockRestore();
  });
});

// ─── Property-Based Tests ───

// Feature: parapod, Property 11: Completion Record Persistence Round-Trip
// **Validates: Requirements 5.3, 6.1, 6.4**
describe('Property 11: Completion Record Persistence Round-Trip', () => {
  it('save(record) then re-initialize store → getAll contains matching record', () => {
    fc.assert(
      fc.property(completionRecordArb, (record) => {
        localStorage.clear();

        // Save with one store instance
        const store1 = new CompletionStore();
        store1.save(record);

        // Re-initialize (simulates new session reading from localStorage)
        const store2 = new CompletionStore();
        const all = store2.getAll();

        // Should contain a record matching scenarioId and completedAt
        const match = all.find(
          (r) => r.scenarioId === record.scenarioId && r.completedAt === record.completedAt,
        );
        expect(match).toBeDefined();
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: parapod, Property 12: Clear Empties the Store
// **Validates: Requirements 6.5**
describe('Property 12: Clear Empties the Store', () => {
  it('for any number of saved records, clear() then getAll() returns empty array', () => {
    fc.assert(
      fc.property(fc.array(completionRecordArb, { minLength: 0, maxLength: 20 }), (records) => {
        localStorage.clear();

        const store = new CompletionStore();
        for (const r of records) {
          store.save(r);
        }

        store.clear();

        expect(store.getAll()).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: parapod, Property 10: Completion Records Sorted Most-Recent First
// **Validates: Requirements 6.3**
describe('Property 10: Completion Records Sorted Most-Recent First', () => {
  it('getAll() returns records in descending order by completedAt', () => {
    fc.assert(
      fc.property(
        fc.array(completionRecordArb, { minLength: 1, maxLength: 20 }),
        (records) => {
          localStorage.clear();

          const store = new CompletionStore();
          for (const r of records) {
            store.save(r);
          }

          const all = store.getAll();

          // Verify descending order: each record's completedAt >= next record's completedAt
          for (let i = 0; i < all.length - 1; i++) {
            const current = new Date(all[i].completedAt).getTime();
            const next = new Date(all[i + 1].completedAt).getTime();
            expect(current).toBeGreaterThanOrEqual(next);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
