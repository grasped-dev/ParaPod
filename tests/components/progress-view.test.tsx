// Tests for ProgressView — Tasks 9.1, 9.2, 9.3

import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProgressView } from '../../src/components/ProgressView.tsx';
import { ScenarioList } from '../../src/components/ScenarioList.tsx';
import type { CompletionRecord } from '../../src/parser/types.ts';

// ─── Task 9.1: ProgressView renders records sorted by date descending ───

describe('ProgressView — renders completion records', () => {
  const sampleRecords: CompletionRecord[] = [
    { scenarioId: 'a', scenarioTitle: 'Classroom Redirect', completedAt: '2024-03-10T10:00:00.000Z' },
    { scenarioId: 'b', scenarioTitle: 'Sensory Break', completedAt: '2024-06-15T14:30:00.000Z' },
    { scenarioId: 'c', scenarioTitle: 'Parent Communication', completedAt: '2024-01-05T08:00:00.000Z' },
  ];

  it('renders all records with scenario title and completion date', () => {
    const onClearAll = vi.fn();
    const onBack = vi.fn();
    render(<ProgressView records={sampleRecords} onClearAll={onClearAll} onBack={onBack} />);

    for (const record of sampleRecords) {
      expect(screen.getByText(record.scenarioTitle)).toBeInTheDocument();
      expect(
        screen.getByText(new Date(record.completedAt).toLocaleDateString())
      ).toBeInTheDocument();
    }
  });

  it('renders records sorted by date descending (most recent first)', () => {
    const onClearAll = vi.fn();
    const onBack = vi.fn();
    render(<ProgressView records={sampleRecords} onClearAll={onClearAll} onBack={onBack} />);

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);

    // Most recent first: Sensory Break (June), Classroom Redirect (March), Parent Communication (Jan)
    expect(within(items[0]).getByText('Sensory Break')).toBeInTheDocument();
    expect(within(items[1]).getByText('Classroom Redirect')).toBeInTheDocument();
    expect(within(items[2]).getByText('Parent Communication')).toBeInTheDocument();
  });

  it('shows empty state when no records exist', () => {
    const onClearAll = vi.fn();
    const onBack = vi.fn();
    render(<ProgressView records={[]} onClearAll={onClearAll} onBack={onBack} />);

    expect(screen.getByText('No completed scenarios yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('renders a back button that calls onBack', async () => {
    const user = userEvent.setup();
    const onClearAll = vi.fn();
    const onBack = vi.fn();
    render(<ProgressView records={sampleRecords} onClearAll={onClearAll} onBack={onBack} />);

    const backButton = screen.getByRole('button', { name: /back to library/i });
    await user.click(backButton);

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

// ─── Task 9.2: Clear all with confirmation ───

describe('ProgressView — Clear all with confirmation', () => {
  const records: CompletionRecord[] = [
    { scenarioId: 'a', scenarioTitle: 'Scenario A', completedAt: '2024-06-01T00:00:00.000Z' },
    { scenarioId: 'b', scenarioTitle: 'Scenario B', completedAt: '2024-05-01T00:00:00.000Z' },
  ];

  it('shows Clear All button when records exist', () => {
    render(<ProgressView records={records} onClearAll={vi.fn()} onBack={vi.fn()} />);

    expect(screen.getByRole('button', { name: /clear all completion records/i })).toBeInTheDocument();
  });

  it('does not show Clear All button when no records exist', () => {
    render(<ProgressView records={[]} onClearAll={vi.fn()} onBack={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /clear all/i })).not.toBeInTheDocument();
  });

  it('clicking Clear All shows confirmation dialog', async () => {
    const user = userEvent.setup();
    render(<ProgressView records={records} onClearAll={vi.fn()} onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /clear all completion records/i }));

    expect(screen.getByText(/are you sure/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm clear all/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel clear/i })).toBeInTheDocument();
  });

  it('confirming clear calls onClearAll', async () => {
    const user = userEvent.setup();
    const onClearAll = vi.fn();
    render(<ProgressView records={records} onClearAll={onClearAll} onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /clear all completion records/i }));
    await user.click(screen.getByRole('button', { name: /confirm clear all/i }));

    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it('cancelling hides the confirmation and shows Clear All button again', async () => {
    const user = userEvent.setup();
    render(<ProgressView records={records} onClearAll={vi.fn()} onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /clear all completion records/i }));
    await user.click(screen.getByRole('button', { name: /cancel clear/i }));

    expect(screen.queryByText(/are you sure/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /clear all completion records/i })).toBeInTheDocument();
  });
});

// ─── Task 9.3: Progress View accessible from Scenario Library ───

describe('ScenarioList — View Progress button', () => {
  const scenarios = [
    {
      id: 'scenario-1',
      title: 'Test Scenario',
      description: 'A test.',
      estimatedDurationMinutes: 5,
      preview: false,
      completedAt: undefined,
    },
  ];

  it('renders View Progress button when onViewProgress is provided', () => {
    render(
      <ScenarioList scenarios={scenarios} onSelect={vi.fn()} onViewProgress={vi.fn()} />
    );

    expect(screen.getByRole('button', { name: /view training progress/i })).toBeInTheDocument();
  });

  it('does not render View Progress button when onViewProgress is not provided', () => {
    render(<ScenarioList scenarios={scenarios} onSelect={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /view training progress/i })).not.toBeInTheDocument();
  });

  it('clicking View Progress calls onViewProgress', async () => {
    const user = userEvent.setup();
    const onViewProgress = vi.fn();
    render(
      <ScenarioList scenarios={scenarios} onSelect={vi.fn()} onViewProgress={onViewProgress} />
    );

    await user.click(screen.getByRole('button', { name: /view training progress/i }));

    expect(onViewProgress).toHaveBeenCalledTimes(1);
  });
});
