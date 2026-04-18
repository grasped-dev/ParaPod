import type {
  ScenarioObject,
  PlayerState,
  PlayerPhase,
  PlayerOptions,
  PlayerError,
  CompletionRecord,
  FeedbackResult,
  NarrativeSegment,
  DecisionPoint,
} from '../parser/types';
import { synthesize } from '../elevenlabs/tts';
import { evaluate } from '../elevenlabs/evaluate';
import { CompletionStore } from '../storage';

// ─── Dependency Injection Interface ───

/**
 * Dependencies that can be injected for testing.
 * Each function mirrors a real capability (TTS, evaluation, audio playback, recording)
 * so the player can be driven entirely with stubs in tests.
 *
 * Backward-compatible: old tests provide `evaluate` + `recordAudio`.
 * New runtime code provides `captureResponse` + `evaluateWithLLM`.
 * The player checks which deps are present and uses the appropriate path.
 */
export interface PlayerDependencies {
  synthesize: (req: { text: string; voiceId: string }) => Promise<ArrayBuffer>;

  /** @deprecated Old evaluation path — kept for backward compatibility with tests. */
  evaluate?: (req: {
    audioBlob: Blob;
    criteria: string;
  }) => Promise<{ meetsCriteria: boolean; rationale: string }>;

  playAudio: (buffer: ArrayBuffer) => Promise<void>;

  /** @deprecated Old recording path — kept for backward compatibility with tests. */
  recordAudio?: () => Promise<{ audioBlob: Blob; durationMs: number }>;

  completionStore: { save: (record: CompletionRecord) => boolean };

  /** Optional fallback browser TTS used when ElevenLabs synthesis fails. */
  speakText?: (text: string) => Promise<void>;

  // ─── New interactive deps ───

  /** Web Speech API capture — returns a transcript string. */
  captureResponse?: (callbacks: {
    onInterimResult?: (transcript: string) => void;
  }) => { stop: () => void; resultPromise: Promise<{ transcript: string }> };

  /** Gemini LLM evaluation — returns rating + reasoning, or null for fallback. */
  evaluateWithLLM?: (
    transcript: string,
    dp: DecisionPoint,
    context: string,
  ) => Promise<{ rating: string; reasoning: string } | null>;

  /** Called when the player needs the user to choose retry or continue. */
  onAwaitRetryChoice?: () => Promise<'retry' | 'continue'>;
}

// ─── Default Implementations ───

/** Default audio playback using the Web Audio API. */
async function defaultPlayAudio(buffer: ArrayBuffer): Promise<void> {
  const audioContext = new AudioContext();
  const audioBuffer = await audioContext.decodeAudioData(buffer.slice(0));
  const source = audioContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioContext.destination);
  return new Promise<void>((resolve) => {
    source.onended = () => {
      audioContext.close();
      resolve();
    };
    source.start();
  });
}

/** Default browser TTS fallback via the SpeechSynthesis API. */
async function defaultSpeakText(text: string): Promise<void> {
  return new Promise<void>((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve(); // Don't block on TTS errors
    speechSynthesis.speak(utterance);
  });
}

// ─── ScenarioPlayer ───

/**
 * Central coordinator for scenario playback.
 *
 * Owns the scenario state machine and drives the interaction from start
 * to completion. All external capabilities (TTS, evaluation, recording,
 * storage) are injected so the player is fully testable without real
 * network or audio hardware.
 */
export class ScenarioPlayer {
  private scenario: ScenarioObject;
  private options: PlayerOptions;
  private deps: PlayerDependencies;

  private state: PlayerState;
  private silenceReminderCount = 0;
  private aborted = false;

  constructor(options: PlayerOptions, deps?: Partial<PlayerDependencies>) {
    this.scenario = options.scenario;
    this.options = options;
    this.deps = {
      synthesize: deps?.synthesize ?? synthesize,
      evaluate: deps?.evaluate ?? ((req) => evaluate(req)),
      playAudio: deps?.playAudio ?? defaultPlayAudio,
      recordAudio:
        deps?.recordAudio ??
        (() => Promise.reject(new Error('No recorder configured'))),
      completionStore: deps?.completionStore ?? new CompletionStore(),
      speakText: deps?.speakText ?? defaultSpeakText,
      captureResponse: deps?.captureResponse,
      evaluateWithLLM: deps?.evaluateWithLLM,
      onAwaitRetryChoice: deps?.onAwaitRetryChoice,
    };

    this.state = {
      phase: 'idle',
      segmentIndex: 0,
      decisionPointIndex: 0,
    };
  }

