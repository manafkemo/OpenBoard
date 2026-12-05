import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { Project, SearchResults, TaskItem } from '../types';

interface CommandPaletteProps {
  open: boolean;
  projects: Project[];
  onClose: () => void;
  onSelectProject: (id: string) => void;
  onSelectTask: (projectId: string, task: TaskItem) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  projects,
  onClose,
  onSelectProject,
  onSelectTask,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setResults(null);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (!q) {
      setResults(null);
      return;
    }
    const timer = setTimeout(() => {
      api.search(q, 25).then(setResults).catch(() => setResults(null));
    }, 100);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const projectMap = new Map(projects.map((p) => [p.id, p]));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette-input"
          placeholder="Search work items, projects, notes, labels..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="palette-list">
          {!results &&
            projects.map((p) => (
              <button
                key={p.id}
                className="palette-item"
                onClick={() => {
                  onSelectProject(p.id);
                  onClose();
                }}
              >
                <span>{p.icon ? `${p.icon} ` : ''}{p.name}</span>
                <span className="badge">{p.key}</span>
              </button>
            ))}

          {results?.projects.map((p) => (
            <button
              key={p.id}
              className="palette-item"
              onClick={() => {
                onSelectProject(p.id);
                onClose();
              }}
            >
              <span>Project: {p.name}</span>
              <span className="badge">{p.key}</span>
            </button>
          ))}

          {results?.tasks.map((t) => {
            const p = projectMap.get(t.project_id);
            return (
              <button
                key={t.id}
                className="palette-item"
                onClick={() => {
                  onSelectTask(t.project_id, t);
                  onClose();
                }}
              >
                <span>
                  <strong style={{ color: 'var(--text-muted)', marginRight: 8 }}>
                    {p?.key ?? 'TASK'}-{t.number}
                  </strong>
                  {t.title}
                </span>
                <span className="badge">{t.status}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
