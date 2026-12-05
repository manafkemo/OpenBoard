import React from 'react';
import type { Project, TaskItem } from '../types';

interface HomeViewProps {
  projects: Project[];
  tasksByProject: Record<string, TaskItem[]>;
  onOpenTask: (projectId: string, task: TaskItem) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  projects,
  tasksByProject,
  onOpenTask,
}) => {
  const nowSec = Math.floor(Date.now() / 1000);
  const weekSec = nowSec + 7 * 86400;

  const all = projects.flatMap((p) =>
    (tasksByProject[p.id] ?? []).map((t) => ({ project: p, task: t }))
  );

  const overdue = all.filter(
    ({ task }) => task.due_at !== null && task.due_at < nowSec && task.status !== 'Done'
  );
  const dueThisWeek = all.filter(
    ({ task }) =>
      task.due_at !== null &&
      task.due_at >= nowSec &&
      task.due_at <= weekSec &&
      task.status !== 'Done'
  );
  const inProgress = all.filter(({ task }) => task.status === 'InProgress');

  const renderGroup = (title: string, items: typeof all) => (
    <div style={{ marginBottom: 22 }}>
      <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
        {title} ({items.length})
      </h3>
      {items.length === 0 ? (
        <div style={{ color: 'var(--text-muted)' }}>Nothing here.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {items.map(({ project, task }) => (
            <div
              key={task.id}
              className="task-card"
              onClick={() => onOpenTask(project.id, task)}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div>
                <span style={{ color: 'var(--text-muted)', marginRight: 8 }}>
                  {project.key}-{task.number}
                </span>
                <span style={{ fontWeight: 500 }}>{task.title}</span>
              </div>
              <span className="badge">{project.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="content-scroll">
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Home</h2>
      {renderGroup('Overdue', overdue)}
      {renderGroup('Due this week', dueThisWeek)}
      {renderGroup('In progress', inProgress)}
    </div>
  );
};
