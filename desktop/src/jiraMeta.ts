export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface IssueLink {
  id: string;
  type: 'blocks' | 'blocked by' | 'relates to' | 'duplicates';
  targetKey: string;
}

export interface TaskJiraMeta {
  storyPoints: number | null;
  assignee: string;
  subtasks: Subtask[];
  comments: TaskComment[];
  links: IssueLink[];
}

const META_KEY = 'openboard.jira.meta.v1';

function loadAll(): Record<string, TaskJiraMeta> {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) return JSON.parse(raw) as Record<string, TaskJiraMeta>;
  } catch { /* ignore */ }
  return {};
}

function saveAll(all: Record<string, TaskJiraMeta>) {
  localStorage.setItem(META_KEY, JSON.stringify(all));
}

export function getTaskMeta(taskId: string): TaskJiraMeta {
  const all = loadAll();
  return (
    all[taskId] ?? {
      storyPoints: null,
      assignee: '',
      subtasks: [],
      comments: [],
      links: [],
    }
  );
}

export function saveTaskMeta(taskId: string, meta: TaskJiraMeta): void {
  const all = loadAll();
  all[taskId] = meta;
  saveAll(all);
}
