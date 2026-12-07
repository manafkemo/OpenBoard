import { invoke } from '@tauri-apps/api/core';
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

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) {
    return invoke<T>(cmd, args);
  }
  throw new Error(`Tauri runtime not detected for command: ${cmd}. Run via 'npm run tauri dev' or the Windows .exe.`);
}

export const api = {
  listProjects: (includeArchived = false) =>
    call<Project[]>('list_projects', { includeArchived }),
  createProject: (name: string) =>
    call<Project>('create_project', { name }),
  createProjectFrom: (draft: NewProject) =>
    call<Project>('create_project_from', { draft }),
  suggestProjectKey: (name: string) =>
    call<string>('suggest_project_key', { name }),
  renameProject: (id: string, name: string) =>
    call<Project>('rename_project', { id, name }),
  updateProject: (project: Project) =>
    call<Project>('update_project', { project }),
  moveProject: (id: string, index: number) =>
    call<Project[]>('move_project', { id, index }),
  setProjectArchived: (id: string, archived: boolean) =>
    call<Project>('set_project_archived', { id, archived }),
  deleteProject: (id: string) =>
    call<void>('delete_project', { id }),

  listLanes: (projectId: string) =>
    call<Lane[]>('list_lanes', { projectId }),
  createLane: (projectId: string, name: string, status: TaskStatus) =>
    call<Lane>('create_lane', { projectId, name, status }),
  renameLane: (id: string, name: string) =>
    call<Lane>('rename_lane', { id, name }),
  setLaneStatus: (id: string, status: TaskStatus) =>
    call<Lane>('set_lane_status', { id, status }),
  moveLane: (id: string, index: number) =>
    call<Lane[]>('move_lane', { id, index }),
  deleteLane: (id: string, moveTasksTo: string) =>
    call<void>('delete_lane', { id, moveTasksTo }),

  listTasks: (projectId: string) =>
    call<TaskItem[]>('list_tasks', { projectId }),
  createTask: (laneId: string, title: string, atTop = false) =>
    call<TaskItem>('create_task', { laneId, title, atTop }),
  updateTask: (task: TaskItem) =>
    call<TaskItem>('update_task', { task }),
  moveTask: (id: string, laneId: string, index: number) =>
    call<TaskItem>('move_task', { id, laneId, index }),
  setTaskStatus: (id: string, status: TaskStatus) =>
    call<TaskItem>('set_task_status', { id, status }),
  deleteTask: (id: string) =>
    call<void>('delete_task', { id }),
  archiveTask: (id: string) =>
    call<TaskItem>('archive_task', { id }),
  restoreTask: (id: string) =>
    call<TaskItem>('restore_task', { id }),
  archivedTasks: (projectId: string) =>
    call<TaskItem[]>('archived_tasks', { projectId }),
  taskHistory: (taskId: string) =>
    call<TaskChange[]>('task_history', { taskId }),

  listLabels: (projectId: string) =>
    call<TaskLabel[]>('list_labels', { projectId }),
  createLabel: (projectId: string, name: string, color: string) =>
    call<TaskLabel>('create_label', { projectId, name, color }),
  updateLabel: (label: TaskLabel) =>
    call<TaskLabel>('update_label', { label }),
  deleteLabel: (id: string) =>
    call<void>('delete_label', { id }),
  setTaskLabels: (taskId: string, labelIds: string[]) =>
    call<TaskItem>('set_task_labels', { taskId, labelIds }),

  listModules: (projectId: string) =>
    call<Module[]>('list_modules', { projectId }),
  createModule: (projectId: string, name: string, description: string) =>
    call<Module>('create_module', { projectId, name, description }),
  updateModule: (module: Module) =>
    call<Module>('update_module', { module }),
  deleteModule: (id: string) =>
    call<void>('delete_module', { id }),

  listCycles: (projectId: string) =>
    call<Cycle[]>('list_cycles', { projectId }),
  createCycle: (projectId: string, name: string, startsAt: number, endsAt: number) =>
    call<Cycle>('create_cycle', { projectId, name, startsAt, endsAt }),
  deleteCycle: (id: string) =>
    call<void>('delete_cycle', { id }),
  listPins: (projectId: string) =>
    call<Pin[]>('list_pins', { projectId }),
  pinItem: (kind: PinKind, itemId: string) =>
    call<Pin>('pin_item', { kind, itemId }),
  unpinItem: (kind: PinKind, itemId: string) =>
    call<void>('unpin_item', { kind, itemId }),

  search: (query: string, limit = 30) =>
    call<SearchResults>('search', { query, limit }),
  exportAllJson: () =>
    call<string>('export_all_json'),
  exportProjectJson: (projectId: string) =>
    call<string>('export_project_json', { projectId }),
  importJson: (json: string, mode: ImportMode) =>
    call<ImportSummary>('import_json', { json, mode }),
};
