import React, { useEffect, useState } from 'react';
import { Archive, History, Link2, MessageSquare, Pin as PinIcon, Plus, Trash2, X } from 'lucide-react';
import { api } from '../api';
import { getTaskMeta, saveTaskMeta, type IssueLink, type TaskJiraMeta } from '../jiraMeta';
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
  isPinned: boolean;
  onTogglePin: () => Promise<void>;
  onClose: () => void;
  onUpdate: (task: TaskItem) => Promise<void>;
  onSetLabels: (taskId: string, labelIds: string[]) => Promise<void>;
  onArchive: (taskId: string) => Promise<void>;
  onMetaChanged: () => void;
}

const STATUSES: Array<[TaskStatus, string]> = [
  ['backlog', 'Backlog'],
  ['todo', 'Todo'],
  ['doing', 'In Progress'],
  ['done', 'Done'],
];
const PRIORITIES: Array<[Priority, string]> = [
  ['none', 'None'],
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
  ['urgent', 'Urgent'],
];
const KINDS: Array<[TaskKind, string]> = [
  ['task', 'Task'],
  ['bug', 'Bug'],
  ['feature', 'Feature'],
  ['improvement', 'Improvement'],
];

export const TaskPanel: React.FC<TaskPanelProps> = ({
  project,
  task,
  labels,
  modules,
  cycles,
  isPinned,
  onTogglePin,
  onClose,
  onUpdate,
  onSetLabels,
  onArchive,
  onMetaChanged,
}) => {
  const [tab, setTab] = useState<'details' | 'comments' | 'history'>('details');
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [history, setHistory] = useState<TaskChange[]>([]);
  const [meta, setMeta] = useState<TaskJiraMeta>(() => getTaskMeta(task.id));
  const [newSubtask, setNewSubtask] = useState('');
  const [newComment, setNewComment] = useState('');
  const [linkType, setLinkType] = useState<IssueLink['type']>('blocks');
  const [linkTarget, setLinkTarget] = useState('');

  useEffect(() => {
    setTitle(task.title);
    setNotes(task.notes);
    setMeta(getTaskMeta(task.id));
    api.taskHistory(task.id).then(setHistory).catch(() => setHistory([]));
    api.getTaskMeta(task.id).then((raw) => {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          const merged: TaskJiraMeta = {
            storyPoints: parsed.storyPoints ?? null,
            assignee: parsed.assignee ?? '',
            subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [],
            comments: Array.isArray(parsed.comments) ? parsed.comments : [],
            links: Array.isArray(parsed.links) ? parsed.links : [],
          };
          setMeta(merged);
          saveTaskMeta(task.id, merged);
        }
      } catch { /* ignore */ }
    }).catch(() => {});
  }, [task.id, task.title, task.notes, task.status, task.priority, task.kind, task.due_date, task.label_ids]);

  const updateMeta = (next: TaskJiraMeta) => {
    setMeta(next);
    saveTaskMeta(task.id, next);
    void api.setTaskMeta(task.id, JSON.stringify(next));
    onMetaChanged();
  };

  const toggleLabel = async (labelId: string) => {
    const exists = task.label_ids.includes(labelId);
    const next = exists
      ? task.label_ids.filter((id) => id !== labelId)
      : [...task.label_ids, labelId];
    await onSetLabels(task.id, next);
  };

  return (
    <aside className="task-panel" aria-label="Task details">
      <div className="task-panel-header">
        <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>
          {project.key}-{task.number}
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            className={`icon-btn ${tab === 'details' ? 'active' : ''}`}
            onClick={() => setTab('details')}
          >
            Details
          </button>
          <button
            className={`icon-btn ${tab === 'comments' ? 'active' : ''}`}
            onClick={() => setTab('comments')}
          >
            <MessageSquare size={13} />
            {meta.comments.length > 0 ? `(${meta.comments.length})` : ''}
          </button>
          <button
            className={`icon-btn ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            <History size={14} />
            History
          </button>
          <button
            className="icon-btn"
            onClick={onTogglePin}
            title={isPinned ? 'Unpin' : 'Pin'}
            style={isPinned ? { color: 'var(--accent)' } : undefined}
          >
            <PinIcon size={14} />
          </button>
          <button className="icon-btn" onClick={() => onArchive(task.id)} title="Archive">
            <Archive size={14} />
          </button>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={15} />
          </button>
        </div>
      </div>

      {tab === 'details' && (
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
              {STATUSES.map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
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
              {PRIORITIES.map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Type</span>
            <select
              className="field-select"
              value={task.kind}
              onChange={(e) => onUpdate({ ...task, kind: e.target.value as TaskKind })}
            >
              {KINDS.map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Story Points</span>
            <input
              type="number"
              min={0}
              max={100}
              className="field-input"
              placeholder="e.g. 3"
              aria-label="Story Points"
              value={meta.storyPoints ?? ''}
              onChange={(e) => {
                const v = e.target.value === '' ? null : Number(e.target.value);
                updateMeta({ ...meta, storyPoints: v });
              }}
            />
          </div>

          <div className="field-row">
            <span className="field-label">Assignee</span>
            <input
              className="field-input"
              placeholder="Unassigned"
              aria-label="Assignee"
              value={meta.assignee}
              onChange={(e) => updateMeta({ ...meta, assignee: e.target.value })}
            />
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
              value={task.due_date ?? ''}
              onChange={(e) =>
                onUpdate({ ...task, due_date: e.target.value || null })
              }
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

          {/* Subtasks */}
          <div>
            <div className="field-label" style={{ marginBottom: 6 }}>
              Subtasks ({meta.subtasks.filter((s) => s.done).length}/{meta.subtasks.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 6 }}>
              {meta.subtasks.map((sub) => (
                <div key={sub.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={sub.done}
                    onChange={() =>
                      updateMeta({
                        ...meta,
                        subtasks: meta.subtasks.map((s) =>
                          s.id === sub.id ? { ...s, done: !s.done } : s
                        ),
                      })
                    }
                  />
                  <span style={{ flex: 1, textDecoration: sub.done ? 'line-through' : 'none', color: sub.done ? 'var(--text-muted)' : 'inherit' }}>
                    {sub.title}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ padding: 2 }}
                    onClick={() =>
                      updateMeta({
                        ...meta,
                        subtasks: meta.subtasks.filter((s) => s.id !== sub.id),
                      })
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
            <form
              className="inline-add"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSubtask.trim()) return;
                updateMeta({
                  ...meta,
                  subtasks: [
                    ...meta.subtasks,
                    { id: String(Date.now()), title: newSubtask.trim(), done: false },
                  ],
                });
                setNewSubtask('');
              }}
            >
              <input
                placeholder="Add subtask..."
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
              />
              <button type="submit" className="btn-secondary" aria-label="Add subtask">
                <Plus size={13} />
              </button>
            </form>
          </div>

          {/* Issue Links */}
          <div>
            <div className="field-label" style={{ marginBottom: 6 }}>Issue Links</div>
            {meta.links.map((lk) => (
              <div key={lk.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, fontSize: 12 }}>
                <Link2 size={12} />
                <span className="badge">{lk.type}</span>
                <strong>{lk.targetKey}</strong>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ marginLeft: 'auto', padding: 2 }}
                  onClick={() =>
                    updateMeta({ ...meta, links: meta.links.filter((x) => x.id !== lk.id) })
                  }
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            <form
              className="inline-add"
              onSubmit={(e) => {
                e.preventDefault();
                if (!linkTarget.trim()) return;
                updateMeta({
                  ...meta,
                  links: [
                    ...meta.links,
                    { id: String(Date.now()), type: linkType, targetKey: linkTarget.trim().toUpperCase() },
                  ],
                });
                setLinkTarget('');
              }}
            >
              <select
                className="field-select"
                style={{ width: 105, flex: 'none' }}
                value={linkType}
                onChange={(e) => setLinkType(e.target.value as IssueLink['type'])}
              >
                <option value="blocks">blocks</option>
                <option value="blocked by">blocked by</option>
                <option value="relates to">relates to</option>
                <option value="duplicates">duplicates</option>
              </select>
              <input
                placeholder="WEB-2"
                value={linkTarget}
                onChange={(e) => setLinkTarget(e.target.value)}
              />
              <button type="submit" className="btn-secondary" aria-label="Link issue">
                <Plus size={13} />
              </button>
            </form>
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
      )}

      {tab === 'comments' && (
        <div className="task-panel-body">
          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!newComment.trim()) return;
              updateMeta({
                ...meta,
                comments: [
                  {
                    id: String(Date.now()),
                    author: meta.assignee || 'Me',
                    text: newComment.trim(),
                    createdAt: Date.now(),
                  },
                  ...meta.comments,
                ],
              });
              setNewComment('');
            }}
          >
            <textarea
              className="field-textarea"
              style={{ minHeight: 70 }}
              placeholder="Write a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
            <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-end' }}>
              Post Comment
            </button>
          </form>
          {meta.comments.length === 0 ? (
            <div style={{ color: 'var(--text-muted)' }}>No comments yet.</div>
          ) : (
            meta.comments.map((c) => (
              <div
                key={c.id}
                style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--surface-2)', fontSize: 12 }}
              >
                <div style={{ fontWeight: 600 }}>{c.author}</div>
                <div style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{c.text}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  {new Date(c.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="task-panel-body">
          {history.length === 0 ? (
            <div style={{ color: 'var(--text-muted)' }}>No changes recorded yet.</div>
          ) : (
            history.map((h, i) => (
              <div
                key={`${h.task_id}-${h.at}-${i}`}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--surface-2)',
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 600 }}>{h.field}</div>
                <div style={{ color: 'var(--text-muted)' }}>
                  {h.old_value || '—'} → {h.new_value || '—'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  {new Date(h.at * 1000).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </aside>
  );
};
