import { useState, useEffect, useCallback, useRef } from 'react';
import type { ScenarioObject, PlayerState, CompletionRecord } from './parser/types';
import { loadAllSpecs } from './parser/loader';
import { CompletionStore } from './storage';
import { deriveScenarioSummaries } from './components/deriveScenarioSummary';
import { ScenarioList } from './components/ScenarioList';
import { ScenarioDetail } from './components/ScenarioDetail';
import { PlayerView } from './components/PlayerView';
import { ProgressView } from './components/ProgressView';
import { ScenarioPlayer } from './engine/player';
import { startSpeechCapture, isSpeechRecognitionAvailable } from './engine/speech-capture';
import { evaluateWithGemini } from './engine/gemini-evaluator';

type AppView = 'library' | 'detail' | 'player' | 'progress';

const completionStore = new CompletionStore();

export default function App() {
  const [view, setView] = useState<AppView>('library');
  const [scenarios, setScenarios] = useState<ScenarioObject[]>([]);
  const [completionRecords, setCompletionRecords] = useState<CompletionRecord[]>([]);
  const [playerState, setPlayerState] = useState<PlayerState>({
    phase: 'idle',
    segmentIndex: 0,
    decisionPointIndex: 0,
  });
  const [activeScenario, setActiveScenario] = useState<ScenarioObject | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const [player, setPlayer] = useState<ScenarioPlayer | null>(null);

  // Refs for interactive speech capture
  const speechStopRef = useRef<(() => void) | null>(null);
  const retryResolveRef = useRef<((choice: 'retry' | 'continue') => void) | null>(null);

  // Load specs on mount
  useEffect(() => {
    loadAllSpecs().then((results) => {
      const validScenarios = results
        .filter((r) => r.ok)
        .map((r) => (r as { ok: true; scenario: ScenarioObject }).scenario);
      setScenarios(validScenarios);
    });
    setCompletionRecords(completionStore.getAll());
  }, []);

  const handleSelectScenario = useCallback((scenarioId: string) => {
    const scenario = scenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;

    setActiveScenario(scenario);
    setErrorMessage(undefined);

    const useSpeechCapture = isSpeechRecognitionAvailable();

    const newPlayer = new ScenarioPlayer(
      {
        scenario,
        onStateChange: (state) => setPlayerState({ ...state }),
        onComplete: (_record) => {
          setCompletionRecords(completionStore.getAll());
          setPlayerState({ phase: 'complete', segmentIndex: 0, decisionPointIndex: 0 });
        },
        onError: (error) => {
          setErrorMessage(error.message);
        },
      },
      useSpeechCapture
        ? {
            captureResponse: (callbacks) => {
              const capture = startSpeechCapture({
                onInterimResult: callbacks.onInterimResult,
              });
              speechStopRef.current = capture.stop;
              return {
                stop: capture.stop,
                resultPromise: capture.resultPromise,
              };
            },
            evaluateWithLLM: (transcript, dp, context) =>
              evaluateWithGemini(transcript, dp, context),
            onAwaitRetryChoice: () =>
              new Promise<'retry' | 'continue'>((resolve) => {
                retryResolveRef.current = resolve;
              }),
          }
        : undefined,
    );

    setPlayer(newPlayer);
    setView('player');
    newPlayer.start();
  }, [scenarios]);

  const handleSelectDetail = useCallback((scenarioId: string) => {
    const scenario = scenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;
    setActiveScenario(scenario);
    setView('detail');
  }, [scenarios]);

  const handleBack = useCallback(() => {
    if (player) {
      player.abort();
    }
    speechStopRef.current = null;
    retryResolveRef.current = null;
    setView('library');
    setActiveScenario(null);
    setPlayer(null);
    setCompletionRecords(completionStore.getAll());
  }, [player]);

  const handleStopRecording = useCallback(() => {
    if (speechStopRef.current) {
      speechStopRef.current();
      speechStopRef.current = null;
    }
  }, []);

  const handleRetryDecisionPoint = useCallback(() => {
    if (retryResolveRef.current) {
      retryResolveRef.current('retry');
      retryResolveRef.current = null;
    }
  }, []);

  const handleContinueAnyway = useCallback(() => {
    if (retryResolveRef.current) {
      retryResolveRef.current('continue');
      retryResolveRef.current = null;
    }
  }, []);

  const handleClearAll = useCallback(() => {
    completionStore.clear();
    setCompletionRecords([]);
  }, []);

  const summaries = deriveScenarioSummaries(scenarios, completionRecords);

  return (
    <div className="app">
      {view === 'library' && (
        <ScenarioList
          scenarios={summaries}
          onSelect={handleSelectScenario}
          onSelectDetail={handleSelectDetail}
          onViewProgress={() => setView('progress')}
        />
      )}
      {view === 'detail' && activeScenario && (
        <ScenarioDetail
          scenario={activeScenario}
          summary={summaries.find((s) => s.id === activeScenario.id) || {
            id: activeScenario.id,
            title: activeScenario.title,
            description: activeScenario.description,
            estimatedDurationMinutes: activeScenario.estimatedDurationMinutes,
            preview: activeScenario.preview,
          }}
          onStart={() => handleSelectScenario(activeScenario.id)}
          onBack={() => {
            setView('library');
            setActiveScenario(null);
          }}
        />
      )}
      {view === 'player' && activeScenario && (
        <PlayerView
          state={playerState}
          scenarioTitle={activeScenario.title}
          onBack={handleBack}
          onStopRecording={handleStopRecording}
          onRetry={() => {
            if (activeScenario) handleSelectScenario(activeScenario.id);
          }}
          onRetryDecisionPoint={handleRetryDecisionPoint}
          onContinueAnyway={handleContinueAnyway}
          errorMessage={errorMessage}
        />
      )}
      {view === 'progress' && (
        <ProgressView
          records={completionRecords}
          onClearAll={handleClearAll}
          onBack={() => {
            setView('library');
            setCompletionRecords(completionStore.getAll());
          }}
        />
      )}
    </div>
  );
}
