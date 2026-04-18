// src/config.ts
export const ELEVENLABS_API_KEY = import.meta.env.VITE_ELEVENLABS_API_KEY as string;
export const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY as string;

if (!ELEVENLABS_API_KEY) {
  console.warn('VITE_ELEVENLABS_API_KEY is not set. ElevenLabs API calls will fail.');
}
if (!GEMINI_API_KEY) {
  console.warn('VITE_GEMINI_API_KEY is not set. Gemini evaluation will fall back to pre-written feedback.');
}
