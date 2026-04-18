export interface SpeechCaptureResult {
  transcript: string;
  confidence: number;
}

export interface SpeechCaptureCallbacks {
  onInterimResult?: (transcript: string) => void;
  onFinalResult?: (result: SpeechCaptureResult) => void;
  onError?: (error: string) => void;
}

/**
 * Checks if Web Speech API is available in this browser.
 */
export function isSpeechRecognitionAvailable(): boolean {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Starts speech capture using the Web Speech API.
 * Returns a promise that resolves with the final transcript when the user stops speaking.
 * Calls onInterimResult with live transcription previews.
 */
export function startSpeechCapture(callbacks: SpeechCaptureCallbacks): {
  stop: () => void;
  resultPromise: Promise<SpeechCaptureResult>;
} {
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognitionCtor) {
    const error = 'Speech recognition needs Chrome, Safari, or Edge. Switch browsers and try again.';
    callbacks.onError?.(error);
    return {
      stop: () => {},
      resultPromise: Promise.reject(new Error(error)),
    };
  }

  const recognition = new SpeechRecognitionCtor();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  let finalTranscript = '';
  let lastConfidence = 0;

  const resultPromise = new Promise<SpeechCaptureResult>((resolve, reject) => {
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
          lastConfidence = result[0].confidence;
        } else {
          interim += result[0].transcript;
        }
      }
      callbacks.onInterimResult?.(finalTranscript + interim);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === 'no-speech') {
        // Not a real error — user just hasn't spoken yet
        return;
      }
      callbacks.onError?.(event.error);
      reject(new Error(event.error));
    };

    recognition.onend = () => {
      if (finalTranscript.trim()) {
        const result = { transcript: finalTranscript.trim(), confidence: lastConfidence };
        callbacks.onFinalResult?.(result);
        resolve(result);
      } else {
        resolve({ transcript: '', confidence: 0 });
      }
    };
  });

  recognition.start();

  return {
    stop: () => {
      try { recognition.stop(); } catch { /* already stopped */ }
    },
    resultPromise,
  };
}
