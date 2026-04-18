import type { ScenarioObject, ScenarioSummary, CompletionRecord } from '../parser/types.ts';

const SKILL_TAGS: Record<string, string> = {
  'sensory-break': 'De-escalation',
  'transition-refusal': 'Transitions',
  'pre-crisis-de-escalation': 'De-escalation',
  'behavior-plan-implementation': 'Behavior Plans',
  'aac-support': 'AAC',
  'lunch-supervision': 'Routines',
  'bus-arrival': 'Routines',
  'fire-drill': 'Safety',
  'sensory-overload': 'De-escalation',
};

/**
 * Derives ScenarioSummary objects from parsed ScenarioObjects and completion records.
 * Completed scenarios include the completedAt date from the most recent matching record.
 * Skill tags are derived from the scenario ID using the SKILL_TAGS map.
 */
export function deriveScenarioSummaries(
  scenarios: ScenarioObject[],
  completionRecords: CompletionRecord[],
): ScenarioSummary[] {
  // Build a map of scenarioId → most recent completedAt
  const completionMap = new Map<string, string>();
  for (const record of completionRecords) {
    const existing = completionMap.get(record.scenarioId);
    if (!existing || record.completedAt > existing) {
      completionMap.set(record.scenarioId, record.completedAt);
    }
  }

  return scenarios.map((scenario) => ({
    id: scenario.id,
    title: scenario.title,
    description: scenario.description,
    estimatedDurationMinutes: scenario.estimatedDurationMinutes,
    preview: scenario.preview,
    completedAt: completionMap.get(scenario.id),
    skillTag: SKILL_TAGS[scenario.id],
  }));
}
