export type TaskStatus = 'Backlog' | 'Todo' | 'InProgress' | 'InReview' | 'Done' | 'Cancelled';
export type Priority = 'None' | 'Low' | 'Medium' | 'High' | 'Urgent';
export type TaskKind = 'Task' | 'Bug' | 'Feature' | 'Chore';
export type ThemeMode = 'System' | 'Light' | 'Dark';
export type PinKind = 'Task' | 'Module' | 'Label' | 'Cycle';
export type ImportMode = 'Merge' | 'Replace';

export interface Project {
  id: string;
  key: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  accent_color: string;
  surface_color: string;
  theme_mode: ThemeMode;
  sidebar_translucent: boolean;
  grain: boolean;
  archived: boolean;
  position: number;
  created_at: number;
  updated_at: number;
}

export interface NewProject {
  key: string;
  name: string;
  description: string;
  icon: string;
  color: string;
}

export interface Lane {
  id: string;
  project_id: string;
  name: string;
  status: TaskStatus;
  position: number;
  created_at: number;
}

export interface TaskLabel {
  id: string;
  project_id: string;
  name: string;
  color: string;
}

export interface TaskItem {
  id: string;
  project_id: string;
  lane_id: string;
  number: number;
  title: string;
  notes: string;
  status: TaskStatus;
  priority: Priority;
  kind: TaskKind;
  module_id: string | null;
  cycle_id: string | null;
  label_ids: string[];
  due_at: number | null;
  position: number;
  archived: boolean;
  created_at: number;
  updated_at: number;
  completed_at: number | null;
}

export interface TaskChange {
  id: string;
  task_id: string;
  field: string;
  old_value: string | null;
  new_value: string | null;
  changed_at: number;
}

export interface Module {
  id: string;
  project_id: string;
  name: string;
  description: string;
  created_at: number;
}

export interface Cycle {
  id: string;
  project_id: string;
  name: string;
  starts_at: number;
  ends_at: number;
}

export interface Pin {
  id: string;
  project_id: string;
  kind: PinKind;
  item_id: string;
  position: number;
}

export interface SearchResults {
  projects: Project[];
  tasks: TaskItem[];
  modules: Module[];
  labels: TaskLabel[];
}

export interface ImportSummary {
  projects: number;
  tasks: number;
  lanes: number;
  labels: number;
  modules: number;
}
