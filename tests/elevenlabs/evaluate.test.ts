// Tests for ElevenLabs Evaluation Client — Tasks 4.5, 4.6

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { evaluate } from '../../src/elevenlabs/evaluate';

vi.mock('../../src/config', () => ({
  ELEVENLABS_API_KEY: 'test-api-key',
}));

// ─── Helpers ───

function mockFetchTranscription(text: string): void {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: () => Promise.resolve({ text }),
    }),
  );
}

// ─── Setup ───

beforeEach(() => {
  vi.restoreAllMocks();
});

// ─── Unit Tests (Task 4.5) ───

describe('ElevenLabs Evaluation Client — unit tests', () => {
  it('sends correct request format (POST to STT endpoint, FormData with file and model_id)', async () => {
    mockFetchTranscription('some spoken words here for testing');

    const audioBlob = new Blob(['audio-data'], { type: 'audio/webm' });
    await evaluate({ audioBlob, criteria: 'greet the student' });

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];

    expect(url).toBe('https://api.elevenlabs.io/v1/speech-to-text');
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual({ 'xi-api-key': 'test-api-key' });

    // Verify FormData contents
    const formData: FormData = options.body;
    expect(formData).toBeInstanceOf(FormData);
    expect(formData.get('model_id')).toBe('scribe_v1');
    expect(formData.get('file')).toBeInstanceOf(Blob);
  });

  it('error response: when fetch returns 500, throws error with status info', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      }),
    );

    const audioBlob = new Blob(['audio-data'], { type: 'audio/webm' });

    await expect(
      evaluate({ audioBlob, criteria: 'greet the student' }),
    ).rejects.toThrow('ElevenLabs STT error: 500 Internal Server Error');
  });
});

// ─── Property-Based Test (Task 4.6) ───

// Feature: parapod, Property 5: Evaluator Always Produces Structured Feedback
// **Validates: Requirements 4.2**
describe('Property 5: Evaluator Always Produces Structured FeedbackResult', () => {
  it('for any (audioBlob, criteria) pair, evaluate returns an EvalResponse with boolean meetsCriteria and non-empty rationale', () => {
    // Arbitrary for transcription text — includes empty, short, and longer strings
    const transcriptionTextArb = fc.oneof(
      fc.constant(''),
      fc.string({ minLength: 0, maxLength: 5 }),
      fc.stringOf(
        fc.constantFrom(
          ...'abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ),
        { minLength: 1, maxLength: 100 },
      ),
    );

    const criteriaArb = fc.stringOf(
      fc.constantFrom(
        ...'abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
      ),
      { minLength: 1, maxLength: 80 },
    ).filter((s) => s.trim().length > 0);

    return fc.assert(
      fc.asyncProperty(transcriptionTextArb, criteriaArb, async (transcriptionText, criteria) => {
        vi.restoreAllMocks();
        mockFetchTranscription(transcriptionText);

        const audioBlob = new Blob(['test-audio'], { type: 'audio/webm' });
        const result = await evaluate({ audioBlob, criteria });

        // meetsCriteria must be a boolean
        expect(typeof result.meetsCriteria).toBe('boolean');

        // rationale must be a non-empty string
        expect(typeof result.rationale).toBe('string');
        expect(result.rationale.length).toBeGreaterThan(0);
      }),
      { numRuns: 100 },
    );
  });
});
