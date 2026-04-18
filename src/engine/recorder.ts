import type { RecorderOptions, RecordingResult } from '../parser/types';

// ─── Text Fallback Types (Task 5.3) ───

/**
 * Result from the text-based fallback input when microphone permission is denied.
 * The actual UI for text input lives in the component layer.
 */
export interface TextFallbackResult {
  text: string;
  durationMs: number;
}

// ─── Silence Detection Constants ───

/** RMS threshold below which audio is considered silence (0–255 scale from AnalyserNode byte data). */
const SILENCE_THRESHOLD = 10;

/** How often (ms) we sample the audio level for silence detection. */
const SILENCE_CHECK_INTERVAL_MS = 200;

// ─── MicrophoneRecorder ───

export class MicrophoneRecorder {
  private options: RecorderOptions;

  // Permission state
  private permissionDenied = false;

  // Recording state
  private recording = false;
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private audioChunks: Blob[] = [];
  private recordingStartTime = 0;

  // Silence detection
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private silenceCheckInterval: ReturnType<typeof setInterval> | null = null;
  private lastSoundTime = 0;

  // Max-duration guard
  private maxDurationTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: RecorderOptions) {
    this.options = options;
  }

  // ─── Task 5.2: Permission Request Flow ───

  /**
   * Requests microphone permission via navigator.mediaDevices.getUserMedia.
   * Returns true if granted, false if denied.
   * Stores permission state internally so the UI can check getPermissionDenied().
   */
  async requestPermission(): Promise<boolean> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop the tracks immediately — we only needed to check permission
      stream.getTracks().forEach((track) => track.stop());
      this.permissionDenied = false;
      return true;
    } catch {
      this.permissionDenied = true;
      return false;
    }
  }

  // ─── Task 5.3: Permission Denied Check ───

  /**
   * Returns whether microphone permission was denied.
   * The UI layer uses this to decide when to show the text-based fallback input.
   */
  getPermissionDenied(): boolean {
    return this.permissionDenied;
  }

  // ─── Recording Lifecycle ───

  /**
   * Starts recording audio from the microphone.
   * Sets up MediaRecorder, silence detection via AudioContext + AnalyserNode,
   * and the max-duration guard timer.
   */
  async start(): Promise<void> {
    if (this.recording) {
      return;
    }

    // Acquire microphone stream
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      this.permissionDenied = true;
      throw new Error('Microphone permission denied');
    }

    this.audioChunks = [];
    this.recording = true;
    this.recordingStartTime = Date.now();

    // Set up MediaRecorder
    this.mediaRecorder = new MediaRecorder(this.stream);
    this.mediaRecorder.ondataavailable = (event: BlobEvent) => {
      if (event.data.size > 0) {
        this.audioChunks.push(event.data);
      }
    };
    this.mediaRecorder.start();

    // Set up silence detection
    this.setupSilenceDetection(this.stream);

    // Set up max-duration guard
    this.maxDurationTimer = setTimeout(() => {
      if (this.recording) {
        this.stopInternal();
        this.options.onMaxDuration();
      }
    }, this.options.maxDurationMs);
  }

  /**
   * Stops recording and returns the audio blob and duration.
   */
  stop(): RecordingResult {
    return this.stopInternal();
  }

  /**
   * Returns whether the recorder is currently recording.
   */
  isRecording(): boolean {
    return this.recording;
  }

  // ─── Internal Helpers ───

  private stopInternal(): RecordingResult {
    const durationMs = this.recording ? Date.now() - this.recordingStartTime : 0;

    // Clear timers
    if (this.maxDurationTimer !== null) {
      clearTimeout(this.maxDurationTimer);
      this.maxDurationTimer = null;
    }
    if (this.silenceCheckInterval !== null) {
      clearInterval(this.silenceCheckInterval);
      this.silenceCheckInterval = null;
    }

    // Stop MediaRecorder
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.mediaRecorder = null;

    // Close AudioContext
    if (this.audioContext) {
      this.audioContext.close().catch(() => {
        // Ignore close errors
      });
      this.audioContext = null;
      this.analyser = null;
    }

    // Stop all tracks on the stream
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    this.recording = false;

    const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
    this.audioChunks = [];

    return { audioBlob, durationMs };
  }

  private setupSilenceDetection(stream: MediaStream): void {
    this.audioContext = new AudioContext();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;

    const source = this.audioContext.createMediaStreamSource(stream);
    source.connect(this.analyser);

    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    this.lastSoundTime = Date.now();

    this.silenceCheckInterval = setInterval(() => {
      if (!this.analyser || !this.recording) {
        return;
      }

      this.analyser.getByteFrequencyData(dataArray);

      // Compute RMS of the frequency data
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i];
      }
      const average = sum / bufferLength;

      if (average > SILENCE_THRESHOLD) {
        // Sound detected — reset silence timer
        this.lastSoundTime = Date.now();
      } else {
        // Silence — check if we've exceeded the threshold
        const silenceDuration = Date.now() - this.lastSoundTime;
        if (silenceDuration >= this.options.silenceTimeoutMs) {
          this.options.onSilenceTimeout();
          // Reset so we don't fire repeatedly without a new sound event
          this.lastSoundTime = Date.now();
        }
      }
    }, SILENCE_CHECK_INTERVAL_MS);
  }
}
