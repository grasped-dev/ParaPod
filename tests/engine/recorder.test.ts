// Tests for Microphone Recorder — Tasks 5.4 & 5.5

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { MicrophoneRecorder } from '../../src/engine/recorder';
import type { RecorderOptions } from '../../src/parser/types';

// ─── Mock Classes ───

class MockMediaRecorder {
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  state = 'inactive';
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
  }
}

class MockAudioContext {
  createAnalyser() {
    return {
      fftSize: 256,
      frequencyBinCount: 128,
      getByteFrequencyData: (arr: Uint8Array) => arr.fill(0),
    };
  }
  createMediaStreamSource() {
    return { connect: () => {} };
  }
  close() {
    return Promise.resolve();
  }
}

/** Creates a mock MediaStream with stoppable tracks */
function createMockStream(): MediaStream {
  return {
    getTracks: () => [{ stop: vi.fn() }],
  } as unknown as MediaStream;
}

/** Installs browser API mocks (MediaRecorder, AudioContext, getUserMedia) */
function installBrowserMocks(
  getUserMediaResult: 'grant' | 'deny' = 'grant',
) {
  vi.stubGlobal('MediaRecorder', MockMediaRecorder);
  vi.stubGlobal('AudioContext', MockAudioContext);

  const mockGetUserMedia =
    getUserMediaResult === 'grant'
      ? vi.fn().mockResolvedValue(createMockStream())
      : vi.fn().mockRejectedValue(new DOMException('Permission denied'));

  vi.stubGlobal('navigator', {
    mediaDevices: { getUserMedia: mockGetUserMedia },
  });

  return mockGetUserMedia;
}

// ─── Setup / Teardown ───

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// ─── Unit Tests (Task 5.4) ───

describe('MicrophoneRecorder — unit tests (Task 5.4)', () => {
  it('permission denial: requestPermission returns false and getPermissionDenied returns true', async () => {
    installBrowserMocks('deny');

    const recorder = new MicrophoneRecorder({
      maxDurationMs: 60000,
      silenceTimeoutMs: 10000,
      onSilenceTimeout: vi.fn(),
      onMaxDuration: vi.fn(),
    });

    const granted = await recorder.requestPermission();

    expect(granted).toBe(false);
    expect(recorder.getPermissionDenied()).toBe(true);
  });

  it('permission granted: requestPermission returns true and getPermissionDenied returns false', async () => {
    installBrowserMocks('grant');

    const recorder = new MicrophoneRecorder({
      maxDurationMs: 60000,
      silenceTimeoutMs: 10000,
      onSilenceTimeout: vi.fn(),
      onMaxDuration: vi.fn(),
    });

    const granted = await recorder.requestPermission();

    expect(granted).toBe(true);
    expect(recorder.getPermissionDenied()).toBe(false);
  });

  it('max-duration triggers onMaxDuration callback', async () => {
    installBrowserMocks('grant');
    const onMaxDuration = vi.fn();

    const recorder = new MicrophoneRecorder({
      maxDurationMs: 100,
      silenceTimeoutMs: 10000,
      onSilenceTimeout: vi.fn(),
      onMaxDuration,
    });

    await recorder.start();

    // Advance past the max-duration timer
    vi.advanceTimersByTime(150);

    expect(onMaxDuration).toHaveBeenCalledTimes(1);
  });

  it('silence timeout triggers onSilenceTimeout callback', async () => {
    installBrowserMocks('grant');
    const onSilenceTimeout = vi.fn();

    const recorder = new MicrophoneRecorder({
      maxDurationMs: 60000,
      silenceTimeoutMs: 1000,
      onSilenceTimeout,
      onMaxDuration: vi.fn(),
    });

    await recorder.start();

    // The silence check interval runs every 200ms.
    // With all-zero frequency data (silence), after silenceTimeoutMs (1000ms)
    // the callback should fire. Advance enough for the interval to detect it.
    vi.advanceTimersByTime(1200);

    expect(onSilenceTimeout).toHaveBeenCalled();
  });
});

// ─── Property-Based Test (Task 5.5) ───
// Feature: parapod, Property 4: Recording Max-Duration Invariant
// **Validates: Requirements 3.3**

describe('Property 4: Recording Max-Duration Invariant', () => {
  it('for any maxDurationMs, the recorder triggers onMaxDuration at exactly that time', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 100, max: 60000 }),
        async (maxDurationMs) => {
          // Reset timer state for each iteration
          vi.clearAllTimers();
          installBrowserMocks('grant');

          const onMaxDuration = vi.fn();
          const recorder = new MicrophoneRecorder({
            maxDurationMs,
            silenceTimeoutMs: maxDurationMs + 10000, // ensure silence doesn't fire first
            onSilenceTimeout: vi.fn(),
            onMaxDuration,
          });

          await recorder.start();

          // Just before the deadline — should NOT have fired
          vi.advanceTimersByTime(maxDurationMs - 1);
          expect(onMaxDuration).not.toHaveBeenCalled();

          // At the deadline — should fire
          vi.advanceTimersByTime(1);
          expect(onMaxDuration).toHaveBeenCalledTimes(1);

          // Clean up
          recorder.stop();
        },
      ),
      { numRuns: 100 },
    );
  });
});