  /** Returns a shallow copy of the current player state. */
  getState(): PlayerState {
    return { ...this.state };
  }

  /** Signals the player to stop at the next safe point. */
  abort(): void {
    this.aborted = true;
  }

  // ─── Main Entry Point ───

  /**
   * Starts scenario playback from the beginning.
   * Transitions through loading → narrative → decision points → recap → complete.
   */
  async start(): Promise<void> {
    this.aborted = false;
    this.transition('loading');

    try {
      await this.playSegments();
    } catch (err) {
      if (!this.aborted) {
        const message = err instanceof Error ? err.message : String(err);
        this.handleError('error', message, true);
      }
    }
  }

  // ─── Segment Playback Loop ───

  private async playSegments(): Promise<void> {
    const segments = this.scenario.segments;

    for (let i = this.state.segmentIndex; i < segments.length; i++) {
      if (this.aborted) return;

      this.state.segmentIndex = i;
      const segment = segments[i];

      if (segment.type === 'narrative') {
        await this.playNarrativeSegment(segment);
      } else if (segment.type === 'decision_point') {
        this.transition('at_decision_point');

        // Choose the new interactive path or the legacy path
        if (this.deps.captureResponse) {
          await this.handleDecisionPointInteractive(segment);
        } else {
          await this.handleDecisionPointLegacy(segment);
        }
      }
    }

    // All segments complete — play recap
    if (!this.aborted) {
      await this.playRecap();
    }
  }

  // ─── Narrative Playback ───

