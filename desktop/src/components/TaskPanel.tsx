import React, { useEffect, useState } from 'react';
import { Archive, History, X } from 'lucide-react';
import { api } from '../api';
import type {
  Cycle,
  Module,
  Priority,
  Project,
  TaskChange,
  TaskItem,
  TaskKind,
  TaskLabel,
  TaskStatus,
} from '../types';

interface TaskPanelProps {
  project: Project;
  task: TaskItem;
  labels: TaskLabel[];
  modules: Module[];
  cycles: Cycle[];
  onClose: () => void;
  onUpdate: (task: TaskItem) => Promise<void>;
  onSetLabels: (taskId: string, labelIds: string[]) => Promise<void>;
  onArchive: (taskId: string) => Promise<void>;
}

const STATUSES: TaskStatus[] = ['Backlog', 'Todo', 'InProgress', 'InReview', 'Done', 'Cancelled'];
const PRIORITIES: Priority[] = ['None', 'Low', 'Medium', 'High', 'Urgent'];
const KINDS: TaskKind[] = ['Task', 'Bug', 'Feature', 'Chore'];

export const TaskPanel: React.FC<TaskPanelProps> = ({
  project,
  task,
  labels,
  modules,
  cycles,
  onClose,
  onUpdate,
  onSetLabels,
  onArchive,
}) => {
  const [tab, setTab] = useState<'details' | 'history'>('details');
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [history, setHistory] = useState<TaskChange[]>([]);

  useEffect(() => {
    setTitle(task.title);
    setNotes(task.notes);
    api.taskHistory(task.id).then(setHistory).catch(() => setHistory([]));
  }, [task.id, task.title, task.notes]);

  const toggleLabel = async (labelId: string) => {
    const exists = task.label_ids.includes(labelId);
    const next = exists
      ? task.label_ids.filter((id) => id !== labelId)
      : [...task.label_ids, labelId];
    await onSetLabels(task.id, next);
  };

  return (
    <aside className="task-panel">
      <div className="task-panel-header">
        <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>
          {project.key}-{task.number}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className={`icon-btn ${tab === 'details' ? 'active' : ''}`}
            onClick={() => setTab('details')}
          >
            Details
          </button>
          <button
            className={`icon-btn ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            <History size={14} />
            History
          </button>
          <button className="icon-btn" onClick={() => onArchive(task.id)} title="Archive">
            <Archive size={14} />
          </button>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={15} />
          </button>
        </div>
      </div>

      {tab === 'details' ? (
        <div className="task-panel-body">
          <input
            className="field-input"
            style={{ fontSize: 15, fontWeight: 600 }}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== task.title) {
                onUpdate({ ...task, title: title.trim() });
              }
            }}
          />

          <div className="field-row">
            <span className="field-label">Status</span>
            <select
              className="field-select"
              value={task.status}
              onChange={(e) => onUpdate({ ...task, status: e.target.value as TaskStatus })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Priority</span>
            <select
              className="field-select"
              value={task.priority}
              onChange={(e) => onUpdate({ ...task, priority: e.target.value as Priority })}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Kind</span>
            <select
              className="field-select"
              value={task.kind}
              onChange={(e) => onUpdate({ ...task, kind: e.target.value as TaskKind })}
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Module</span>
            <select
              className="field-select"
              value={task.module_id ?? ''}
              onChange={(e) =>
                onUpdate({ ...task, module_id: e.target.value || null })
              }
            >
              <option value="">None</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Sprint</span>
            <select
              className="field-select"
              value={task.cycle_id ?? ''}
              onChange={(e) =>
                onUpdate({ ...task, cycle_id: e.target.value || null })
              }
            >
              <option value="">Backlog (No Sprint)</option>
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Due date</span>
            <input
              type="date"
              className="field-input"
              value={
                task.due_at
                  ? new Date(task.due_at * 1000).toISOString().slice(0, 10)
                  : ''
              }
              onChange={(e) => {
                const val = e.target.value;
                const ts = val ? Math.floor(new Date(val + 'T12:00:00Z').getTime() / 1000) : null;
                onUpdate({ ...task, due_at: ts });
              }}
            />
          </div>

          <div className="field-row">
            <span className="field-label">Labels</span>
            <div className="task-badges">
              {labels.map((lbl) => {
                const active = task.label_ids.includes(lbl.id);
                return (
                  <button
                    key={lbl.id}
                    type="button"
                    className="badge"
                    onClick={() => toggleLabel(lbl.id)}
                    style={{
                      borderLeft: `3px solid ${lbl.color}`,
                      outline: active ? '2px solid var(--accent)' : 'none',
                    }}
                  >
                    {lbl.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: 6 }}>Notes</div>
            <textarea
              className="field-textarea"
              placeholder="Add notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => {
                if (notes !== task.notes) {
                  onUpdate({ ...task, notes });
                }
              }}
            />
          </div>
        </div>
      ) : (
        <div className="task-panel-body">
          {history.length === 0 ? (
            <div style={{ color: 'var(--text-muted)' }}>No changes recorded yet.</div>
          ) : (
            history.map((h) => (
              <div
                key={h.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--surface-2)',
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 600 }}>{h.field}</div>
                <div style={{ color: 'var(--text-muted)' }}>
                  {h.old_value ?? '—'} → {h.new_value ?? '—'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  {new Date(h.changed_at * 1000).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </aside>
  );
};
