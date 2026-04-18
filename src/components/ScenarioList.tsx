import type { ScenarioSummary } from '../parser/types.ts';

interface ScenarioListProps {
  scenarios: ScenarioSummary[];
  onSelect: (scenarioId: string) => void;
  onViewProgress?: () => void;
  onSelectDetail?: (id: string) => void;
}

function ProgressRing({ completed, total, size = 40 }: { completed: number; total: number; size?: number }) {
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = total > 0 ? completed / total : 0;
  const offset = circumference - ratio * circumference;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(240,240,240,0.1)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#4ADE80"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x={size / 2}
        y={size / 2}
        textAnchor="middle"
        dominantBaseline="central"
        className="progress-ring-text"
      >
        {completed}/{total}
      </text>
    </svg>
  );
}

function SkillPill({ skill }: { skill?: string }) {
  if (!skill) return null;
  return (
    <span className="skill-pill" data-skill={skill}>
      {skill}
    </span>
  );
}

export function ScenarioList({ scenarios, onSelect, onViewProgress, onSelectDetail }: ScenarioListProps) {
  const completedCount = scenarios.filter((s) => s.completedAt).length;
  const firstIncomplete = scenarios.find((s) => !s.completedAt);

  const handleCardClick = (id: string) => {
    if (onSelectDetail) {
      onSelectDetail(id);
    } else {
      onSelect(id);
    }
  };

  return (
    <div className="scenario-library">
      {/* Header */}
      <div className="library-header">
        <div className="app-mark">
          <div className="app-mark-title">
            <img src="/logo.png" alt="" className="app-mark-logo" />
            ParaPod
          </div>
          <div className="app-mark-tagline">Voice training for paras. 5 minutes at a time.</div>
        </div>
        {onViewProgress && (
          <button
            className="progress-ring-btn"
            onClick={onViewProgress}
            aria-label="View training progress"
          >
            <ProgressRing completed={completedCount} total={scenarios.length} />
          </button>
        )}
      </div>

      {scenarios.length === 0 && (
        <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '40px 0' }}>
          No scenarios available.
        </p>
      )}

      {/* All scenarios in a single role="list" container */}
      {scenarios.length > 0 && (
        <div role="list">
          {scenarios.map((scenario) => {
            const isFeatured = scenario === firstIncomplete;

            if (isFeatured) {
              return (
                <button
                  key={scenario.id}
                  className="featured-card"
                  role="listitem"
                  onClick={() => handleCardClick(scenario.id)}
                  aria-label={`Start scenario: ${scenario.title}`}
                >
                  <div className="featured-label">Up next</div>
                  <div className="featured-title">{scenario.title}</div>
                  <div className="featured-desc">{scenario.description}</div>
                  <div className="featured-meta">
                    <SkillPill skill={scenario.skillTag} />
                    <span className="duration-badge">{scenario.estimatedDurationMinutes} min</span>
                  </div>
                  <span
                    className="featured-start-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(scenario.id);
                    }}
                    aria-hidden="true"
                  >
                    Start
                  </span>
                </button>
              );
            }

            return (
              <button
                key={scenario.id}
                className="scenario-card"
                role="listitem"
                onClick={() => handleCardClick(scenario.id)}
                aria-label={`Start scenario: ${scenario.title}`}
              >
                <div className="scenario-card-body">
                  <div className="scenario-card-header">
                    <h2>{scenario.title}</h2>
                    {scenario.preview && (
                      <span className="preview-badge" aria-label="Preview scenario">
                        Preview
                      </span>
                    )}
                  </div>
                  <p className="scenario-description">{scenario.description}</p>
                  <div className="scenario-meta">
                    <SkillPill skill={scenario.skillTag} />
                    <span className="duration-badge">{scenario.estimatedDurationMinutes} min</span>
                  </div>
                </div>
                <div className={`completion-indicator ${scenario.completedAt ? 'completed' : 'not-completed'}`}>
                  {scenario.completedAt ? '✓' : '○'}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom nav */}
      <nav className="bottom-nav">
        <button className="bottom-nav-item active">
          <span className="bottom-nav-icon">📚</span>
          Library
        </button>
        {onViewProgress && (
          <button className="bottom-nav-item" onClick={onViewProgress}>
            <span className="bottom-nav-icon">📊</span>
            Progress
          </button>
        )}
        <button className="bottom-nav-item" disabled>
          <span className="bottom-nav-icon">⚙️</span>
          Settings
        </button>
      </nav>
    </div>
  );
}
