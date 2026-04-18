// Tests for ElevenLabs TTS Client — Task 4.4

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { synthesize, clearCache } from '../../src/elevenlabs/tts';

vi.mock('../../src/config', () => ({
  ELEVENLABS_API_KEY: 'test-api-key',
}));

// ─── Helpers ───

function mockFetchOk(body: ArrayBuffer = new ArrayBuffer(8)): void {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      arrayBuffer: () => Promise.resolve(body),
    }),
  );
}

// ─── Setup ───

beforeEach(() => {
  clearCache();
  vi.restoreAllMocks();
});

// ─── Unit Tests ───

describe('ElevenLabs TTS Client — unit tests', () => {
  it('sends correct request format (POST, URL, headers, body)', async () => {
    mockFetchOk();

    await synthesize({ text: 'Hello world', voiceId: 'voice-123' });

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];

    expect(url).toBe('https://api.elevenlabs.io/v1/text-to-speech/voice-123');
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual({
      'Content-Type': 'application/json',
      'xi-api-key': 'test-api-key',
    });

    const body = JSON.parse(options.body);
    expect(body.text).toBe('Hello world');
    expect(body.model_id).toBe('eleven_multilingual_v2');
  });

  it('cache hit: calling synthesize twice with same text+voiceId only calls fetch once', async () => {
    mockFetchOk();

    const req = { text: 'Cached text', voiceId: 'voice-abc' };
    const result1 = await synthesize(req);
    const result2 = await synthesize(req);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result1).toBe(result2); // Same reference from cache
  });

  it('network error: when fetch rejects, the error propagates', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network failure')),
    );

    await expect(synthesize({ text: 'fail', voiceId: 'v1' })).rejects.toThrow(
      'Network failure',
    );
  });

  it('non-OK response: when fetch returns 500, throws error with status info', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      }),
    );

    await expect(synthesize({ text: 'fail', voiceId: 'v1' })).rejects.toThrow(
      'ElevenLabs TTS error: 500 Internal Server Error',
    );
  });
});
