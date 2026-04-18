import { GEMINI_API_KEY } from '../config';
import type { DecisionPoint } from '../parser/types';

export interface GeminiEvalResult {
  rating: 'good' | 'acceptable' | 'not_recommended';
  reasoning: string;
}

/**
 * Evaluates a user's spoken response using Gemini 2.5 Flash.
 * Falls back to null if the API call fails (caller should use pre-written feedback).
 */
export async function evaluateWithGemini(
  transcript: string,
  dp: DecisionPoint,
  scenarioContext: string,
): Promise<GeminiEvalResult | null> {
  if (!GEMINI_API_KEY) {
    return null;
  }

  const prompt = `You are a special education coach evaluating a paraprofessional's response to a training scenario. Evaluate the response against the rubric. Respond in JSON only.

SCENARIO CONTEXT:
${scenarioContext}

DECISION POINT QUESTION:
${dp.promptText}

USER'S SPOKEN RESPONSE:
${transcript}

EVALUATION RUBRIC:
Good response: ${dp.criteria.description}
Not recommended: Anything that adds demands, removes agency, or escalates the situation.

Respond in this exact JSON shape (no markdown, no code fences):
{
  "rating": "good" | "acceptable" | "not_recommended",
  "reasoning": "A 1-2 sentence coaching response that references what the para actually said. Warm, honest, specific. Under 200 characters."
}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 256,
            responseMimeType: 'application/json',
          },
        }),
      },
    );

    if (!response.ok) {
      console.error(`Gemini API error: ${response.status}`);
      return null;
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    // Parse the JSON response — strip any markdown fences if present
    const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleaned) as GeminiEvalResult;

    // Validate the shape
    if (!['good', 'acceptable', 'not_recommended'].includes(parsed.rating)) {
      return null;
    }
    if (typeof parsed.reasoning !== 'string' || !parsed.reasoning.trim()) {
      return null;
    }

    return parsed;
  } catch (err) {
    console.error('Gemini evaluation failed:', err);
    return null;
  }
}
