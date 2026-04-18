# Pre-synthesized Audio Files

These directories contain pre-synthesized ElevenLabs audio for the five voiced scenarios.

## Generating Audio

To generate the audio files, you'll need:
1. An ElevenLabs API key set in `.env.local` as `VITE_ELEVENLABS_API_KEY`
2. Run the synthesis script (to be created) or manually generate audio for each segment

## Directory Structure

Each scenario has its own directory with audio files named to match the `audioFile` paths in the scenario spec JSON files:
- `segment-N.mp3` — Narrative segments
- `dp-N-prompt.mp3` — Decision point prompts
- `dp-N-positive.mp3` — Positive feedback
- `dp-N-negative.mp3` — Negative feedback
- `recap-N.mp3` — Recap segments

## Note

Without pre-synthesized audio, the app will fall back to on-demand TTS synthesis via the ElevenLabs API (requires network connection and API key).
