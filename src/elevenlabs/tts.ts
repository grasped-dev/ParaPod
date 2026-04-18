import type { TTSRequest } from '../parser/types';
import { ELEVENLABS_API_KEY } from '../config';

// Session-level cache keyed by hash of text + voiceId
const audioCache = new Map<string, ArrayBuffer>();

function cacheKey(text: string, voiceId: string): string {
  return `${voiceId}::${text}`;
}

/**
 * Synthesizes speech from text using the ElevenLabs TTS API.
 * Results are cached for the session to avoid redundant API calls.
 */
export async function synthesize(req: TTSRequest): Promise<ArrayBuffer> {
  const key = cacheKey(req.text, req.voiceId);

  // Check cache first
  const cached = audioCache.get(key);
  if (cached) {
    return cached;
  }

  const modelId = req.modelId ?? 'eleven_multilingual_v2';

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${req.voiceId}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': ELEVENLABS_API_KEY,
      },
      body: JSON.stringify({
        text: req.text,
        model_id: modelId,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(
      `ElevenLabs TTS error: ${response.status} ${response.statusText}`
    );
  }

  const audioBuffer = await response.arrayBuffer();

  // Cache the result
  audioCache.set(key, audioBuffer);

  return audioBuffer;
}

/** Clears the session audio cache. Useful for testing. */
export function clearCache(): void {
  audioCache.clear();
}
