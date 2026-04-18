import type { ParseResult } from './types.ts';
import { parseAndValidate } from './validator.ts';

/**
 * Loads all scenario spec JSON files from content/scenarios/ using Vite's glob import.
 * Returns ParseResult[] — valid specs are included, invalid specs produce error results.
 * Never throws an exception.
 */
export async function loadAllSpecs(): Promise<ParseResult[]> {
  const results: ParseResult[] = [];

  try {
    // Vite glob import — eagerly loads all JSON files from content/scenarios/
    const specModules = import.meta.glob('/content/scenarios/*.json', { eager: true });

    for (const [path, module] of Object.entries(specModules)) {
      const filename = path.split('/').pop() ?? path;
      try {
        // Vite imports JSON as { default: ... }
        const raw = (module as { default: unknown }).default ?? module;
        const result = parseAndValidate(raw, filename);
        results.push(result);
        if (!result.ok) {
          console.error(`[ParaPod] Invalid spec "${filename}":`, result.errors);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[ParaPod] Failed to parse "${filename}":`, message);
        results.push({ ok: false, filename, errors: [message] });
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[ParaPod] Failed to load spec files:', message);
  }

  return results;
}
