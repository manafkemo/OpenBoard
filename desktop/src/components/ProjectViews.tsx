import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getTaskMeta } from '../jiraMeta';
import type { Cycle, Module, Project, TaskItem, TaskLabel } from '../types';

export const CyclesView: React.FC<{
  cycles: Cycle[];
  tasks: TaskItem[];
  onCreateCycle: (name: string, startDate: string, endDate: string) => Promise<void>;
}> = ({ cycles, tasks, onCreateCycle }) => {
  const [name, setName] = useState('');
  return (
    <div className="content-scroll">
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>Sprints / Cycles</h2>
      <form
        className="inline-add"
        style={{ maxWidth: 380, marginBottom: 16 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const startDate = new Date().toISOString().slice(0, 10);
          const endDate = new Date(Date.now() + 14 * 86400 * 1000).toISOString().slice(0, 10);
          await onCreateCycle(name.trim(), startDate, endDate);
          setName('');
        }}
      >
        <input
          placeholder="New 2-week sprint name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn-primary" type="submit">Create Sprint</button>
      </form>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
        {cycles.map((c) => {
          const cTasks = tasks.filter((t) => t.cycle_id === c.id);
          const done = cTasks.filter((t) => t.status === 'done').length;
          const pct = cTasks.length ? Math.round((done / cTasks.length) * 100) : 0;
          return (
            <div key={c.id} className="task-card">
              <div style={{ fontWeight: 600 }}>{c.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {c.start_date} – {c.end_date}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {done} / {cTasks.length} done ({pct}%)
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const OverviewView: React.FC<{
  project: Project;
  tasks: TaskItem[];
  onUpdateProject: (p: Project) => Promise<void>;
}> = ({ project, tasks, onUpdateProject }) => {
  const [name, setName] = useState(project.name);
  const [notes, setNotes] = useState(project.notes);
  const [accent, setAccent] = useState(project.theme_colors[0] ?? '#6366F1');
  const [grain, setGrain] = useState(project.theme_grain);

  const done = tasks.filter((t) => t.status === 'done').length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="content-scroll">
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
        {project.icon ? `${project.icon} ` : ''}{project.name} ({project.key})
      </h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
        {project.notes || 'No project notes.'}
      </p>
      <div className="task-card" style={{ maxWidth: 460, marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span>Completion</span>
          <strong>{done} / {tasks.length} ({pct}%)</strong>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <form
        className="task-card"
        style={{ maxWidth: 460, gap: 12 }}
        onSubmit={async (e) => {
          e.preventDefault();
          await onUpdateProject({
            ...project,
            name: name.trim() || project.name,
            notes,
            theme_colors: [accent.toUpperCase()],
            theme_grain: grain,
          });
        }}
      >
        <strong>Project Settings &amp; Theme</strong>
        <div className="field-row">
          <span className="field-label">Name</span>
          <input className="field-input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field-row">
          <span className="field-label">Theme color</span>
          <input
            type="color"
            value={accent}
            onChange={(e) => setAccent(e.target.value)}
            style={{ width: 42, height: 28, padding: 2 }}
          />
        </div>
        <div className="field-row">
          <span className="field-label">Grain</span>
          <input
            type="checkbox"
            checked={grain > 0}
            onChange={(e) => setGrain(e.target.checked ? 50 : 0)}
          />
        </div>
        <div>
          <div className="field-label" style={{ marginBottom: 6 }}>Description / Notes</div>
          <textarea
            className="field-textarea"
            style={{ minHeight: 70 }}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-start' }}>
          Save Project Settings
        </button>
      </form>
    </div>
  );
};

export const ReportsView: React.FC<{
  project: Project;
  tasks: TaskItem[];
  cycles: Cycle[];
}> = ({ project, tasks, cycles }) => {
  const statuses: Array<[string, number]> = [
    ['Backlog', tasks.filter((t) => t.status === 'backlog').length],
    ['Todo', tasks.filter((t) => t.status === 'todo').length],
    ['In Progress', tasks.filter((t) => t.status === 'doing').length],
    ['Done', tasks.filter((t) => t.status === 'done').length],
  ];
  const priorities: Array<[string, number]> = [
    ['Urgent', tasks.filter((t) => t.priority === 'urgent').length],
    ['High', tasks.filter((t) => t.priority === 'high').length],
    ['Medium', tasks.filter((t) => t.priority === 'medium').length],
    ['Low', tasks.filter((t) => t.priority === 'low').length],
    ['None', tasks.filter((t) => t.priority === 'none').length],
  ];
  const totalPoints = tasks.reduce((s, t) => s + (getTaskMeta(t.id).storyPoints ?? 0), 0);
  const donePoints = tasks
    .filter((t) => t.status === 'done')
    .reduce((s, t) => s + (getTaskMeta(t.id).storyPoints ?? 0), 0);

  return (
    <div className="content-scroll">
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 14 }}>
        Reports &amp; Velocity — {project.name}
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
        <div className="task-card">
          <strong>Story Points Velocity</strong>
          <div style={{ fontSize: 22, fontWeight: 700 }}>
            {donePoints} / {totalPoints} pts
          </div>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${totalPoints ? Math.round((donePoints / totalPoints) * 100) : 0}%` }}
            />
          </div>
        </div>

        <div className="task-card">
          <strong>By Status</strong>
          {statuses.map(([label, count]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span>{label}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>

        <div className="task-card">
          <strong>By Priority</strong>
          {priorities.map(([label, count]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span>{label}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>

        <div className="task-card">
          <strong>Sprints ({cycles.length})</strong>
          {cycles.length === 0 ? (
            <span style={{ color: 'var(--text-muted)' }}>No sprints created yet.</span>
          ) : (
            cycles.map((c) => {
              const cTasks = tasks.filter((t) => t.cycle_id === c.id);
              const done = cTasks.filter((t) => t.status === 'done').length;
              return (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>{c.name}</span>
                  <strong>{done}/{cTasks.length}</strong>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export const ModulesView: React.FC<{
  modules: Module[];
  tasks: TaskItem[];
  onCreateModule: (name: string, description: string) => Promise<void>;
}> = ({ modules, tasks, onCreateModule }) => {
  const [name, setName] = useState('');
  return (
    <div className="content-scroll">
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>Modules / Epics</h2>
      <form
        className="inline-add"
        style={{ maxWidth: 360, marginBottom: 16 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await onCreateModule(name.trim(), '');
          setName('');
        }}
      >
        <input
          placeholder="New module name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn-primary" type="submit">Add</button>
      </form>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
        {modules.map((m) => {
          const mTasks = tasks.filter((t) => t.module_id === m.id);
          const done = mTasks.filter((t) => t.status === 'done').length;
          const pct = mTasks.length ? Math.round((done / mTasks.length) * 100) : 0;
          return (
            <div key={m.id} className="task-card">
              <div style={{ fontWeight: 600 }}>{m.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {done} / {mTasks.length} done ({pct}%)
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const LabelsView: React.FC<{
  labels: TaskLabel[];
  tasks: TaskItem[];
  onCreateLabel: (name: string, color: string) => Promise<void>;
}> = ({ labels, tasks, onCreateLabel }) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#6366f1');
  return (
    <div className="content-scroll">
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>Labels</h2>
      <form
        className="inline-add"
        style={{ maxWidth: 380, marginBottom: 16 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await onCreateLabel(name.trim(), color);
          setName('');
        }}
      >
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          style={{ width: 38, flex: 'none', padding: 2 }}
        />
        <input
          placeholder="New label name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn-primary" type="submit">Add</button>
      </form>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 480 }}>
        {labels.map((l) => {
          const count = tasks.filter((t) => t.label_ids.includes(l.id)).length;
          return (
            <div
              key={l.id}
              className="task-card"
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 10, height: 10, borderRadius: 99, background: l.color }} />
                <strong>{l.name}</strong>
              </div>
              <span className="badge">{count} items</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ArchiveView: React.FC<{
  project: Project;
  archived: TaskItem[];
  onRestore: (id: string) => Promise<void>;
}> = ({ project, archived, onRestore }) => (
  <div className="content-scroll">
    <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>Archive</h2>
    {archived.length === 0 ? (
      <div style={{ color: 'var(--text-muted)' }}>No archived work items.</div>
    ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 600 }}>
        {archived.map((t) => (
          <div
            key={t.id}
            className="task-card"
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <div>
              <span style={{ color: 'var(--text-muted)', marginRight: 8 }}>
                {project.key}-{t.number}
              </span>
              <span>{t.title}</span>
            </div>
            <button className="btn-secondary" onClick={() => onRestore(t.id)}>
              <RotateCcw size={13} /> Restore
            </button>
          </div>
        ))}
      </div>
    )}
  </div>
);
