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
  const today = new Date().toISOString().slice(0, 10);
  const weekLater = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);

  const all = projects.flatMap((p) =>
    (tasksByProject[p.id] ?? []).map((t) => ({ project: p, task: t }))
  );

  const overdue = all.filter(
    ({ task }) => task.due_date !== null && task.due_date < today && task.status !== 'done'
  );
  const dueThisWeek = all.filter(
    ({ task }) =>
      task.due_date !== null &&
      task.due_date >= today &&
      task.due_date <= weekLater &&
      task.status !== 'done'
  );
  const inProgress = all.filter(({ task }) => task.status === 'doing');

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
