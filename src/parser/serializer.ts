import type { ScenarioObject, ScenarioSpec } from './types.ts';

/**
 * Converts a ScenarioObject (in-memory parsed form) back to a ScenarioSpec
 * (raw spec format suitable for JSON serialization).
 *
 * Characters are converted from Map<string, Character> to Character[],
 * sorted by `id` for deterministic output. All other fields are copied as-is.
 */
export function serialize(scenario: ScenarioObject): ScenarioSpec {
  const characters = Array.from(scenario.characters.values()).sort((a, b) =>
    a.id.localeCompare(b.id),
  );

  return {
    id: scenario.id,
    title: scenario.title,
    description: scenario.description,
    estimatedDurationMinutes: scenario.estimatedDurationMinutes,
    preview: scenario.preview,
    characters,
    segments: scenario.segments,
    recap: scenario.recap,
  };
}
