import type { EvaluationRequest, FeedbackResult } from '../parser/types';
import { evaluate as evaluateApi } from '../elevenlabs/evaluate';

/**
 * Evaluates a Para's spoken response against acceptance criteria.
 * Always returns a structured FeedbackResult — never throws.
 *
 * @param req - The evaluation request containing audio blob and criteria
 * @returns FeedbackResult with meetsCriteria, feedbackText, and coachingTone
 */
export async function evaluateResponse(
  req: EvaluationRequest,
): Promise<FeedbackResult> {
  try {
    const evalResponse = await evaluateApi({
      audioBlob: req.audioBlob,
      criteria: req.criteria.description,
    });

    // Ensure we always have a non-empty feedbackText
    const feedbackText =
      evalResponse.rationale?.trim() ||
      (evalResponse.meetsCriteria
        ? 'Your response addressed the key points well.'
        : 'Consider focusing more on the specific situation described.');

    return {
      meetsCriteria:
        typeof evalResponse.meetsCriteria === 'boolean'
          ? evalResponse.meetsCriteria
          : false,
      feedbackText,
      coachingTone: evalResponse.meetsCriteria ? 'affirming' : 'redirecting',
    };
  } catch (error) {
    // Task 7.2: Even on API errors, return a structured FeedbackResult
    const message = error instanceof Error ? error.message : String(error);
    return {
      meetsCriteria: false,
      feedbackText: `We couldn't fully evaluate your response (${message}). Let's try that one again.`,
      coachingTone: 'redirecting',
    };
  }
}