  /**
   * Synthesizes and plays a single narrative segment using the character's
   * assigned voiceId. Falls back to browser TTS on ElevenLabs errors.
   */
  private async playNarrativeSegment(segment: NarrativeSegment): Promise<void> {
    this.transition('playing_narrative');

    const character = this.scenario.characters.get(segment.characterId);
    if (!character) {
      throw new Error(
        `Character "${segment.characterId}" not found in scenario`,
      );
    }

    try {
      const audioBuffer = await this.deps.synthesize({
        text: segment.text,
        voiceId: character.voiceId,
      });
      await this.deps.playAudio(audioBuffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.handleNarrativeTTSError(message);
    }
  }

  // ─── Legacy Decision Point Flow (backward compat with tests) ───

  /**
   * Legacy decision-point lifecycle using recordAudio + evaluate.
   * Kept for backward compatibility with existing tests.
   */
  private async handleDecisionPointLegacy(dp: DecisionPoint): Promise<void> {
    this.state.decisionPointIndex++;

    // 1. Play the decision point prompt
    try {
      const promptBuffer = await this.deps.synthesize({
        text: dp.promptText,
        voiceId: this.getDefaultVoiceId(),
      });
      await this.deps.playAudio(promptBuffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.handleNarrativeTTSError(message);
      return;
    }

    // 2. Record the Para's response
    this.transition('recording');
    this.silenceReminderCount = 0;

    let recordingResult: { audioBlob: Blob; durationMs: number };
    try {
      recordingResult = await this.deps.recordAudio!();
    } catch {
      // Recording failed — skip this DP
      return;
    }

    // 3. Evaluate the response
    this.transition('evaluating');

    let evalResult: { meetsCriteria: boolean; rationale: string };
    try {
      evalResult = await this.deps.evaluate!({
        audioBlob: recordingResult.audioBlob,
        criteria: dp.criteria.description,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.handleError('error', `Evaluation failed: ${message}`, true);
      return;
    }

    // 4. Deliver feedback
    this.transition('playing_feedback');

    const feedback: FeedbackResult = {
      meetsCriteria: evalResult.meetsCriteria,
      feedbackText: evalResult.rationale,
      coachingTone: evalResult.meetsCriteria ? 'affirming' : 'redirecting',
    };
    this.state.lastFeedback = feedback;
    this.options.onStateChange(this.getState());

    const feedbackSpec = evalResult.meetsCriteria
      ? dp.positiveFeedback
      : dp.negativeFeedback;

    try {
      const feedbackBuffer = await this.deps.synthesize({
        text: feedbackSpec.text,
        voiceId: this.getDefaultVoiceId(),
      });
      await this.deps.playAudio(feedbackBuffer);
    } catch {
      if (this.deps.speakText) {
        try {
          await this.deps.speakText(feedbackSpec.text);
        } catch {
          // Both ElevenLabs and browser TTS failed — continue anyway
        }
      }
    }
  }

  // ─── New Interactive Decision Point Flow ───

  /**
   * Interactive decision-point lifecycle:
   * 1. Play DP prompt via TTS
   * 2. Transition to recording — call captureResponse (Web Speech API)
   * 3. Get transcript
   * 4. Transition to evaluating — call evaluateWithLLM (Gemini)
   * 5. Fall back to keyword matching if Gemini returns null
   * 6. Transition to playing_feedback — synthesize and play feedback
   * 7. If not_recommended, await retry choice
   * 8. If retry, loop back to step 2
   */
  private async handleDecisionPointInteractive(dp: DecisionPoint): Promise<void> {
    this.state.decisionPointIndex++;

    // 1. Play the decision point prompt
    try {
      const promptBuffer = await this.deps.synthesize({
        text: dp.promptText,
        voiceId: this.getDefaultVoiceId(),
      });
      this.state.captionText = dp.promptText;
      this.options.onStateChange(this.getState());
      await this.deps.playAudio(promptBuffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.handleNarrativeTTSError(message);
      return;
    }

    // Loop for retry
    let shouldRetry = true;
    while (shouldRetry) {
      shouldRetry = false;

      // 2. Record via Web Speech API
      this.transition('recording');
      this.state.transcript = '';
      this.state.captionText = undefined;
      this.options.onStateChange(this.getState());

      let transcript = '';
      try {
        const capture = this.deps.captureResponse!({
          onInterimResult: (text: string) => {
            this.state.transcript = text;
            this.options.onStateChange(this.getState());
          },
        });
        const result = await capture.resultPromise;
        transcript = result.transcript;
      } catch {
        // Speech capture failed — skip this DP
        return;
      }

      if (!transcript.trim()) {
        // No speech detected — skip
        return;
      }

      this.state.transcript = transcript;
      this.options.onStateChange(this.getState());

      // 3. Evaluate with Gemini LLM
      this.transition('evaluating');

      const scenarioContext = this.buildScenarioContext();
      let rating: 'good' | 'acceptable' | 'not_recommended' = 'acceptable';
      let feedbackText = '';

      if (this.deps.evaluateWithLLM) {
        try {
          const geminiResult = await this.deps.evaluateWithLLM(transcript, dp, scenarioContext);
          if (geminiResult) {
            rating = geminiResult.rating as 'good' | 'acceptable' | 'not_recommended';
            feedbackText = geminiResult.reasoning;
          }
        } catch {
          // Gemini failed — fall through to keyword fallback
        }
      }

      // Fallback: keyword matching if no LLM result
      if (!feedbackText) {
        const keywordResult = this.keywordFallbackEval(transcript, dp);
        rating = keywordResult.rating;
        feedbackText = keywordResult.feedbackText;
      }

      // 4. Deliver feedback
      this.transition('playing_feedback');
      this.state.rating = rating;

      const meetsCriteria = rating === 'good' || rating === 'acceptable';
      const feedback: FeedbackResult = {
        meetsCriteria,
        feedbackText,
        coachingTone: meetsCriteria ? 'affirming' : 'redirecting',
      };
      this.state.lastFeedback = feedback;
      this.state.captionText = feedbackText;
      this.options.onStateChange(this.getState());

      // Synthesize and play feedback via TTS
      const feedbackSpec = meetsCriteria ? dp.positiveFeedback : dp.negativeFeedback;
      const spokenFeedback = feedbackText || feedbackSpec.text;

      try {
        const feedbackBuffer = await this.deps.synthesize({
          text: spokenFeedback,
          voiceId: this.getDefaultVoiceId(),
        });
        await this.deps.playAudio(feedbackBuffer);
      } catch {
        if (this.deps.speakText) {
          try {
            await this.deps.speakText(spokenFeedback);
          } catch {
            // Both TTS paths failed — continue anyway
          }
        }
      }

      // 5. If not_recommended, offer retry choice
      if (rating === 'not_recommended' && this.deps.onAwaitRetryChoice) {
        this.state.awaitingRetryChoice = true;
        this.options.onStateChange(this.getState());

        try {
          const choice = await this.deps.onAwaitRetryChoice();
          this.state.awaitingRetryChoice = false;
          if (choice === 'retry') {
            shouldRetry = true;
          }
        } catch {
          this.state.awaitingRetryChoice = false;
        }
      }
    }

    // Clear interactive state before advancing
    this.state.transcript = undefined;
    this.state.captionText = undefined;
    this.state.rating = undefined;
    this.state.awaitingRetryChoice = false;
  }

  // ─── Keyword Fallback Evaluation ───

  /**
   * Simple keyword-based evaluation when Gemini is unavailable.
   * Checks the transcript against the decision point's criteria keywords.
   */
  private keywordFallbackEval(
    transcript: string,
    dp: DecisionPoint,
  ): { rating: 'good' | 'acceptable' | 'not_recommended'; feedbackText: string } {
    const lower = transcript.toLowerCase();
    const keywords = dp.criteria.keywords ?? [];

    if (keywords.length === 0) {
      // No keywords to match — default to acceptable with positive feedback
      return { rating: 'acceptable', feedbackText: dp.positiveFeedback.text };
    }

    const matchCount = keywords.filter((kw) => lower.includes(kw.toLowerCase())).length;
    const matchRatio = matchCount / keywords.length;

    if (matchRatio >= 0.3 || lower.length > 50) {
      return { rating: 'good', feedbackText: dp.positiveFeedback.text };
    }
    return { rating: 'not_recommended', feedbackText: dp.negativeFeedback.text };
  }

  // ─── Scenario Context Builder ───

  /**
   * Builds a context string from all narrative segments up to the current position.
   */
  private buildScenarioContext(): string {
    const parts: string[] = [];
    for (let i = 0; i <= this.state.segmentIndex; i++) {
      const seg = this.scenario.segments[i];
      if (seg.type === 'narrative') {
        parts.push(seg.text);
      }
    }
    return parts.join('\n');
  }

  // ─── Silence Reminder Flow ───

  /**
   * Called by the UI/recorder layer when a silence timeout fires.
   */
  handleSilenceTimeout(): void {
    this.silenceReminderCount++;
  }

  /** Returns how many silence reminders have fired for the current DP. */
  getSilenceReminderCount(): number {
    return this.silenceReminderCount;
  }

  // ─── Recap Playback ───

  /**
   * Plays all recap segments, creates a CompletionRecord, saves it to the
   * store, and transitions to the `complete` phase.
   */
  private async playRecap(): Promise<void> {
    this.transition('playing_recap');

    for (const segment of this.scenario.recap.segments) {
      if (this.aborted) return;

      try {
        const audioBuffer = await this.deps.synthesize({
          text: segment.text,
          voiceId: this.getDefaultVoiceId(),
        });
        await this.deps.playAudio(audioBuffer);
      } catch {
        // Try fallback browser TTS for recap
        if (this.deps.speakText) {
          try {
            await this.deps.speakText(segment.text);
          } catch {
            // Continue to next segment
          }
        }
      }
    }

    // Create and persist the completion record
    const record: CompletionRecord = {
      scenarioId: this.scenario.id,
      scenarioTitle: this.scenario.title,
      completedAt: new Date().toISOString(),
    };

    this.deps.completionStore.save(record);
    this.transition('complete');
    this.options.onComplete(record);
  }

  // ─── Error Handling ───

  /**
   * Handles TTS errors during narrative playback.
   */
  private async handleNarrativeTTSError(message: string): Promise<void> {
    if (this.deps.speakText) {
      try {
        await this.deps.speakText(
          'Audio is temporarily unavailable. You can try again.',
        );
      } catch {
        // Fallback TTS also failed — nothing more we can do vocally
      }
    }

    this.handleError('error', `TTS error: ${message}`, true);
  }

  /**
   * Records an error, transitions to the given phase, and notifies the
   * options callback.
   */
  private handleError(
    phase: PlayerPhase,
    message: string,
    retryable: boolean,
  ): void {
    this.state.phase = phase;
    const error: PlayerError = { phase, message, retryable };
    this.options.onError(error);
  }

  // ─── Helpers ───

  /** Transitions to a new phase and notifies the state-change callback. */
  private transition(phase: PlayerPhase): void {
    this.state.phase = phase;
    this.options.onStateChange(this.getState());
  }

  /**
   * Returns the voice ID to use for non-character speech (prompts, feedback,
   * recap). Uses the first character's voice as the "coach" voice.
   */
  private getDefaultVoiceId(): string {
    const firstChar = this.scenario.characters.values().next().value;
    return firstChar?.voiceId ?? 'default-voice';
  }
}
