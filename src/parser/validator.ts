import type {
  ScenarioSpec,
  ScenarioObject,
  Character,
  NarrativeSegment,
  DecisionPoint,
  FeedbackSpec,
  ParseResult,
} from './types.ts';

// ─── Validation Result ───

export type ValidationResult =
  | { valid: true; spec: ScenarioSpec }
  | { valid: false; errors: string[] };

// ─── Helpers ───

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && value > 0;
}

// ─── Field-Level Validators ───

function validateCharacter(
  char: unknown,
  index: number,
  errors: string[],
): char is Character {
  const prefix = `characters[${index}]`;
  if (!isObject(char)) {
    errors.push(`${prefix}: must be an object`);
    return false;
  }
  let ok = true;
  if (!isNonEmptyString(char.id)) {
    errors.push(`${prefix}.id: must be a non-empty string`);
    ok = false;
  }
  if (!isNonEmptyString(char.name)) {
    errors.push(`${prefix}.name: must be a non-empty string`);
    ok = false;
  }
  if (!isNonEmptyString(char.voiceId)) {
    errors.push(`${prefix}.voiceId: must be a non-empty string`);
    ok = false;
  }
  return ok;
}

function validateFeedbackSpec(
  fb: unknown,
  path: string,
  errors: string[],
): fb is FeedbackSpec {
  if (!isObject(fb)) {
    errors.push(`${path}: must be an object`);
    return false;
  }
  let ok = true;
  if (!isNonEmptyString(fb.text)) {
    errors.push(`${path}.text: must be a non-empty string`);
    ok = false;
  }
  // audioFile is optional — no validation needed
  return ok;
}

function validateNarrativeSegment(
  seg: Record<string, unknown>,
  index: number,
  characterIds: Set<string>,
  errors: string[],
): seg is NarrativeSegment & Record<string, unknown> {
  const prefix = `segments[${index}]`;
  let ok = true;

  if (!isNonEmptyString(seg.characterId)) {
    errors.push(`${prefix}.characterId: must be a non-empty string`);
    ok = false;
  } else if (!characterIds.has(seg.characterId as string)) {
    errors.push(
      `${prefix}.characterId: "${seg.characterId}" does not reference a valid character`,
    );
    ok = false;
  }

  if (!isNonEmptyString(seg.text)) {
    errors.push(`${prefix}.text: must be a non-empty string`);
    ok = false;
  }

  return ok;
}

function validateDecisionPoint(
  seg: Record<string, unknown>,
  index: number,
  errors: string[],
): seg is DecisionPoint & Record<string, unknown> {
  const prefix = `segments[${index}]`;
  let ok = true;

  if (!isNonEmptyString(seg.promptText)) {
    errors.push(`${prefix}.promptText: must be a non-empty string`);
    ok = false;
  }

  // criteria
  if (!isObject(seg.criteria)) {
    errors.push(`${prefix}.criteria: must be an object`);
    ok = false;
  } else {
    if (!isNonEmptyString(seg.criteria.description)) {
      errors.push(
        `${prefix}.criteria.description: must be a non-empty string`,
      );
      ok = false;
    }
  }

  // positiveFeedback
  if (!validateFeedbackSpec(seg.positiveFeedback, `${prefix}.positiveFeedback`, errors)) {
    ok = false;
  }

  // negativeFeedback
  if (!validateFeedbackSpec(seg.negativeFeedback, `${prefix}.negativeFeedback`, errors)) {
    ok = false;
  }

  return ok;
}

function validateSegments(
  segments: unknown,
  characterIds: Set<string>,
  errors: string[],
): segments is (NarrativeSegment | DecisionPoint)[] {
  if (!Array.isArray(segments)) {
    errors.push('segments: must be an array');
    return false;
  }
  if (segments.length === 0) {
    errors.push('segments: must be a non-empty array');
    return false;
  }

  let hasDecisionPoint = false;
  let ok = true;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!isObject(seg)) {
      errors.push(`segments[${i}]: must be an object`);
      ok = false;
      continue;
    }

    if (seg.type === 'narrative') {
      if (!validateNarrativeSegment(seg, i, characterIds, errors)) {
        ok = false;
      }
    } else if (seg.type === 'decision_point') {
      hasDecisionPoint = true;
      if (!validateDecisionPoint(seg, i, errors)) {
        ok = false;
      }
    } else {
      errors.push(
        `segments[${i}].type: must be "narrative" or "decision_point", got "${String(seg.type)}"`,
      );
      ok = false;
    }
  }

  if (!hasDecisionPoint) {
    errors.push('segments: must contain at least one decision_point segment');
    ok = false;
  }

  return ok;
}

function validateRecap(
  recap: unknown,
  errors: string[],
): recap is { segments: FeedbackSpec[] } {
  if (!isObject(recap)) {
    errors.push('recap: must be an object');
    return false;
  }

  if (!Array.isArray(recap.segments)) {
    errors.push('recap.segments: must be an array');
    return false;
  }

  const segs = recap.segments as unknown[];
  if (segs.length < 1 || segs.length > 3) {
    errors.push('recap.segments: must contain 1 to 3 items');
    return false;
  }

  let ok = true;
  for (let i = 0; i < segs.length; i++) {
    if (!validateFeedbackSpec(segs[i], `recap.segments[${i}]`, errors)) {
      ok = false;
    }
  }
  return ok;
}

// ─── Main Validator ───

export function validateSpec(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isObject(input)) {
    return { valid: false, errors: ['Input must be an object'] };
  }

  // Top-level scalar fields
  if (!isNonEmptyString(input.id)) {
    errors.push('id: must be a non-empty string');
  }
  if (!isNonEmptyString(input.title)) {
    errors.push('title: must be a non-empty string');
  }
  if (!isNonEmptyString(input.description)) {
    errors.push('description: must be a non-empty string');
  }
  if (!isPositiveNumber(input.estimatedDurationMinutes)) {
    errors.push('estimatedDurationMinutes: must be a positive number');
  }
  if (typeof input.preview !== 'boolean') {
    errors.push('preview: must be a boolean');
  }

  // Characters
  const characterIds = new Set<string>();
  if (!Array.isArray(input.characters)) {
    errors.push('characters: must be an array');
  } else if (input.characters.length === 0) {
    errors.push('characters: must be a non-empty array');
  } else {
    for (let i = 0; i < input.characters.length; i++) {
      const charValid = validateCharacter(input.characters[i], i, errors);
      if (charValid) {
        characterIds.add((input.characters[i] as Character).id);
      }
    }
  }

  // Segments
  validateSegments(input.segments, characterIds, errors);

  // Recap
  validateRecap(input.recap, errors);

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, spec: input as unknown as ScenarioSpec };
}

// ─── Parse and Validate ───

export function parseAndValidate(raw: unknown, filename: string): ParseResult {
  const result = validateSpec(raw);

  if (!result.valid) {
    return { ok: false, filename, errors: result.errors };
  }

  const spec = result.spec;

  // Convert characters array → Map<string, Character>
  const characterMap = new Map<string, Character>();
  for (const char of spec.characters) {
    characterMap.set(char.id, char);
  }

  const scenario: ScenarioObject = {
    id: spec.id,
    title: spec.title,
    description: spec.description,
    estimatedDurationMinutes: spec.estimatedDurationMinutes,
    preview: spec.preview,
    characters: characterMap,
    segments: spec.segments,
    recap: spec.recap,
  };

  return { ok: true, scenario };
}
