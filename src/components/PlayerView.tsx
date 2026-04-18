import type { PlayerState } from '../parser/types';

interface PlayerViewProps {
  state: PlayerState;
  scenarioTitle: string;
  onStopRecording?: () => void;
  onRetry?: () => void;
  onBack?: () => void;
  onRetryDecisionPoint?: () => void;
  onContinueAnyway?: () => void;
  errorMessage?: string;
}

export function PlayerView({
  state,
  scenarioTitle,
  onStopRecording,
  onRetry,
  onBack,
  onRetryDecisionPoint,
  onContinueAnyway,
  errorMessage,
}: PlayerViewProps) {
  const { phase } = state;

  // Audio-active indicator: shown during narrative, feedback, and recap playback
  const isAudioActive = phase === 'playing_narrative' || phase === 'playing_feedback' || phase === 'playing_recap';

  // Recording indicator
  const isRecording = phase === 'recording';

  // Evaluating
  const isEvaluating = phase === 'evaluating';

  // Waveform class
  const waveformClass = isAudioActive
    ? 'waveform-circle speaking'
    : isRecording
    ? 'waveform-circle recording'
    : isEvaluating
    ? 'waveform-circle evaluating'
    : 'waveform-circle idle';

  return (
    <div className="player-view" aria-live="polite">
      {/* Header */}
      <div className="player-header">
        {onBack && (
          <button className="player-exit-btn" onClick={onBack} aria-label="Exit scenario">
            ← Exit
          </button>
        )}
        <h1 className="player-title">{scenarioTitle}</h1>
        <div style={{ width: 44 }} />
      </div>

      {/* Center content */}
      <div className="player-center">
        <div className="player-status">
          {phase === 'loading' && (
            <div className="status-loading" role="status">
              <div className={waveformClass}>
                <span className="waveform-inner-icon">🎧</span>
              </div>
              <p>Loading scenario...</p>
            </div>
          )}

          {isAudioActive && (
            <div className="audio-active-indicator" role="status" aria-label="Audio playing">
              <div className="audio-pulse" />
              <p>
                {phase === 'playing_narrative' && 'Listening to scenario...'}
                {phase === 'playing_feedback' && 'Hearing feedback...'}
                {phase === 'playing_recap' && 'Recap playing...'}
              </p>
            </div>
          )}

          {phase === 'at_decision_point' && (
            <div className="status-decision-point" role="status">
              <div className={waveformClass}>
                <span className="waveform-inner-icon">🎙</span>
              </div>
              <p>Your turn — get ready to respond...</p>
            </div>
          )}

          {isRecording && (
            <div className="status-recording" role="status" aria-label="Recording your response">
              <div className="recording-indicator" />
              <p>Recording your response...</p>
              {onStopRecording && (
                <button
                  className="stop-recording-button"
                  onClick={onStopRecording}
                  aria-label="Stop recording"
                >
                  Tap when done
                </button>
              )}
            </div>
          )}

          {isEvaluating && (
            <div className="status-evaluating" role="status">
              <div className={waveformClass}>
                <span className="waveform-inner-icon">💭</span>
              </div>
              <p>Thinking...</p>
            </div>
          )}

          {phase === 'complete' && (
            <div className="status-complete" role="status">
              <p>Well done!</p>
              <div className="player-complete-actions">
                {onBack && (
                  <button className="btn-primary" onClick={onBack} aria-label="Return to library">
                    Try another
                  </button>
                )}
                {onBack && (
                  <button className="btn-secondary" onClick={onBack} aria-label="Return to library">
                    Done
                  </button>
                )}
              </div>
            </div>
          )}

          {phase === 'error' && (
            <div className="status-error" role="alert">
              <p>{errorMessage || 'Something went wrong.'}</p>
              {onRetry && (
                <button className="btn-primary" onClick={onRetry} aria-label="Retry">
                  Try Again
                </button>
              )}
              {onBack && (
                <button className="btn-secondary" onClick={onBack} aria-label="Return to library">
                  Return to Library
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live transcript during recording */}
      {isRecording && state.transcript && (
        <div className="player-transcript" aria-live="polite">
          <p>{state.transcript}</p>
        </div>
      )}

      {/* Caption text during feedback playback */}
      {phase === 'playing_feedback' && state.captionText && (
        <div className="player-captions" aria-live="polite">
          <p>{state.captionText}</p>
        </div>
      )}

      {/* Retry choice UI */}
      {state.awaitingRetryChoice && (
        <div className="player-retry-choice" role="status" aria-label="Choose to retry or continue">
          <div className="player-complete-actions">
            {onRetryDecisionPoint && (
              <button
                className="btn-primary"
                onClick={onRetryDecisionPoint}
                aria-label="Try this one again"
              >
                Try this one again
              </button>
            )}
            {onContinueAnyway && (
              <button
                className="btn-secondary"
                onClick={onContinueAnyway}
                aria-label="Continue anyway"
              >
                Continue anyway
              </button>
            )}
          </div>
        </div>
      )}

      {/* Captions area — only show when not duplicating visible status text */}
      {!state.captionText && phase !== 'playing_feedback' && (
        <div className="player-captions" aria-hidden="true" />
      )}

    </div>
  );
}
