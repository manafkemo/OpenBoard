import React, { useCallback, useEffect, useState } from 'react';
import { Columns3, List, PanelLeft, Search, X } from 'lucide-react';
import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { relaunch } from '@tauri-apps/plugin-process';
import { check } from '@tauri-apps/plugin-updater';
import type { User } from '@supabase/supabase-js';
import { api, isTauri, setCloudWorkspace } from './api';
import { AuthWorkspaceModal } from './components/AuthWorkspaceModal';
import { BoardView } from './components/BoardView';
import { CommandPalette } from './components/CommandPalette';
import { HomeView } from './components/HomeView';
import { McpModal } from './components/McpModal';
import { ArchiveView, CyclesView, LabelsView, ModulesView, OverviewView, ReportsView } from './components/ProjectViews';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar, type NavTab } from './components/Sidebar';
import { TaskPanel } from './components/TaskPanel';
import {
  claimUserProfile,
  ensurePersonalWorkspace,
  getDisplayName,
  getUserProfile,
  joinWorkspaceByCode,
  listPendingInvites,
  listWorkspaceMembers,
  normalizeUsername,
  subscribeToWorkspace,
  supabase,
  type Workspace,
  type WorkspaceInvite,
  type WorkspaceMember,
} from './supabaseClient';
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

const COLOR_MAP: Record<string, string> = {
  indigo: '#6366F1',
  blue: '#3B82F6',
  sky: '#0EA5E9',
  teal: '#14B8A6',
  emerald: '#10B981',
  green: '#22C55E',
  amber: '#F59E0B',
  orange: '#F97316',
  rose: '#F43F5E',
  red: '#EF4444',
  purple: '#A855F7',
  violet: '#8B5CF6',
  pink: '#EC4899',
  slate: '#64748B',
};

function resolveProjectColor(p: Project | null): string | undefined {
  if (!p) return undefined;
  const raw = p.theme_colors?.[0] || p.color || '';
  if (raw.startsWith('#')) return raw;
  return COLOR_MAP[raw.toLowerCase()] ?? undefined;
}

export const App: React.FC<{ bypassAuthGate?: boolean }> = ({ bypassAuthGate = false }) => {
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
  const [accountOpen, setAccountOpen] = useState(false);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(
    () => localStorage.getItem('openboard.workspaceId')
  );
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [pendingInvites, setPendingInvites] = useState<WorkspaceInvite[]>([]);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectColor, setNewProjectColor] = useState('#6366F1');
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

  const refreshWorkspaces = useCallback(async (currentUser: User) => {
    try {
      const existingName = await getUserProfile(currentUser.id);
      if (!existingName) {
        const base = normalizeUsername(getDisplayName(currentUser)) || `user_${currentUser.id.slice(0, 6)}`;
        await claimUserProfile(currentUser, base).catch(() => {});
      }
      const wsList = await ensurePersonalWorkspace(currentUser);
      setWorkspaces(wsList);

      // Auto-join if user arrived via ?invite=OB-... link
      const params = new URLSearchParams(window.location.search);
      const urlInvite = params.get('invite');
      let joinedWsId: string | null = null;
      if (urlInvite) {
        joinedWsId = await joinWorkspaceByCode(urlInvite, currentUser).catch(() => null);
        window.history.replaceState({}, '', window.location.pathname);
      }

      const refreshedWs = joinedWsId ? await ensurePersonalWorkspace(currentUser) : wsList;
      setWorkspaces(refreshedWs);
      const saved = localStorage.getItem('openboard.workspaceId');
      const nextId =
        joinedWsId ??
        (saved && refreshedWs.some((w) => w.id === saved) ? saved : refreshedWs[0]?.id ?? null);
      setActiveWorkspaceId(nextId);
      setCloudWorkspace(nextId);
      if (nextId) {
        localStorage.setItem('openboard.workspaceId', nextId);
        listWorkspaceMembers(nextId).then(setMembers).catch(() => setMembers([]));
      }
      listPendingInvites(currentUser.id).then(setPendingInvites).catch(() => setPendingInvites([]));
      await loadProjects();
    } catch (e) {
      setErrorMsg(String(e));
    }
  }, [loadProjects]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      if (u) void refreshWorkspaces(u);
    }).catch(() => {});
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        void refreshWorkspaces(u);
      } else {
        setWorkspaces([]);
        setMembers([]);
        setActiveWorkspaceId(null);
        setCloudWorkspace(null);
        void loadProjects();
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [refreshWorkspaces, loadProjects]);

  useEffect(() => {
    if (!activeWorkspaceId || !user) return;
    const channel = subscribeToWorkspace(activeWorkspaceId, () => {
      void loadProjects();
      if (activeProjectId) void loadProjectData(activeProjectId);
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeWorkspaceId, user, activeProjectId, loadProjects, loadProjectData]);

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

  const accentHex = resolveProjectColor(activeProject);
  const authRequired = !bypassAuthGate && !user;

  return (
    <div
      className={`app-shell ${(activeProject?.theme_grain ?? 0) > 0 ? 'has-grain' : ''}`}
      style={
        accentHex
          ? ({
              '--accent': accentHex,
              '--accent-soft': `${accentHex}1F`,
            } as React.CSSProperties)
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
        syncLabel={
          user
            ? `Sync: ${workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? getDisplayName(user)}${pendingInvites.length ? ` (${pendingInvites.length} invite)` : ''}`
            : 'Sign in to Sync'
        }
        onSelectPinnedTask={(t) => {
          setActiveTab('board');
          setSelectedTask(t);
        }}
        onOpenAccount={() => setAccountOpen(true)}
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
            {activeProject && activeTab !== 'home' && (
              <input
                type="color"
                aria-label="Project color"
                title="Change project & card color"
                value={accentHex ?? '#6366F1'}
                onChange={async (e) => {
                  const hex = e.target.value.toUpperCase();
                  await api.updateProject({
                    ...activeProject,
                    color: hex,
                    theme_colors: [hex],
                  });
                  await loadProjects();
                }}
                style={{ width: 24, height: 24, border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
              />
            )}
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
              currentUserName={user ? getDisplayName(user) : undefined}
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
              const created = await api.createProjectFrom({
                name: newProjectName.trim(),
                key: '',
                icon: '📋',
                color: newProjectColor.toUpperCase(),
                theme_colors: [newProjectColor.toUpperCase()],
                theme_mode: 'auto',
                theme_intensity: 50,
                theme_grain: 0,
              });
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
              <div className="field-row">
                <span className="field-label">Card color</span>
                <input
                  type="color"
                  value={newProjectColor}
                  onChange={(e) => setNewProjectColor(e.target.value)}
                  style={{ width: 42, height: 28, padding: 2 }}
                />
              </div>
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

      <AuthWorkspaceModal
        open={accountOpen || authRequired}
        required={authRequired}
        user={user}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        members={members}
        pendingInvites={pendingInvites}
        onSelectWorkspace={async (wsId) => {
          setActiveWorkspaceId(wsId);
          setCloudWorkspace(wsId);
          if (wsId) {
            localStorage.setItem('openboard.workspaceId', wsId);
            listWorkspaceMembers(wsId).then(setMembers).catch(() => setMembers([]));
          } else {
            localStorage.removeItem('openboard.workspaceId');
            setMembers([]);
          }
          await loadProjects();
        }}
        onRefreshWorkspaces={refreshWorkspaces}
        onClose={() => setAccountOpen(false)}
      />

      <McpModal
        open={mcpOpen}
        username={user ? getDisplayName(user) : 'local'}
        workspaceId={activeWorkspaceId}
        onClose={() => setMcpOpen(false)}
      />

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
