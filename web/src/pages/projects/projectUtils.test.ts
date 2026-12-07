import { describe, expect, it } from 'vitest';
import type { ProjectTask } from '../../api/projects';
import {
  KANBAN_COLUMNS,
  filterTasks,
  getAdjacentStatus,
  getCompletionPercent,
  getSubtaskProgress,
  isTaskOverdue,
} from './projectUtils';

const SAMPLE_TASK: ProjectTask = {
  id: 1,
  project_id: 10,
  project_name: 'Home Lab',
  project_color: 'indigo',
  title: 'Configure reverse proxy',
  description: 'Route subdomain through tunnel',
  status: 'in_progress',
  priority: 'high',
  due_date: '2026-12-05',
  tags: ['infra', 'docker'],
  sort_order: 0,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
  subtasks: [
    { id: 1, task_id: 1, title: 'Create CNAME', completed: true, sort_order: 0 },
    { id: 2, task_id: 1, title: 'Test HTTPS', completed: false, sort_order: 1 },
  ],
};

describe('Projects & Kanban helpers', () => {
  it('defines 5 default Kanban columns including Review', () => {
    expect(KANBAN_COLUMNS.map((c) => c.id)).toEqual([
      'backlog',
      'todo',
      'in_progress',
      'review',
      'done',
    ]);
    expect(getAdjacentStatus('in_progress', 'next')).toBe('review');
    expect(getAdjacentStatus('review', 'next')).toBe('done');
    expect(getAdjacentStatus('backlog', 'prev')).toBeNull();
  });

  it('computes completion and subtask progress cleanly', () => {
    expect(getCompletionPercent(0, 0)).toBe(0);
    expect(getCompletionPercent(3, 4)).toBe(75);
    expect(getSubtaskProgress(SAMPLE_TASK.subtasks)).toEqual({
      done: 1,
      total: 2,
      percent: 50,
    });
  });

  it('detects overdue tasks while ignoring completed tasks', () => {
    expect(isTaskOverdue('2026-12-05', 'in_progress', '2026-12-07')).toBe(true);
    expect(isTaskOverdue('2026-12-05', 'done', '2026-12-07')).toBe(false);
    expect(isTaskOverdue('2026-12-10', 'todo', '2026-12-07')).toBe(false);
  });

  it('filters tasks by priority and search across title, tags, and project', () => {
    expect(filterTasks([SAMPLE_TASK], { search: 'docker', priority: 'all' })).toHaveLength(1);
    expect(filterTasks([SAMPLE_TASK], { search: 'home lab', priority: 'high' })).toHaveLength(1);
    expect(filterTasks([SAMPLE_TASK], { search: '', priority: 'urgent' })).toHaveLength(0);
  });
});
