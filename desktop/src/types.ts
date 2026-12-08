export type TaskStatus = 'backlog' | 'todo' | 'doing' | 'done';
export type Priority = 'none' | 'low' | 'medium' | 'high' | 'urgent';
export type TaskKind = 'task' | 'bug' | 'feature' | 'improvement';
export type ThemeMode = 'auto' | 'light' | 'dark';
export type PinKind = 'task' | 'cycle' | 'module';
export type ImportMode = 'Merge' | 'Replace';

export interface Project {
  id: string;
  name: string;
  notes: string;
  archived: boolean;
  sort_order: number;
  created_at: number;
  key: string;
  icon: string;
  color: string;
  theme_colors: string[];
  theme_mode: ThemeMode;
  theme_intensity: number;
  theme_grain: number;
}

export interface NewProject {
  name: string;
  key: string;
  icon: string;
  color: string;
  theme_colors: string[];
  theme_mode: ThemeMode;
  theme_intensity: number;
  theme_grain: number;
}

export interface Lane {
  id: string;
  project_id: string;
  name: string;
  status: TaskStatus;
  sort_order: number;
}

export interface TaskLabel {
  id: string;
  project_id: string;
  name: string;
  color: string;
  sort_order: number;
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
  due_date: string | null;
  sort_order: number;
  created_at: number;
  completed_at: number | null;
  label_ids: string[];
  kind: TaskKind;
  cycle_id: string | null;
  module_id: string | null;
  archived_at: number | null;
}

export interface TaskChange {
  task_id: string;
  at: number;
  field: string;
  old_value: string;
  new_value: string;
}

export interface Module {
  id: string;
  project_id: string;
  name: string;
  description: string;
  sort_order: number;
}

export interface Cycle {
  id: string;
  project_id: string;
  name: string;
  start_date: string;
  end_date: string;
  sort_order: number;
}

export interface Pin {
  id: string;
  project_id: string;
  kind: PinKind;
  item_id: string;
  sort_order: number;
}

export interface SearchResults {
  projects: Project[];
  tasks: TaskItem[];
  modules: Module[];
}

export interface ImportSummary {
  projects: number;
  tasks: number;
}
