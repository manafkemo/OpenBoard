import React, { useCallback, useEffect, useState } from 'react';
import { Columns3, List, PanelLeft, Search, X } from 'lucide-react';
import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { relaunch } from '@tauri-apps/plugin-process';
import { check } from '@tauri-apps/plugin-updater';
import { api, isTauri } from './api';
import { BoardView } from './components/BoardView';
import { CommandPalette } from './components/CommandPalette';
import { HomeView } from './components/HomeView';
import { McpModal } from './components/McpModal';
import { ArchiveView, CyclesView, LabelsView, ModulesView, OverviewView, ReportsView } from './components/ProjectViews';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar, type NavTab } from './components/Sidebar';
import { TaskPanel } from './components/TaskPanel';
import type {
  Cycle,
  ImportMode,
  Lane,
  Module,
  Pin,
  Project,
  TaskItem,
  TaskLabel,
  ThemeMode,
} from './types';

export const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('board');
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(240);

  const [lanes, setLanes] = useState<Lane[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [archived, setArchived] = useState<TaskItem[]>([]);
  const [labels, setLabels] = useState<TaskLabel[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [pins, setPins] = useState<Pin[]>([]);
  const [tasksByProject, setTasksByProject] = useState<Record<string, TaskItem[]>>({});

  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [theme, setTheme] = useState<ThemeMode>('auto');
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const [autoUpdate, setAutoUpdate] = useState<boolean>(() => {
    const saved = localStorage.getItem('openboard.autoUpdate');
    return saved === null ? true : saved === 'true';
  });
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
  const [updateProgress, setUpdateProgress] = useState<number | null>(null);
  const [updateReadyToRestart, setUpdateReadyToRestart] = useState(false);
  const [updateBannerOpen, setUpdateBannerOpen] = useState(false);
  const [metaTick, setMetaTick] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  const loadProjects = useCallback(async () => {
    try {
      let list = await api.listProjects(false);
      if (list.length === 0) {
        const created = await api.createProject('My Project');
        list = [created];
      }
      setProjects(list);
      setActiveProjectId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0].id));
      setErrorMsg(null);
    } catch (e) {
      setErrorMsg(String(e));
    }
  }, []);

  const loadProjectData = useCallback(async (projectId: string) => {
    try {
      const [ln, tk, ar, lb, md, cy, pn] = await Promise.all([
        api.listLanes(projectId),
        api.listTasks(projectId),
        api.archivedTasks(projectId),
        api.listLabels(projectId),
        api.listModules(projectId),
        api.listCycles(projectId),
        api.listPins(projectId),
      ]);
      setLanes(ln);
      setTasks(tk);
      setArchived(ar);
      setLabels(lb);
      setModules(md);
      setCycles(cy);
      setPins(pn);
      setTasksByProject((prev) => ({ ...prev, [projectId]: tk }));
      setSelectedTask((prev) => (prev ? tk.find((t) => t.id === prev.id) ?? null : null));
    } catch (e) {
      setErrorMsg(String(e));
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (activeProjectId) {
      loadProjectData(activeProjectId);
    }
  }, [activeProjectId, loadProjectData]);

  // Apply theme
  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const effective = theme === 'auto' ? (prefersDark ? 'dark' : 'light') : theme;
    document.documentElement.setAttribute('data-theme', effective);
  }, [theme]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
      } else if (e.key === '0') {
        e.preventDefault();
        setActiveTab('home');
      } else if (e.key === 'Enter' && selectedTask && activeProjectId) {
        e.preventDefault();
        await api.setTaskStatus(selectedTask.id, 'done');
        await loadProjectData(activeProjectId);
      } else if ((e.key === ']' || e.key === '[') && selectedTask && activeProjectId) {
        e.preventDefault();
        const idx = lanes.findIndex((l) => l.id === selectedTask.lane_id);
        const nextIdx = e.key === ']' ? idx + 1 : idx - 1;
        if (nextIdx >= 0 && nextIdx < lanes.length) {
          await api.moveTask(selectedTask.id, lanes[nextIdx].id, 0);
          await loadProjectData(activeProjectId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedTask, activeProjectId, lanes, loadProjectData]);

  const handleCheckForUpdates = useCallback(async (silent = false) => {
    if (!isTauri()) {
      if (!silent) setUpdateStatus('Updates are only available in the desktop app.');
      return;
    }
    try {
      if (!silent) setUpdateStatus('Checking for updates...');
      const update = await check();
      if (update) {
        const confirmed = window.confirm(
          `OpenBoard ${update.version} is available. Download and install now?`
        );
        if (confirmed) {
          setUpdateBannerOpen(true);
          setUpdateReadyToRestart(false);
          setUpdateProgress(0);
          setUpdateStatus(`Downloading ${update.version}... 0%`);
          let downloaded = 0;
          let contentLength = 0;
          await update.downloadAndInstall((event) => {
            if (event.event === 'Started') {
              contentLength = event.data.contentLength ?? 0;
            } else if (event.event === 'Progress') {
              downloaded += event.data.chunkLength;
              const pct = contentLength > 0 ? Math.min(100, Math.round((downloaded / contentLength) * 100)) : 50;
              setUpdateProgress(pct);
              const mbDone = (downloaded / 1048576).toFixed(1);
              const mbTotal = contentLength > 0 ? ` / ${(contentLength / 1048576).toFixed(1)} MB` : ' MB';
              setUpdateStatus(`Downloading ${update.version}... ${pct}% (${mbDone}${mbTotal})`);
            } else if (event.event === 'Finished') {
              setUpdateProgress(100);
            }
          });
          setUpdateProgress(100);
          setUpdateReadyToRestart(true);
          setUpdateStatus(
            `Update ${update.version} installed! OpenBoard will now restart to apply the new features.`
          );
          setTimeout(() => {
            void relaunch();
          }, 2500);
        } else {
          setUpdateStatus(`Update ${update.version} available.`);
        }
      } else if (!silent) {
        setUpdateStatus('You are on the latest version.');
      }
    } catch (e) {
      setUpdateProgress(null);
      if (!silent) setUpdateStatus(`Update check failed: ${String(e)}`);
    }
  }, []);

  useEffect(() => {
    if (autoUpdate) {
      handleCheckForUpdates(true);
    }
  }, [autoUpdate, handleCheckForUpdates]);

  const handleExportAll = async () => {
    const json = await api.exportAllJson();
    if (isTauri()) {
      const path = await saveDialog({
        defaultPath: 'openboard-export.json',
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });
      if (path) await writeTextFile(path, json);
    } else {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'openboard-export.json';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleImport = async (mode: ImportMode) => {
    if (isTauri()) {
      const path = await openDialog({
        multiple: false,
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });
      if (typeof path === 'string') {
        const json = await readTextFile(path);
        await api.importJson(json, mode);
        await loadProjects();
        if (activeProjectId) await loadProjectData(activeProjectId);
      }
    } else {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const json = await file.text();
        await api.importJson(json, mode);
        await loadProjects();
        if (activeProjectId) await loadProjectData(activeProjectId);
      };
      input.click();
    }
  };

  const accentHex = activeProject?.theme_colors?.[0];

  return (
    <div
      className={`app-shell ${(activeProject?.theme_grain ?? 0) > 0 ? 'has-grain' : ''}`}
      style={
        accentHex && accentHex.startsWith('#')
          ? ({ '--accent': accentHex } as React.CSSProperties)
          : undefined
      }
    >
      <Sidebar
        collapsed={sidebarCollapsed}
        width={sidebarWidth}
        onResize={setSidebarWidth}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          if (activeTab === 'home') setActiveTab('board');
        }}
        onNewProject={() => {
          setNewProjectName('');
          setNewProjectOpen(true);
        }}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pins={pins}
        tasks={tasks}
        onSelectPinnedTask={(t) => {
          setActiveTab('board');
          setSelectedTask(t);
        }}
        onOpenMcp={() => setMcpOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title="Toggle sidebar (Ctrl+S)"
            >
              <PanelLeft size={16} />
            </button>
            <strong>
              {activeTab === 'home' ? 'Home' : activeProject?.name ?? 'OpenBoard'}
            </strong>
          </div>

          <div className="topbar-right">
            {activeTab === 'board' && (
              <>
                <button
                  className={`icon-btn ${viewMode === 'kanban' ? 'active' : ''}`}
                  onClick={() => setViewMode('kanban')}
                >
                  <Columns3 size={15} /> Kanban
                </button>
                <button
                  className={`icon-btn ${viewMode === 'list' ? 'active' : ''}`}
                  onClick={() => setViewMode('list')}
                >
                  <List size={15} /> List
                </button>
              </>
            )}
            <button className="btn-secondary" onClick={() => setPaletteOpen(true)}>
              <Search size={14} /> Search <span className="kbd">Ctrl+K</span>
            </button>
          </div>
        </header>

        {errorMsg && (
          <div style={{ padding: '8px 16px', background: 'var(--danger)', color: '#fff' }}>
            {errorMsg}
          </div>
        )}

        <div className="workspace">
          {activeTab === 'home' && (
            <HomeView
              projects={projects}
              tasksByProject={tasksByProject}
              onOpenTask={(pid, t) => {
                setActiveProjectId(pid);
                setActiveTab('board');
                setSelectedTask(t);
              }}
            />
          )}

          {activeTab === 'overview' && activeProject && (
            <OverviewView
              project={activeProject}
              tasks={tasks}
              onUpdateProject={async (updated) => {
                await api.updateProject(updated);
                await loadProjects();
              }}
            />
          )}

          {activeTab === 'board' && activeProject && (
            <BoardView
              key={metaTick}
              project={activeProject}
              lanes={lanes}
              tasks={tasks}
              labels={labels}
              cycles={cycles}
              viewMode={viewMode}
              density={density}
              selectedTaskId={selectedTask?.id ?? null}
              onSelectTask={setSelectedTask}
              onCreateTask={async (laneId, title) => {
                await api.createTask(laneId, title, false);
                await loadProjectData(activeProject.id);
              }}
              onMoveTask={async (taskId, laneId, index) => {
                await api.moveTask(taskId, laneId, index);
                await loadProjectData(activeProject.id);
              }}
              onCreateLane={async (name) => {
                await api.createLane(activeProject.id, name, 'todo');
                await loadProjectData(activeProject.id);
              }}
              onRenameLane={async (laneId, name) => {
                await api.renameLane(laneId, name);
                await loadProjectData(activeProject.id);
              }}
              onDeleteLane={async (laneId, moveTasksTo) => {
                await api.deleteLane(laneId, moveTasksTo);
                await loadProjectData(activeProject.id);
              }}
            />
          )}

          {activeTab === 'reports' && activeProject && (
            <ReportsView project={activeProject} tasks={tasks} cycles={cycles} />
          )}

          {activeTab === 'cycles' && activeProject && (
            <CyclesView
              cycles={cycles}
              tasks={tasks}
              onCreateCycle={async (name, startDate, endDate) => {
                await api.createCycle(activeProject.id, name, startDate, endDate);
                await loadProjectData(activeProject.id);
              }}
            />
          )}

          {activeTab === 'modules' && activeProject && (
            <ModulesView
              modules={modules}
              tasks={tasks}
              onCreateModule={async (name, desc) => {
                await api.createModule(activeProject.id, name, desc);
                await loadProjectData(activeProject.id);
              }}
            />
          )}

          {activeTab === 'labels' && activeProject && (
            <LabelsView
              labels={labels}
              tasks={tasks}
              onCreateLabel={async (name, color) => {
                await api.createLabel(activeProject.id, name, color);
                await loadProjectData(activeProject.id);
              }}
            />
          )}

          {activeTab === 'archive' && activeProject && (
            <ArchiveView
              project={activeProject}
              archived={archived}
              onRestore={async (id) => {
                await api.restoreTask(id);
                await loadProjectData(activeProject.id);
              }}
            />
          )}

          {selectedTask && activeProject && (
            <TaskPanel
              project={activeProject}
              task={selectedTask}
              labels={labels}
              modules={modules}
              cycles={cycles}
              isPinned={pins.some((p) => p.item_id === selectedTask.id)}
              onTogglePin={async () => {
                const pinned = pins.some((p) => p.item_id === selectedTask.id);
                if (pinned) {
                  await api.unpinItem('task', selectedTask.id);
                } else {
                  await api.pinItem('task', selectedTask.id);
                }
                await loadProjectData(activeProject.id);
              }}
              onClose={() => setSelectedTask(null)}
              onUpdate={async (updated) => {
                await api.updateTask(updated);
                await loadProjectData(activeProject.id);
              }}
              onSetLabels={async (taskId, labelIds) => {
                await api.setTaskLabels(taskId, labelIds);
                await loadProjectData(activeProject.id);
              }}
              onArchive={async (taskId) => {
                await api.archiveTask(taskId);
                setSelectedTask(null);
                await loadProjectData(activeProject.id);
              }}
              onMetaChanged={() => setMetaTick((t) => t + 1)}
            />
          )}
        </div>
      </div>

      {newProjectOpen && (
        <div className="modal-backdrop" onClick={() => setNewProjectOpen(false)}>
          <form
            className="modal-card"
            style={{ width: 400 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newProjectName.trim()) return;
              const created = await api.createProject(newProjectName.trim());
              await loadProjects();
              setActiveProjectId(created.id);
              setActiveTab('board');
              setNewProjectOpen(false);
            }}
          >
            <div className="task-panel-header">
              <strong>New Project</strong>
              <button type="button" className="icon-btn" onClick={() => setNewProjectOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div className="task-panel-body">
              <input
                autoFocus
                className="field-input"
                placeholder="Project name..."
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-secondary" onClick={() => setNewProjectOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">Create Project</button>
              </div>
            </div>
          </form>
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        projects={projects}
        onClose={() => setPaletteOpen(false)}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setActiveTab('board');
        }}
        onSelectTask={(pid, t) => {
          setActiveProjectId(pid);
          setActiveTab('board');
          setSelectedTask(t);
        }}
      />

      <McpModal open={mcpOpen} onClose={() => setMcpOpen(false)} />

      <SettingsModal
        open={settingsOpen}
        theme={theme}
        density={density}
        autoUpdate={autoUpdate}
        updateStatus={updateStatus}
        updateProgress={updateProgress}
        updateReadyToRestart={updateReadyToRestart}
        onChangeTheme={setTheme}
        onChangeDensity={setDensity}
        onChangeAutoUpdate={(enabled) => {
          setAutoUpdate(enabled);
          localStorage.setItem('openboard.autoUpdate', String(enabled));
        }}
        onCheckForUpdates={() => handleCheckForUpdates(false)}
        onRestartNow={() => relaunch()}
        onExportAll={handleExportAll}
        onImport={handleImport}
        onClose={() => setSettingsOpen(false)}
      />

      {updateBannerOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ width: 420 }}>
            <div className="task-panel-header">
              <strong>{updateReadyToRestart ? 'Update Ready' : 'Downloading Update'}</strong>
            </div>
            <div className="task-panel-body">
              <div style={{ fontSize: 13 }}>{updateStatus}</div>
              {updateProgress !== null && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                    <span>{updateReadyToRestart ? 'Installed' : 'Progress'}</span>
                    <strong>{updateProgress}%</strong>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${updateProgress}%`, transition: 'width 0.15s ease' }}
                    />
                  </div>
                </div>
              )}
              {updateReadyToRestart && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button className="btn-primary" onClick={() => relaunch()}>
                    Restart Now
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
