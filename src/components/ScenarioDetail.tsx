import type { ScenarioObject, ScenarioSummary } from '../parser/types.ts';

interface ScenarioDetailProps {
  scenario: ScenarioObject;
  summary: ScenarioSummary;
  onStart: () => void;
  onBack: () => void;
}

function SkillPill({ skill }: { skill?: string }) {
  if (!skill) return null;
  return (
    <span className="skill-pill" data-skill={skill}>
      {skill}
    </span>
  );
}

/**
 * Derive practice bullet points from the scenario's decision point criteria descriptions.
 */
function derivePracticePoints(scenario: ScenarioObject): string[] {
  const points: string[] = [];
  for (const segment of scenario.segments) {
    if (segment.type === 'decision_point' && segment.criteria?.description) {
      points.push(segment.criteria.description);
    }
    if (points.length >= 3) break;
  }
  return points;
}

/**
 * Get character names from the scenario.
 */
function getCharacterNames(scenario: ScenarioObject): string[] {
  const names: string[] = [];
  scenario.characters.forEach((char) => {
    names.push(char.name);
  });
  return names;
}

export function ScenarioDetail({ scenario, summary, onStart, onBack }: ScenarioDetailProps) {
  const practicePoints = derivePracticePoints(scenario);
  const characterNames = getCharacterNames(scenario);

  return (
    <div className="scenario-detail">
      <button className="detail-back-btn" onClick={onBack} aria-label="Back to library">
        ← Back
      </button>

      <h1 className="detail-title">{scenario.title}</h1>

      <div className="detail-meta">
        <SkillPill skill={summary.skillTag} />
        <span className="duration-badge">{scenario.estimatedDurationMinutes} min</span>
        {summary.completedAt && (
          <span className="duration-badge" style={{ color: 'var(--success)' }}>✓ Completed</span>
        )}
      </div>

      <p className="detail-description">{scenario.description}</p>

      <button className="detail-primary-btn" onClick={onStart}>
        🎙 Listen and respond
      </button>

      <button className="detail-secondary-btn" onClick={onStart}>
        ▶ Play preview
      </button>

      {practicePoints.length > 0 && (
        <div className="detail-section">
          <div className="detail-section-title">What you'll practice</div>
          <ul className="detail-bullets">
            {practicePoints.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ul>
        </div>
      )}

      {characterNames.length > 0 && (
        <div className="detail-section">
          <div className="detail-section-title">Characters</div>
          <div className="detail-characters">
            {characterNames.map((name) => (
              <span key={name} className="character-chip">{name}</span>
            ))}
          </div>
        </div>
      )}

      <div className="detail-note">
        This scenario uses no real student data.
      </div>
    </div>
  );
}
