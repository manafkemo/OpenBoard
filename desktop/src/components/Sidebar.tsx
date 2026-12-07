import React from 'react';
import {
  Archive,
  CalendarRange,
  FolderKanban,
  Home,
  LayoutGrid,
  Layers,
  Pin as PinIcon,
  Plus,
  Settings,
  Tag,
} from 'lucide-react';
import type { Pin, Project } from '../types';

export type NavTab = 'home' | 'overview' | 'board' | 'cycles' | 'modules' | 'labels' | 'archive';

interface SidebarProps {
  collapsed: boolean;
  width: number;
  onResize: (w: number) => void;
  projects: Project[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pins: Pin[];
  onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  width,
  onResize,
  projects,
  activeProjectId,
  onSelectProject,
  onNewProject,
  activeTab,
  onSelectTab,
  pins,
  onOpenSettings,
}) => {
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: MouseEvent) => {
      const next = Math.max(190, Math.min(340, startW + (ev.clientX - startX)));
      onResize(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <aside
      className={`sidebar ${collapsed ? 'collapsed' : ''}`}
      style={{ width: `${width}px`, marginLeft: collapsed ? `-${width}px` : 0 }}
    >
      <div className="project-switcher">
        <select
          value={activeProjectId ?? ''}
          onChange={(e) => onSelectProject(e.target.value)}
          aria-label="Select project"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.icon ? `${p.icon} ` : ''}{p.name} ({p.key})
            </option>
          ))}
        </select>
        <button className="icon-btn" onClick={onNewProject} title="New project">
          <Plus size={15} />
        </button>
      </div>

      <div className="nav-section">
        <button
          className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => onSelectTab('home')}
        >
          <Home size={15} />
          <span>Home</span>
          <span className="kbd" style={{ marginLeft: 'auto' }}>Ctrl+0</span>
        </button>
      </div>

      {activeProjectId && (
        <div className="nav-section">
          <div className="nav-label">Project</div>
          <button
            className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => onSelectTab('overview')}
          >
            <LayoutGrid size={15} />
            <span>Overview</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'board' ? 'active' : ''}`}
            onClick={() => onSelectTab('board')}
          >
            <FolderKanban size={15} />
            <span>Work items</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'cycles' ? 'active' : ''}`}
            onClick={() => onSelectTab('cycles')}
          >
            <CalendarRange size={15} />
            <span>Sprints / Cycles</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'modules' ? 'active' : ''}`}
            onClick={() => onSelectTab('modules')}
          >
            <Layers size={15} />
            <span>Modules</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'labels' ? 'active' : ''}`}
            onClick={() => onSelectTab('labels')}
          >
            <Tag size={15} />
            <span>Labels</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'archive' ? 'active' : ''}`}
            onClick={() => onSelectTab('archive')}
          >
            <Archive size={15} />
            <span>Archive</span>
          </button>
        </div>
      )}

      {pins.length > 0 && (
        <div className="nav-section">
          <div className="nav-label">Pinned ({pins.length})</div>
          {pins.slice(0, 6).map((pin) => (
            <div key={pin.id} className="nav-item" style={{ fontSize: 12 }}>
              <PinIcon size={13} />
              <span>{pin.kind}</span>
            </div>
          ))}
        </div>
      )}

      <div className="sidebar-footer">
        <button className="nav-item" onClick={onOpenSettings}>
          <Settings size={15} />
          <span>Settings & Data</span>
        </button>
      </div>

      <div className="sidebar-resizer" onMouseDown={startResize} />
    </aside>
  );
};
