import React, { useState } from 'react';
import { CheckSquare, Pencil, Plus, Trash2 } from 'lucide-react';
import { getTaskMeta } from '../jiraMeta';
import type { Cycle, Lane, Priority, Project, TaskItem, TaskKind, TaskLabel } from '../types';

interface BoardViewProps {
  project: Project;
  lanes: Lane[];
  tasks: TaskItem[];
  labels: TaskLabel[];
  cycles: Cycle[];
  viewMode: 'kanban' | 'list';
  density: 'comfortable' | 'compact';
  currentUserName?: string;
  selectedTaskId: string | null;
  onSelectTask: (task: TaskItem) => void;
  onCreateTask: (laneId: string, title: string) => Promise<void>;
  onMoveTask: (taskId: string, laneId: string, index: number) => Promise<void>;
  onCreateLane: (name: string) => Promise<void>;
  onRenameLane: (laneId: string, name: string) => Promise<void>;
  onDeleteLane: (laneId: string, moveTasksTo: string) => Promise<void>;
}

export const BoardView: React.FC<BoardViewProps> = ({
  project,
  lanes,
  tasks,
  labels,
  cycles,
  viewMode,
  density,
  currentUserName,
  selectedTaskId,
  onSelectTask,
  onCreateTask,
  onMoveTask,
  onCreateLane,
  onRenameLane,
  onDeleteLane,
}) => {
  const [draftByLane, setDraftByLane] = useState<Record<string, string>>({});
  const [newLaneName, setNewLaneName] = useState('');
  const [editingLaneId, setEditingLaneId] = useState<string | null>(null);
  const [editingLaneName, setEditingLaneName] = useState('');
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [quickQuery, setQuickQuery] = useState('');
  const [filterPriority, setFilterPriority] = useState<Priority | 'all'>('all');
  const [filterKind, setFilterKind] = useState<TaskKind | 'all'>('all');
  const [filterLabel, setFilterLabel] = useState<string>('all');
  const [filterCycle, setFilterCycle] = useState<string>('all');
  const [onlyMine, setOnlyMine] = useState(false);

  const labelMap = new Map(labels.map((l) => [l.id, l]));
  const q = quickQuery.trim().toLowerCase();

  const filteredTasks = tasks.filter((t) => {
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    if (filterKind !== 'all' && t.kind !== filterKind) return false;
    if (filterLabel !== 'all' && !t.label_ids.includes(filterLabel)) return false;
    if (filterCycle === 'backlog' && t.cycle_id !== null) return false;
    if (filterCycle !== 'all' && filterCycle !== 'backlog' && t.cycle_id !== filterCycle) return false;
    if (onlyMine && currentUserName) {
      const a = getTaskMeta(t.id).assignee.trim().toLowerCase();
      if (!a || a !== currentUserName.trim().toLowerCase()) return false;
    }
    if (q) {
      const keyNum = `${project.key}-${t.number}`.toLowerCase();
      if (
        !t.title.toLowerCase().includes(q) &&
        !t.notes.toLowerCase().includes(q) &&
        !keyNum.includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const filterBar = (
    <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
      <input
        className="field-input"
        style={{ width: 200 }}
        placeholder="Filter board..."
        aria-label="Filter board"
        value={quickQuery}
        onChange={(e) => setQuickQuery(e.target.value)}
      />
      <select
        className="field-select"
        style={{ width: 'auto' }}
        aria-label="Filter by priority"
        value={filterPriority}
        onChange={(e) => setFilterPriority(e.target.value as Priority | 'all')}
      >
        <option value="all">All Priorities</option>
        <option value="urgent">Urgent</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
        <option value="none">None</option>
      </select>
      <select
        className="field-select"
        style={{ width: 'auto' }}
        aria-label="Filter by type"
        value={filterKind}
        onChange={(e) => setFilterKind(e.target.value as TaskKind | 'all')}
      >
        <option value="all">All Types</option>
        <option value="task">Task</option>
        <option value="bug">Bug</option>
        <option value="feature">Feature</option>
        <option value="improvement">Improvement</option>
      </select>
      <select
        className="field-select"
        style={{ width: 'auto' }}
        aria-label="Filter by label"
        value={filterLabel}
        onChange={(e) => setFilterLabel(e.target.value)}
      >
        <option value="all">All Labels</option>
        {labels.map((l) => (
          <option key={l.id} value={l.id}>{l.name}</option>
        ))}
      </select>
      <select
        className="field-select"
        style={{ width: 'auto' }}
        aria-label="Filter by sprint"
        value={filterCycle}
        onChange={(e) => setFilterCycle(e.target.value)}
      >
        <option value="all">All Sprints</option>
        <option value="backlog">Backlog (No Sprint)</option>
        {cycles.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      {currentUserName && (
        <button
          type="button"
          className={onlyMine ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setOnlyMine((v) => !v)}
        >
          Assigned to Me
        </button>
      )}
    </div>
  );

  if (viewMode === 'list') {
    return (
      <div className="content-scroll">
        {filterBar}
        <table className="list-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Title</th>
              <th>Status</th>
              <th>Priority</th>
              <th>Type</th>
              <th>Points</th>
              <th>Assignee</th>
              <th>Due Date</th>
              <th>Labels</th>
            </tr>
          </thead>
          <tbody>
            {filteredTasks.map((t) => {
              const meta = getTaskMeta(t.id);
              return (
                <tr key={t.id} onClick={() => onSelectTask(t)}>
                  <td style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                    {project.key}-{t.number}
                  </td>
                  <td style={{ fontWeight: 500 }}>{t.title}</td>
                  <td style={{ textTransform: 'capitalize' }}>{t.status}</td>
                  <td style={{ textTransform: 'capitalize' }}>{t.priority}</td>
                  <td style={{ textTransform: 'capitalize' }}>{t.kind}</td>
                  <td>{meta.storyPoints ?? '—'}</td>
                  <td>{meta.assignee || '—'}</td>
                  <td>{t.due_date ?? '—'}</td>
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
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="content-scroll" style={{ display: 'flex', flexDirection: 'column', overflowY: 'hidden' }}>
      {filterBar}
      <div className="kanban-board" style={{ flex: 1 }}>
        {lanes.map((lane) => {
          const laneTasks = filteredTasks
            .filter((t) => t.lane_id === lane.id)
            .sort((a, b) => a.sort_order - b.sort_order);

          const otherLane = lanes.find((l) => l.id !== lane.id);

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
                {editingLaneId === lane.id ? (
                  <form
                    style={{ display: 'flex', gap: 4, flex: 1 }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (editingLaneName.trim()) {
                        await onRenameLane(lane.id, editingLaneName.trim());
                      }
                      setEditingLaneId(null);
                    }}
                  >
                    <input
                      autoFocus
                      className="field-input"
                      style={{ padding: '2px 6px' }}
                      value={editingLaneName}
                      onChange={(e) => setEditingLaneName(e.target.value)}
                      onBlur={() => setEditingLaneId(null)}
                    />
                  </form>
                ) : (
                  <>
                    <span>{lane.name}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ padding: 3 }}
                        title="Rename lane"
                        onClick={() => {
                          setEditingLaneId(lane.id);
                          setEditingLaneName(lane.name);
                        }}
                      >
                        <Pencil size={12} />
                      </button>
                      {lanes.length > 1 && otherLane && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ padding: 3 }}
                          title="Delete lane"
                          onClick={() => onDeleteLane(lane.id, otherLane.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      <span className="lane-count">{laneTasks.length}</span>
                    </div>
                  </>
                )}
              </div>

              <div className="lane-cards">
                {laneTasks.map((task) => {
                  const meta = getTaskMeta(task.id);
                  const doneSubs = meta.subtasks.filter((s) => s.done).length;
                  return (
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
                        <span style={{ textTransform: 'capitalize' }}>
                          {task.priority !== 'none' ? task.priority : task.kind}
                        </span>
                      </div>
                      <div className="task-title">{task.title}</div>
                      {(task.label_ids.length > 0 || task.due_date || meta.storyPoints !== null || meta.subtasks.length > 0 || meta.assignee) && (
                        <div className="task-badges">
                          {meta.storyPoints !== null && (
                            <span className="badge">{meta.storyPoints} pts</span>
                          )}
                          {meta.subtasks.length > 0 && (
                            <span className="badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <CheckSquare size={10} /> {doneSubs}/{meta.subtasks.length}
                            </span>
                          )}
                          {meta.assignee && (
                            <span className="badge">@{meta.assignee}</span>
                          )}
                          {task.due_date && (
                            <span className="badge">{task.due_date}</span>
                          )}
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
                  );
                })}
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
            <button type="submit" className="btn-secondary" aria-label="Add lane">
              <Plus size={14} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
