import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PlayerView } from '../../src/components/PlayerView';
import type { PlayerState } from '../../src/parser/types';

describe('PlayerView — audio-active indicator', () => {
  it('playing_narrative state renders the audio-active indicator', () => {
    const state: PlayerState = {
      phase: 'playing_narrative',
      segmentIndex: 0,
      decisionPointIndex: 0,
    };

    render(
      <PlayerView state={state} scenarioTitle="Test Scenario" />
    );

    expect(screen.getByRole('status', { name: /audio playing/i })).toBeInTheDocument();
    expect(screen.getByText('Listening to scenario...')).toBeInTheDocument();
  });

  it('recording state renders the recording indicator with stop button', () => {
    const state: PlayerState = {
      phase: 'recording',
      segmentIndex: 1,
      decisionPointIndex: 1,
    };
    const onStopRecording = vi.fn();

    render(
      <PlayerView state={state} scenarioTitle="Test" onStopRecording={onStopRecording} />
    );

    expect(screen.getByRole('status', { name: /recording/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /stop recording/i })).toBeInTheDocument();
  });

  it('error state renders error message and retry button', () => {
    const state: PlayerState = {
      phase: 'error',
      segmentIndex: 0,
      decisionPointIndex: 0,
    };
    const onRetry = vi.fn();

    render(
      <PlayerView state={state} scenarioTitle="Test" errorMessage="TTS failed" onRetry={onRetry} />
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('TTS failed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});
