import type { CompletionRecord } from '../parser/types.ts';

const STORAGE_KEY = 'parapod:completions';

export class CompletionStore {
  /**
   * Returns all completion records sorted by completedAt descending (most recent first).
   */
  getAll(): CompletionRecord[] {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    try {
      const records: CompletionRecord[] = JSON.parse(raw);
      return records.sort(
        (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
      );
    } catch {
      return [];
    }
  }

  /**
   * Saves a completion record to the store.
   * Returns true on success, false if the write failed (e.g. QuotaExceededError).
   */
  save(record: CompletionRecord): boolean {
    try {
      const existing = this.getAll();
      existing.push(record);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
      return true;
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        console.warn('CompletionStore: localStorage quota exceeded, record not saved.');
      } else {
        console.warn('CompletionStore: failed to save record.', error);
      }
      return false;
    }
  }

  /**
   * Removes all completion records from the store.
   */
  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  }
}
