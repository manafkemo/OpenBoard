import { invoke } from '@tauri-apps/api/core';
import { createCloudApi } from './supabaseClient';
import type {
  Cycle,
  ImportMode,
  ImportSummary,
  Lane,
  Module,
  NewProject,
  Pin,
  PinKind,
  Project,
  SearchResults,
  TaskChange,
  TaskItem,
  TaskLabel,
  TaskStatus,
} from './types';

export const isTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

let activeWorkspaceId: string | null = null;
export function setCloudWorkspace(workspaceId: string | null) {
  activeWorkspaceId = workspaceId;
}
export function getCloudWorkspace(): string | null {
  return activeWorkspaceId;
}

// --- Web / Browser localStorage fallback store ---
interface WebDb {
  projects: Project[];
  lanes: Lane[];
  tasks: TaskItem[];
  labels: TaskLabel[];
  modules: Module[];
  cycles: Cycle[];
  pins: Pin[];
  history: TaskChange[];
}

const STORAGE_KEY = 'openboard.web.db.v1';
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now();
const nowSec = () => Math.floor(Date.now() / 1000);

function loadDb(): WebDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as WebDb;
  } catch { /* ignore */ }
  return { projects: [], lanes: [], tasks: [], labels: [], modules: [], cycles: [], pins: [], history: [] };
}

function saveDb(db: WebDb) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function makeKey(name: string, existing: Project[]): string {
  const base = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'PRJ';
  let candidate = base;
  let i = 2;
  while (existing.some((p) => p.key === candidate)) {
    candidate = `${base}${i++}`;
  }
  return candidate;
}

