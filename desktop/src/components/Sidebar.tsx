import React from 'react';
import {
  Archive,
  BarChart3,
  Bot,
  CalendarRange,
  FolderKanban,
  Home,
  LayoutGrid,
  Layers,
  Pin as PinIcon,
  Plus,
  Settings,
  Tag,
  Users,
} from 'lucide-react';
import type { Pin, Project, TaskItem } from '../types';

export type NavTab = 'home' | 'overview' | 'board' | 'cycles' | 'modules' | 'labels' | 'reports' | 'archive';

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
  tasks: TaskItem[];
  syncLabel: string;
  onSelectPinnedTask: (task: TaskItem) => void;
  onOpenAccount: () => void;
  onOpenMcp: () => void;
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
  tasks,
  syncLabel,
  onSelectPinnedTask,
  onOpenAccount,
  onOpenMcp,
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
            className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`}
            onClick={() => onSelectTab('reports')}
          >
            <BarChart3 size={15} />
            <span>Reports</span>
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
          {pins.slice(0, 6).map((pin) => {
            const task = tasks.find((t) => t.id === pin.item_id);
            return (
              <button
                key={pin.id}
                className="nav-item"
                style={{ fontSize: 12 }}
                onClick={() => task && onSelectPinnedTask(task)}
              >
                <PinIcon size={13} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {task ? task.title : pin.kind}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="sidebar-footer">
        <button className="nav-item" onClick={onOpenAccount}>
          <Users size={15} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {syncLabel}
          </span>
        </button>
        <button className="nav-item" onClick={onOpenMcp}>
          <Bot size={15} />
          <span>MCP Server</span>
        </button>
        <button className="nav-item" onClick={onOpenSettings}>
          <Settings size={15} />
          <span>Settings & Data</span>
        </button>
      </div>

      <div className="sidebar-resizer" onMouseDown={startResize} />
    </aside>
  );
};
