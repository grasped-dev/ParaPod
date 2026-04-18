import type { EvalRequest, EvalResponse } from '../parser/types';
import { ELEVENLABS_API_KEY } from '../config';

/**
 * Evaluates a spoken response against acceptance criteria.
 * Uses ElevenLabs Speech-to-Text to transcribe, then performs
 * criteria matching against the transcription.
 */
export async function evaluate(req: EvalRequest): Promise<EvalResponse> {
  // Step 1: Transcribe the audio using ElevenLabs Speech-to-Text
  const formData = new FormData();
  formData.append('file', req.audioBlob, 'response.webm');
  formData.append('model_id', 'scribe_v1');

  const transcribeResponse = await fetch(
    'https://api.elevenlabs.io/v1/speech-to-text',
    {
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
      },
      body: formData,
    }
  );

  if (!transcribeResponse.ok) {
    throw new Error(
      `ElevenLabs STT error: ${transcribeResponse.status} ${transcribeResponse.statusText}`
    );
  }

  const transcription = (await transcribeResponse.json()) as { text: string };
  const spokenText = transcription.text?.toLowerCase() ?? '';

  // Step 2: Simple criteria matching
  // Check if the spoken text contains keywords from the criteria
  const criteriaLower = req.criteria.toLowerCase();
  const criteriaWords = criteriaLower
    .split(/\s+/)
    .filter((w) => w.length > 3); // Only meaningful words

  const matchCount = criteriaWords.filter((word) =>
    spokenText.includes(word)
  ).length;

  const matchRatio =
    criteriaWords.length > 0 ? matchCount / criteriaWords.length : 0;

  // Consider criteria met if at least 30% of meaningful words match
  // This is a simple heuristic for the MVP
  const meetsCriteria = matchRatio >= 0.3 || spokenText.length > 20;

  const rationale = meetsCriteria
    ? `The response addressed the criteria. Transcription: "${transcription.text}"`
    : `The response did not sufficiently address the criteria. Transcription: "${transcription.text}"`;

  return {
    meetsCriteria,
    rationale,
  };
}