const webApi = {
  listProjects: async (includeArchived = false): Promise<Project[]> => {
    const db = loadDb();
    return db.projects
      .filter((p) => includeArchived || !p.archived)
      .sort((a, b) => a.sort_order - b.sort_order);
  },
  createProject: async (name: string): Promise<Project> => {
    const db = loadDb();
    const project: Project = {
      id: uid(),
      name: name.trim() || 'Untitled',
      notes: '',
      archived: false,
      sort_order: db.projects.length,
      created_at: nowSec(),
      key: makeKey(name, db.projects),
      icon: '📋',
      color: '#6366F1',
      theme_colors: ['#6366F1'],
      theme_mode: 'auto',
      theme_intensity: 50,
      theme_grain: 0,
    };
    db.projects.push(project);
    const defaults: Array<[string, TaskStatus]> = [
      ['Backlog', 'backlog'],
      ['Todo', 'todo'],
      ['In Progress', 'doing'],
      ['Done', 'done'],
    ];
    defaults.forEach(([lname, status], idx) => {
      db.lanes.push({ id: uid(), project_id: project.id, name: lname, status, sort_order: idx });
    });
    saveDb(db);
    return project;
  },
  createProjectFrom: async (draft: NewProject): Promise<Project> => {
    const db = loadDb();
    const project: Project = {
      id: uid(),
      name: draft.name,
      notes: '',
      archived: false,
      sort_order: db.projects.length,
      created_at: nowSec(),
      key: draft.key || makeKey(draft.name, db.projects),
      icon: draft.icon || '📋',
      color: draft.color || '#6366F1',
      theme_colors: draft.theme_colors.length ? draft.theme_colors : ['#6366F1'],
      theme_mode: draft.theme_mode,
      theme_intensity: draft.theme_intensity,
      theme_grain: draft.theme_grain,
    };
    db.projects.push(project);
    [['Backlog', 'backlog'], ['Todo', 'todo'], ['In Progress', 'doing'], ['Done', 'done']].forEach(
      ([lname, status], idx) => {
        db.lanes.push({ id: uid(), project_id: project.id, name: lname, status: status as TaskStatus, sort_order: idx });
      }
    );
    saveDb(db);
    return project;
  },
  suggestProjectKey: async (name: string) => makeKey(name, loadDb().projects),
  renameProject: async (id: string, name: string): Promise<Project> => {
    const db = loadDb();
    const p = db.projects.find((x) => x.id === id);
    if (!p) throw new Error('Project not found');
    p.name = name;
    saveDb(db);
    return p;
  },
  updateProject: async (project: Project): Promise<Project> => {
    const db = loadDb();
    const idx = db.projects.findIndex((x) => x.id === project.id);
    if (idx < 0) throw new Error('Project not found');
    db.projects[idx] = project;
    saveDb(db);
    return project;
  },
  moveProject: async (id: string, index: number): Promise<Project[]> => {
    const db = loadDb();
    const sorted = [...db.projects].sort((a, b) => a.sort_order - b.sort_order);
    const cur = sorted.findIndex((p) => p.id === id);
    if (cur >= 0) {
      const [item] = sorted.splice(cur, 1);
      sorted.splice(index, 0, item);
      sorted.forEach((p, i) => (p.sort_order = i));
      db.projects = sorted;
      saveDb(db);
    }
    return db.projects;
  },
  setProjectArchived: async (id: string, archived: boolean): Promise<Project> => {
    const db = loadDb();
    const p = db.projects.find((x) => x.id === id);
    if (!p) throw new Error('Project not found');
    p.archived = archived;
    saveDb(db);
    return p;
  },
  deleteProject: async (id: string) => {
    const db = loadDb();
    db.projects = db.projects.filter((p) => p.id !== id);
    db.lanes = db.lanes.filter((l) => l.project_id !== id);
    db.tasks = db.tasks.filter((t) => t.project_id !== id);
    saveDb(db);
  },
  listLanes: async (projectId: string) =>
    loadDb().lanes.filter((l) => l.project_id === projectId).sort((a, b) => a.sort_order - b.sort_order),
  createLane: async (projectId: string, name: string, status: TaskStatus): Promise<Lane> => {
    const db = loadDb();
    const lane: Lane = {
      id: uid(),
      project_id: projectId,
      name,
      status,
      sort_order: db.lanes.filter((l) => l.project_id === projectId).length,
    };
    db.lanes.push(lane);
    saveDb(db);
    return lane;
  },
  renameLane: async (id: string, name: string): Promise<Lane> => {
    const db = loadDb();
    const l = db.lanes.find((x) => x.id === id);
    if (!l) throw new Error('Lane not found');
    l.name = name;
    saveDb(db);
    return l;
  },
  setLaneStatus: async (id: string, status: TaskStatus): Promise<Lane> => {
    const db = loadDb();
    const l = db.lanes.find((x) => x.id === id);
    if (!l) throw new Error('Lane not found');
    l.status = status;
    db.tasks.filter((t) => t.lane_id === id).forEach((t) => (t.status = status));
    saveDb(db);
    return l;
  },
  moveLane: async (id: string, index: number): Promise<Lane[]> => {
    const db = loadDb();
    const lane = db.lanes.find((l) => l.id === id);
    if (!lane) return [];
    const list = db.lanes.filter((l) => l.project_id === lane.project_id).sort((a, b) => a.sort_order - b.sort_order);
    const cur = list.findIndex((l) => l.id === id);
    if (cur >= 0) {
      const [item] = list.splice(cur, 1);
      list.splice(index, 0, item);
      list.forEach((l, i) => (l.sort_order = i));
      saveDb(db);
    }
    return list;
  },
  deleteLane: async (id: string, moveTasksTo: string) => {
    const db = loadDb();
    const target = db.lanes.find((l) => l.id === moveTasksTo);
    db.tasks.filter((t) => t.lane_id === id).forEach((t) => {
      t.lane_id = moveTasksTo;
      if (target) t.status = target.status;
    });
    db.lanes = db.lanes.filter((l) => l.id !== id);
    saveDb(db);
  },
  listTasks: async (projectId: string) =>
    loadDb().tasks.filter((t) => t.project_id === projectId && t.archived_at === null).sort((a, b) => a.sort_order - b.sort_order),
  createTask: async (laneId: string, title: string, atTop = false): Promise<TaskItem> => {
    const db = loadDb();
    const lane = db.lanes.find((l) => l.id === laneId);
    if (!lane) throw new Error('Lane not found');
    const projTasks = db.tasks.filter((t) => t.project_id === lane.project_id);
    const maxNum = projTasks.reduce((m, t) => Math.max(m, t.number), 0);
    const laneTasks = projTasks.filter((t) => t.lane_id === laneId);
    const task: TaskItem = {
      id: uid(),
      project_id: lane.project_id,
      lane_id: laneId,
      number: maxNum + 1,
      title,
      notes: '',
      status: lane.status,
      priority: 'none',
      due_date: null,
      sort_order: atTop ? -1 : laneTasks.length,
      created_at: nowSec(),
      completed_at: lane.status === 'done' ? nowSec() : null,
      label_ids: [],
      kind: 'task',
      cycle_id: null,
      module_id: null,
      archived_at: null,
    };
    db.tasks.push(task);
    db.history.push({ task_id: task.id, at: nowSec(), field: 'created', old_value: '', new_value: lane.name });
    saveDb(db);
    return task;
  },
  updateTask: async (task: TaskItem): Promise<TaskItem> => {
    const db = loadDb();
    const idx = db.tasks.findIndex((t) => t.id === task.id);
    if (idx < 0) throw new Error('Task not found');
    const prev = db.tasks[idx];
    const at = nowSec();
    const record = (field: string, o: string, n: string) => {
      if (o !== n) db.history.push({ task_id: task.id, at, field, old_value: o, new_value: n });
    };
    record('title', prev.title, task.title);
    record('notes', prev.notes, task.notes);
    record('status', prev.status, task.status);
    record('priority', prev.priority, task.priority);
    record('type', prev.kind, task.kind);
    record('due date', prev.due_date ?? '', task.due_date ?? '');
    if (prev.status !== task.status) {
      const targetLane = db.lanes.find((l) => l.project_id === task.project_id && l.status === task.status);
      if (targetLane) task.lane_id = targetLane.id;
      task.completed_at = task.status === 'done' ? at : null;
    }
    db.tasks[idx] = task;
    saveDb(db);
    return task;
  },
  moveTask: async (id: string, laneId: string, index: number): Promise<TaskItem> => {
    const db = loadDb();
    const task = db.tasks.find((t) => t.id === id);
    const lane = db.lanes.find((l) => l.id === laneId);
    if (!task || !lane) throw new Error('Task or lane not found');
    const oldLane = db.lanes.find((l) => l.id === task.lane_id);
    if (task.lane_id !== laneId) {
      db.history.push({ task_id: task.id, at: nowSec(), field: 'status', old_value: oldLane?.name ?? task.status, new_value: lane.name });
    }
    task.lane_id = laneId;
    task.status = lane.status;
    task.sort_order = index;
    task.completed_at = lane.status === 'done' ? nowSec() : null;
    saveDb(db);
    return task;
  },
  setTaskStatus: async (id: string, status: TaskStatus): Promise<TaskItem> => {
    const db = loadDb();
    const task = db.tasks.find((t) => t.id === id);
    if (!task) throw new Error('Task not found');
    const targetLane = db.lanes.find((l) => l.project_id === task.project_id && l.status === status);
    if (targetLane) task.lane_id = targetLane.id;
    db.history.push({ task_id: task.id, at: nowSec(), field: 'status', old_value: task.status, new_value: status });
    task.status = status;
    task.completed_at = status === 'done' ? nowSec() : null;
    saveDb(db);
    return task;
  },
  deleteTask: async (id: string) => {
    const db = loadDb();
    db.tasks = db.tasks.filter((t) => t.id !== id);
    saveDb(db);
  },
  archiveTask: async (id: string): Promise<TaskItem> => {
    const db = loadDb();
    const task = db.tasks.find((t) => t.id === id);
    if (!task) throw new Error('Task not found');
    task.archived_at = nowSec();
    saveDb(db);
    return task;
  },
  restoreTask: async (id: string): Promise<TaskItem> => {
    const db = loadDb();
    const task = db.tasks.find((t) => t.id === id);
    if (!task) throw new Error('Task not found');
    task.archived_at = null;
    saveDb(db);
    return task;
  },
  archivedTasks: async (projectId: string) =>
    loadDb().tasks.filter((t) => t.project_id === projectId && t.archived_at !== null),
  taskHistory: async (taskId: string) =>
    loadDb().history.filter((h) => h.task_id === taskId).sort((a, b) => b.at - a.at),
  listLabels: async (projectId: string) =>
    loadDb().labels.filter((l) => l.project_id === projectId).sort((a, b) => a.sort_order - b.sort_order),
  createLabel: async (projectId: string, name: string, color: string): Promise<TaskLabel> => {
    const db = loadDb();
    const label: TaskLabel = {
      id: uid(),
      project_id: projectId,
      name,
      color,
      sort_order: db.labels.filter((l) => l.project_id === projectId).length,
    };
    db.labels.push(label);
    saveDb(db);
    return label;
  },
  updateLabel: async (label: TaskLabel): Promise<TaskLabel> => {
    const db = loadDb();
    const idx = db.labels.findIndex((l) => l.id === label.id);
    if (idx >= 0) db.labels[idx] = label;
    saveDb(db);
    return label;
  },
  deleteLabel: async (id: string) => {
    const db = loadDb();
    db.labels = db.labels.filter((l) => l.id !== id);
    db.tasks.forEach((t) => (t.label_ids = t.label_ids.filter((lid) => lid !== id)));
    saveDb(db);
  },
  setTaskLabels: async (taskId: string, labelIds: string[]): Promise<TaskItem> => {
    const db = loadDb();
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    task.label_ids = labelIds;
    db.history.push({ task_id: task.id, at: nowSec(), field: 'labels', old_value: '', new_value: `${labelIds.length} label(s)` });
    saveDb(db);
    return task;
  },
  listModules: async (projectId: string) =>
    loadDb().modules.filter((m) => m.project_id === projectId).sort((a, b) => a.sort_order - b.sort_order),
  createModule: async (projectId: string, name: string, description: string): Promise<Module> => {
    const db = loadDb();
    const mod: Module = {
      id: uid(),
      project_id: projectId,
      name,
      description,
      sort_order: db.modules.filter((m) => m.project_id === projectId).length,
    };
    db.modules.push(mod);
    saveDb(db);
    return mod;
  },
  updateModule: async (module: Module): Promise<Module> => {
    const db = loadDb();
    const idx = db.modules.findIndex((m) => m.id === module.id);
    if (idx >= 0) db.modules[idx] = module;
    saveDb(db);
    return module;
  },
  deleteModule: async (id: string) => {
    const db = loadDb();
    db.modules = db.modules.filter((m) => m.id !== id);
    saveDb(db);
  },
  listCycles: async (projectId: string) =>
    loadDb().cycles.filter((c) => c.project_id === projectId).sort((a, b) => a.sort_order - b.sort_order),
  createCycle: async (projectId: string, name: string, startDate: string, endDate: string): Promise<Cycle> => {
    const db = loadDb();
    const cycle: Cycle = {
      id: uid(),
      project_id: projectId,
      name,
      start_date: startDate,
      end_date: endDate,
      sort_order: db.cycles.filter((c) => c.project_id === projectId).length,
    };
    db.cycles.push(cycle);
    saveDb(db);
    return cycle;
  },
  deleteCycle: async (id: string) => {
    const db = loadDb();
    db.cycles = db.cycles.filter((c) => c.id !== id);
    saveDb(db);
  },
  listPins: async (projectId: string) =>
    loadDb().pins.filter((p) => p.project_id === projectId).sort((a, b) => a.sort_order - b.sort_order),
  pinItem: async (kind: PinKind, itemId: string): Promise<Pin> => {
    const db = loadDb();
    const task = db.tasks.find((t) => t.id === itemId);
    const pin: Pin = { id: uid(), project_id: task?.project_id ?? '', kind, item_id: itemId, sort_order: db.pins.length };
    db.pins.push(pin);
    saveDb(db);
    return pin;
  },
  unpinItem: async (kind: PinKind, itemId: string) => {
    const db = loadDb();
    db.pins = db.pins.filter((p) => !(p.kind === kind && p.item_id === itemId));
    saveDb(db);
  },
  search: async (query: string, limit = 30): Promise<SearchResults> => {
    const db = loadDb();
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const match = (text: string) => words.every((w) => text.toLowerCase().includes(w));
    return {
      projects: db.projects.filter((p) => !p.archived && match(`${p.name} ${p.key}`)).slice(0, limit),
      tasks: db.tasks.filter((t) => t.archived_at === null && match(`${t.title} ${t.notes} ${t.number}`)).slice(0, limit),
      modules: db.modules.filter((m) => match(`${m.name} ${m.description}`)).slice(0, limit),
    };
  },
  exportAllJson: async () => JSON.stringify(loadDb(), null, 2),
  exportProjectJson: async (projectId: string) => {
    const db = loadDb();
    return JSON.stringify({
      projects: db.projects.filter((p) => p.id === projectId),
      lanes: db.lanes.filter((l) => l.project_id === projectId),
      tasks: db.tasks.filter((t) => t.project_id === projectId),
    }, null, 2);
  },
  importJson: async (json: string, mode: ImportMode): Promise<ImportSummary> => {
    const parsed = JSON.parse(json) as Partial<WebDb>;
    const db = mode === 'Replace'
      ? { projects: [], lanes: [], tasks: [], labels: [], modules: [], cycles: [], pins: [], history: [] }
      : loadDb();
    const projects = parsed.projects ?? [];
    const tasks = parsed.tasks ?? [];
    projects.forEach((p) => { if (!db.projects.some((x) => x.id === p.id)) db.projects.push(p); });
    (parsed.lanes ?? []).forEach((l) => { if (!db.lanes.some((x) => x.id === l.id)) db.lanes.push(l); });
    tasks.forEach((t) => { if (!db.tasks.some((x) => x.id === t.id)) db.tasks.push(t); });
    saveDb(db);
    return { projects: projects.length, tasks: tasks.length };
  },
};

