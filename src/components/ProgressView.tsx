import { useState } from 'react';
import type { CompletionRecord } from '../parser/types.ts';

interface ProgressViewProps {
  records: CompletionRecord[];
  onClearAll: () => void;
  onBack: () => void;
}

export function ProgressView({ records, onClearAll, onBack }: ProgressViewProps) {
  const [showConfirm, setShowConfirm] = useState(false);

  // Sort records by completedAt descending
  const sorted = [...records].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

  // Stats
  const uniqueCompleted = new Set(records.map((r) => r.scenarioId)).size;
  const totalMinutes = records.length * 5; // rough estimate

  const handleClearAll = () => {
    onClearAll();
    setShowConfirm(false);
  };

  return (
    <div className="progress-view">
      <div className="progress-header">
        <button onClick={onBack} aria-label="Back to library">
          ← Back
        </button>
        <h1>Training Progress</h1>
      </div>

      {/* Stats bar */}
      <div className="progress-stats">
        <div className="progress-stat-card">
          <div className="progress-stat-value">{uniqueCompleted}</div>
          <div className="progress-stat-label">Scenarios completed</div>
        </div>
        <div className="progress-stat-card">
          <div className="progress-stat-value">{totalMinutes}m</div>
          <div className="progress-stat-label">Time practiced</div>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="progress-empty">
          <p>No completed scenarios yet.</p>
          <p>Complete a scenario to see your progress here.</p>
        </div>
      ) : (
        <>
          <ul className="progress-list" role="list">
            {sorted.map((record, index) => (
              <li key={`${record.scenarioId}-${index}`} className="progress-item" role="listitem">
                <span className="progress-title">{record.scenarioTitle}</span>
                <span className="progress-date">
                  {new Date(record.completedAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>

          {!showConfirm ? (
            <button
              className="clear-all-button"
              onClick={() => setShowConfirm(true)}
              aria-label="Clear all completion records"
            >
              Clear All
            </button>
          ) : (
            <div className="clear-confirm" role="alert">
              <p>Are you sure? This will delete all progress records.</p>
              <button onClick={handleClearAll} aria-label="Confirm clear all">
                Yes, Clear All
              </button>
              <button onClick={() => setShowConfirm(false)} aria-label="Cancel clear">
                Cancel
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
