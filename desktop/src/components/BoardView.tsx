import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import type { Lane, Project, TaskItem, TaskLabel } from '../types';

interface BoardViewProps {
  project: Project;
  lanes: Lane[];
  tasks: TaskItem[];
  labels: TaskLabel[];
  viewMode: 'kanban' | 'list';
  density: 'comfortable' | 'compact';
  selectedTaskId: string | null;
  onSelectTask: (task: TaskItem) => void;
  onCreateTask: (laneId: string, title: string) => Promise<void>;
  onMoveTask: (taskId: string, laneId: string, index: number) => Promise<void>;
  onCreateLane: (name: string) => Promise<void>;
}

export const BoardView: React.FC<BoardViewProps> = ({
  project,
  lanes,
  tasks,
  labels,
  viewMode,
  density,
  selectedTaskId,
  onSelectTask,
  onCreateTask,
  onMoveTask,
  onCreateLane,
}) => {
  const [draftByLane, setDraftByLane] = useState<Record<string, string>>({});
  const [newLaneName, setNewLaneName] = useState('');
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);

  const labelMap = new Map(labels.map((l) => [l.id, l]));

  if (viewMode === 'list') {
    return (
      <div className="content-scroll">
        <table className="list-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Title</th>
              <th>Status</th>
              <th>Priority</th>
              <th>Kind</th>
              <th>Labels</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.id} onClick={() => onSelectTask(t)}>
                <td style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                  {project.key}-{t.number}
                </td>
                <td style={{ fontWeight: 500 }}>{t.title}</td>
                <td>{t.status}</td>
                <td>{t.priority}</td>
                <td>{t.kind}</td>
                <td>
                  <div className="task-badges">
                    {t.label_ids.map((lid) => {
                      const lbl = labelMap.get(lid);
                      return lbl ? (
                        <span
                          key={lid}
                          className="badge"
                          style={{ borderLeft: `3px solid ${lbl.color}` }}
                        >
                          {lbl.name}
                        </span>
                      ) : null;
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="content-scroll" style={{ overflowY: 'hidden' }}>
      <div className="kanban-board">
        {lanes.map((lane) => {
          const laneTasks = tasks
            .filter((t) => t.lane_id === lane.id)
            .sort((a, b) => a.position - b.position);

          return (
            <div
              key={lane.id}
              className="lane"
              onDragOver={(e) => e.preventDefault()}
              onDrop={async () => {
                if (dragTaskId) {
                  await onMoveTask(dragTaskId, lane.id, laneTasks.length);
                  setDragTaskId(null);
                }
              }}
            >
              <div className="lane-header">
                <span>{lane.name}</span>
                <span className="lane-count">{laneTasks.length}</span>
              </div>

              <div className="lane-cards">
                {laneTasks.map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={() => setDragTaskId(task.id)}
                    onClick={() => onSelectTask(task)}
                    className={`task-card ${selectedTaskId === task.id ? 'selected' : ''}`}
                    style={{ padding: density === 'compact' ? '7px 9px' : '10px 11px' }}
                  >
                    <div className="task-card-top">
                      <span>{project.key}-{task.number}</span>
                      <span>{task.priority !== 'None' ? task.priority : task.kind}</span>
                    </div>
                    <div className="task-title">{task.title}</div>
                    {task.label_ids.length > 0 && (
                      <div className="task-badges">
                        {task.label_ids.map((lid) => {
                          const lbl = labelMap.get(lid);
                          return lbl ? (
                            <span
                              key={lid}
                              className="badge"
                              style={{ borderLeft: `3px solid ${lbl.color}` }}
                            >
                              {lbl.name}
                            </span>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form
                className="inline-add"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const title = (draftByLane[lane.id] ?? '').trim();
                  if (!title) return;
                  setDraftByLane((prev) => ({ ...prev, [lane.id]: '' }));
                  await onCreateTask(lane.id, title);
                }}
              >
                <input
                  placeholder="+ Add work item"
                  value={draftByLane[lane.id] ?? ''}
                  onChange={(e) =>
                    setDraftByLane((prev) => ({ ...prev, [lane.id]: e.target.value }))
                  }
                />
              </form>
            </div>
          );
        })}

        <form
          className="lane"
          style={{ background: 'transparent', borderStyle: 'dashed' }}
          onSubmit={async (e) => {
            e.preventDefault();
            const name = newLaneName.trim();
            if (!name) return;
            setNewLaneName('');
            await onCreateLane(name);
          }}
        >
          <div className="inline-add">
            <input
              placeholder="New lane..."
              value={newLaneName}
              onChange={(e) => setNewLaneName(e.target.value)}
            />
            <button type="submit" className="btn-secondary">
              <Plus size={14} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