const localApi = {
  listProjects: (includeArchived = false) =>
    isTauri() ? invoke<Project[]>('list_projects', { includeArchived }) : webApi.listProjects(includeArchived),
  createProject: (name: string) =>
    isTauri() ? invoke<Project>('create_project', { name }) : webApi.createProject(name),
  createProjectFrom: (draft: NewProject) =>
    isTauri() ? invoke<Project>('create_project_from', { draft }) : webApi.createProjectFrom(draft),
  suggestProjectKey: (name: string) =>
    isTauri() ? invoke<string>('suggest_project_key', { name }) : webApi.suggestProjectKey(name),
  renameProject: (id: string, name: string) =>
    isTauri() ? invoke<Project>('rename_project', { id, name }) : webApi.renameProject(id, name),
  updateProject: (project: Project) =>
    isTauri() ? invoke<Project>('update_project', { project }) : webApi.updateProject(project),
  moveProject: (id: string, index: number) =>
    isTauri() ? invoke<Project[]>('move_project', { id, index }) : webApi.moveProject(id, index),
  setProjectArchived: (id: string, archived: boolean) =>
    isTauri() ? invoke<Project>('set_project_archived', { id, archived }) : webApi.setProjectArchived(id, archived),
  deleteProject: (id: string) =>
    isTauri() ? invoke<void>('delete_project', { id }) : webApi.deleteProject(id),

  listLanes: (projectId: string) =>
    isTauri() ? invoke<Lane[]>('list_lanes', { projectId }) : webApi.listLanes(projectId),
  createLane: (projectId: string, name: string, status: TaskStatus) =>
    isTauri() ? invoke<Lane>('create_lane', { projectId, name, status }) : webApi.createLane(projectId, name, status),
  renameLane: (id: string, name: string) =>
    isTauri() ? invoke<Lane>('rename_lane', { id, name }) : webApi.renameLane(id, name),
  setLaneStatus: (id: string, status: TaskStatus) =>
    isTauri() ? invoke<Lane>('set_lane_status', { id, status }) : webApi.setLaneStatus(id, status),
  moveLane: (id: string, index: number) =>
    isTauri() ? invoke<Lane[]>('move_lane', { id, index }) : webApi.moveLane(id, index),
  deleteLane: (id: string, moveTasksTo: string) =>
    isTauri() ? invoke<void>('delete_lane', { id, moveTasksTo }) : webApi.deleteLane(id, moveTasksTo),

  listTasks: (projectId: string) =>
    isTauri() ? invoke<TaskItem[]>('list_tasks', { projectId }) : webApi.listTasks(projectId),
  createTask: (laneId: string, title: string, atTop = false) =>
    isTauri() ? invoke<TaskItem>('create_task', { laneId, title, atTop }) : webApi.createTask(laneId, title, atTop),
  updateTask: (task: TaskItem) =>
    isTauri() ? invoke<TaskItem>('update_task', { task }) : webApi.updateTask(task),
  moveTask: (id: string, laneId: string, index: number) =>
    isTauri() ? invoke<TaskItem>('move_task', { id, laneId, index }) : webApi.moveTask(id, laneId, index),
  setTaskStatus: (id: string, status: TaskStatus) =>
    isTauri() ? invoke<TaskItem>('set_task_status', { id, status }) : webApi.setTaskStatus(id, status),
  deleteTask: (id: string) =>
    isTauri() ? invoke<void>('delete_task', { id }) : webApi.deleteTask(id),
  archiveTask: (id: string) =>
    isTauri() ? invoke<TaskItem>('archive_task', { id }) : webApi.archiveTask(id),
  restoreTask: (id: string) =>
    isTauri() ? invoke<TaskItem>('restore_task', { id }) : webApi.restoreTask(id),
  archivedTasks: (projectId: string) =>
    isTauri() ? invoke<TaskItem[]>('archived_tasks', { projectId }) : webApi.archivedTasks(projectId),
  taskHistory: (taskId: string) =>
    isTauri() ? invoke<TaskChange[]>('task_history', { taskId }) : webApi.taskHistory(taskId),

  listLabels: (projectId: string) =>
    isTauri() ? invoke<TaskLabel[]>('list_labels', { projectId }) : webApi.listLabels(projectId),
  createLabel: (projectId: string, name: string, color: string) =>
    isTauri() ? invoke<TaskLabel>('create_label', { projectId, name, color }) : webApi.createLabel(projectId, name, color),
  updateLabel: (label: TaskLabel) =>
    isTauri() ? invoke<TaskLabel>('update_label', { label }) : webApi.updateLabel(label),
  deleteLabel: (id: string) =>
    isTauri() ? invoke<void>('delete_label', { id }) : webApi.deleteLabel(id),
  setTaskLabels: (taskId: string, labelIds: string[]) =>
    isTauri() ? invoke<TaskItem>('set_task_labels', { taskId, labelIds }) : webApi.setTaskLabels(taskId, labelIds),

  listModules: (projectId: string) =>
    isTauri() ? invoke<Module[]>('list_modules', { projectId }) : webApi.listModules(projectId),
  createModule: (projectId: string, name: string, description: string) =>
    isTauri() ? invoke<Module>('create_module', { projectId, name, description }) : webApi.createModule(projectId, name, description),
  updateModule: (module: Module) =>
    isTauri() ? invoke<Module>('update_module', { module }) : webApi.updateModule(module),
  deleteModule: (id: string) =>
    isTauri() ? invoke<void>('delete_module', { id }) : webApi.deleteModule(id),

  listCycles: (projectId: string) =>
    isTauri() ? invoke<Cycle[]>('list_cycles', { projectId }) : webApi.listCycles(projectId),
  createCycle: (projectId: string, name: string, startDate: string, endDate: string) =>
    isTauri() ? invoke<Cycle>('create_cycle', { projectId, name, startDate, endDate }) : webApi.createCycle(projectId, name, startDate, endDate),
  deleteCycle: (id: string) =>
    isTauri() ? invoke<void>('delete_cycle', { id }) : webApi.deleteCycle(id),

  listPins: (projectId: string) =>
    isTauri() ? invoke<Pin[]>('list_pins', { projectId }) : webApi.listPins(projectId),
  pinItem: (kind: PinKind, itemId: string) =>
    isTauri() ? invoke<Pin>('pin_item', { kind, itemId }) : webApi.pinItem(kind, itemId),
  unpinItem: (kind: PinKind, itemId: string) =>
    isTauri() ? invoke<void>('unpin_item', { kind, itemId }) : webApi.unpinItem(kind, itemId),

  search: (query: string, limit = 30) =>
    isTauri() ? invoke<SearchResults>('search', { query, limit }) : webApi.search(query, limit),
  exportAllJson: () =>
    isTauri() ? invoke<string>('export_all_json') : webApi.exportAllJson(),
  exportProjectJson: (projectId: string) =>
    isTauri() ? invoke<string>('export_project_json', { projectId }) : webApi.exportProjectJson(projectId),
  importJson: (json: string, mode: ImportMode) =>
    isTauri() ? invoke<ImportSummary>('import_json', { json, mode }) : webApi.importJson(json, mode),
  getTaskMeta: async (taskId: string) =>
    isTauri() ? invoke<string>('get_task_meta', { taskId }) : (localStorage.getItem(`openboard.meta.${taskId}`) ?? '{}'),
  setTaskMeta: async (taskId: string, json: string) => {
    localStorage.setItem(`openboard.meta.${taskId}`, json);
    if (isTauri()) await invoke<void>('set_task_meta', { taskId, json });
  },
};

function target() {
  return activeWorkspaceId ? createCloudApi(activeWorkspaceId) : localApi;
}

export const api: typeof localApi = new Proxy(localApi, {
  get(_t, prop: keyof typeof localApi) {
    return (...args: unknown[]) => {
      const impl = target()[prop] as (...a: unknown[]) => unknown;
      return impl(...args);
    };
  },
});
