import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Cycle, Module, Project, TaskItem, TaskLabel } from '../types';

export const CyclesView: React.FC<{
  cycles: Cycle[];
  tasks: TaskItem[];
  onCreateCycle: (name: string, startsAt: number, endsAt: number) => Promise<void>;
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
          const now = Math.floor(Date.now() / 1000);
          await onCreateCycle(name.trim(), now, now + 14 * 86400);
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
          const done = cTasks.filter((t) => t.status === 'Done').length;
          const pct = cTasks.length ? Math.round((done / cTasks.length) * 100) : 0;
          return (
            <div key={c.id} className="task-card">
              <div style={{ fontWeight: 600 }}>{c.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {new Date(c.starts_at * 1000).toLocaleDateString()} – {new Date(c.ends_at * 1000).toLocaleDateString()}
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

export const OverviewView: React.FC<{ project: Project; tasks: TaskItem[] }> = ({
  project,
  tasks,
}) => {
  const done = tasks.filter((t) => t.status === 'Done').length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="content-scroll">
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
        {project.icon ? `${project.icon} ` : ''}{project.name}
      </h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
        {project.description || 'No project description.'}
      </p>
      <div className="task-card" style={{ maxWidth: 420 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span>Completion</span>
          <strong>{done} / {tasks.length} ({pct}%)</strong>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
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
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>Modules</h2>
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
          const done = mTasks.filter((t) => t.status === 'Done').length;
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
