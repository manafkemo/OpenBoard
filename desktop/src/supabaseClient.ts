import { createClient, type RealtimeChannel, type User } from '@supabase/supabase-js';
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
import { getTaskMeta, saveTaskMeta } from './jiraMeta';

const SUPABASE_URL = 'https://kvyyhypcsqtatyowzrnl.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_YFuzB0EN9vWk1IUOVaD8Aw_tewMSGMy';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export interface Workspace {
  id: string;
  name: string;
  invite_code: string;
  owner_id: string;
}

export interface WorkspaceMember {
  workspace_id: string;
  user_id: string;
  email: string;
  display_name: string;
  role: string;
}

export interface WorkspaceInvite {
  id: string;
  workspace_id: string;
  workspace_name: string;
  invited_by_username: string;
  invited_user_id: string;
  invited_username: string;
  status: 'pending' | 'accepted' | 'declined';
}

const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Math.random().toString(36).slice(2)}-${Date.now()}`;
const nowSec = () => Math.floor(Date.now() / 1000);

function makeInviteCode(): string {
  return `OB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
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

export function getDisplayName(user: User | null): string {
  if (!user) return '';
  const meta = user.user_metadata as Record<string, string> | undefined;
  return meta?.username || meta?.display_name || user.email?.split('@')[0] || user.id.slice(0, 8);
}

export function normalizeUsername(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_]/g, '');
}

export function validateUsername(username: string): string | null {
  if (/[A-Z]/.test(username)) return 'Username must be lowercase letters only (no capitals).';
  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    return 'Username must be 3–24 characters using only lowercase letters (a-z), numbers (0-9), or _.';
  }
  return null;
}

export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_username_available', { uname: username });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function claimUserProfile(user: User, username: string): Promise<void> {
  const clean = normalizeUsername(username);
  const { error } = await supabase.from('profiles').upsert(
    { user_id: user.id, username: clean, email: user.email ?? '' },
    { onConflict: 'user_id' }
  );
  if (error) {
    if (error.code === '23505') throw new Error(`Username "${clean}" is already taken.`);
    throw new Error(error.message);
  }
}

export async function getUserProfile(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from('profiles')
    .select('username')
    .eq('user_id', userId)
    .maybeSingle();
  return data?.username ?? null;
}

export async function listWorkspaces(): Promise<Workspace[]> {
  const { data, error } = await supabase
    .from('workspaces')
    .select('id, name, invite_code, owner_id')
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Workspace[];
}

export async function createWorkspace(name: string, user: User): Promise<Workspace> {
  const invite_code = makeInviteCode();
  const { data: ws, error } = await supabase
    .from('workspaces')
    .insert({ name: name.trim() || 'My Workspace', invite_code, owner_id: user.id })
    .select('id, name, invite_code, owner_id')
    .single();
  if (error) throw new Error(error.message);

  const { error: memErr } = await supabase.from('workspace_members').insert({
    workspace_id: ws.id,
    user_id: user.id,
    email: user.email ?? '',
    display_name: getDisplayName(user),
    role: 'owner',
  });
  if (memErr) throw new Error(memErr.message);
  return ws as Workspace;
}

export async function ensurePersonalWorkspace(user: User): Promise<Workspace[]> {
  const existing = await listWorkspaces();
  if (existing.length > 0) return existing;
  const created = await createWorkspace(`${getDisplayName(user)}'s Workspace`, user);
  return [created];
}

export async function joinWorkspaceByCode(code: string, user: User): Promise<string> {
  const { data, error } = await supabase.rpc('join_workspace_by_code', {
    code: code.trim(),
    member_email: user.email ?? '',
    member_name: getDisplayName(user),
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('workspace_id, user_id, email, display_name, role')
    .eq('workspace_id', workspaceId);
  if (error) throw new Error(error.message);
  return (data ?? []) as WorkspaceMember[];
}

export async function inviteUserByUsername(workspaceId: string, username: string): Promise<string> {
  const { data, error } = await supabase.rpc('invite_user_by_username', {
    ws_id: workspaceId,
    target_username: username,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function listPendingInvites(userId: string): Promise<WorkspaceInvite[]> {
  const { data, error } = await supabase
    .from('workspace_invites')
    .select('*')
    .eq('invited_user_id', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as WorkspaceInvite[];
}

export async function respondToInvite(inviteId: string, accept: boolean): Promise<string | null> {
  const { data, error } = await supabase.rpc('respond_to_invite', {
    invite_id: inviteId,
    accept,
  });
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
}

export function subscribeToWorkspace(workspaceId: string, onChange: () => void): RealtimeChannel {
  const channel = supabase
    .channel(`ws-${workspaceId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', filter: `workspace_id=eq.${workspaceId}` },
      () => onChange()
    )
    .subscribe();
  return channel;
}

function mapTaskRow(row: Record<string, unknown>): TaskItem {
  const task: TaskItem = {
    id: String(row.id),
    project_id: String(row.project_id),
    lane_id: String(row.lane_id),
    number: Number(row.number ?? 1),
    title: String(row.title ?? ''),
    notes: String(row.notes ?? ''),
    status: (row.status as TaskStatus) ?? 'todo',
    priority: (row.priority as TaskItem['priority']) ?? 'none',
    due_date: (row.due_date as string | null) ?? null,
    sort_order: Number(row.sort_order ?? 0),
    created_at: Number(row.created_at ?? 0),
    completed_at: (row.completed_at as number | null) ?? null,
    label_ids: Array.isArray(row.label_ids) ? (row.label_ids as string[]) : [],
    kind: (row.kind as TaskItem['kind']) ?? 'task',
    cycle_id: (row.cycle_id as string | null) ?? null,
    module_id: (row.module_id as string | null) ?? null,
    archived_at: (row.archived_at as number | null) ?? null,
  };
  const jm = row.jira_meta as Record<string, unknown> | undefined;
  if (jm && typeof jm === 'object') {
    saveTaskMeta(task.id, {
      storyPoints: typeof jm.storyPoints === 'number' ? jm.storyPoints : null,
      assignee: typeof jm.assignee === 'string' ? jm.assignee : String(row.assignee_name ?? ''),
      subtasks: Array.isArray(jm.subtasks) ? jm.subtasks : [],
      comments: Array.isArray(jm.comments) ? jm.comments : [],
      links: Array.isArray(jm.links) ? jm.links : [],
    });
  }
  return task;
}

export function createCloudApi(workspaceId: string) {
  return {
    listProjects: async (includeArchived = false): Promise<Project[]> => {
      let q = supabase.from('projects').select('*').eq('workspace_id', workspaceId).order('sort_order');
      if (!includeArchived) q = q.eq('archived', false);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as Project[];
    },
    createProject: async (name: string): Promise<Project> => {
      const existing = await createCloudApi(workspaceId).listProjects(true);
      const project: Project = {
        id: uid(),
        name: name.trim() || 'Untitled',
        notes: '',
        archived: false,
        sort_order: existing.length,
        created_at: nowSec(),
        key: makeKey(name, existing),
        icon: '📋',
        color: '#6366F1',
        theme_colors: ['#6366F1'],
        theme_mode: 'auto',
        theme_intensity: 50,
        theme_grain: 0,
      };
      const { error } = await supabase.from('projects').insert({ ...project, workspace_id: workspaceId });
      if (error) throw new Error(error.message);

      const defaults: Array<[string, TaskStatus]> = [
        ['Backlog', 'backlog'],
        ['Todo', 'todo'],
        ['In Progress', 'doing'],
        ['Done', 'done'],
      ];
      const laneRows = defaults.map(([lname, status], idx) => ({
        id: uid(),
        workspace_id: workspaceId,
        project_id: project.id,
        name: lname,
        status,
        sort_order: idx,
      }));
      const { error: laneErr } = await supabase.from('lanes').insert(laneRows);
      if (laneErr) throw new Error(laneErr.message);
      return project;
    },
    createProjectFrom: async (draft: NewProject): Promise<Project> => {
      const existing = await createCloudApi(workspaceId).listProjects(true);
      const project: Project = {
        id: uid(),
        name: draft.name,
        notes: '',
        archived: false,
        sort_order: existing.length,
        created_at: nowSec(),
        key: draft.key || makeKey(draft.name, existing),
        icon: draft.icon || '📋',
        color: draft.color || '#6366F1',
        theme_colors: draft.theme_colors.length ? draft.theme_colors : ['#6366F1'],
        theme_mode: draft.theme_mode,
        theme_intensity: draft.theme_intensity,
        theme_grain: draft.theme_grain,
      };
      const { error } = await supabase.from('projects').insert({ ...project, workspace_id: workspaceId });
      if (error) throw new Error(error.message);

      const defaults: Array<[string, TaskStatus]> = [
        ['Backlog', 'backlog'],
        ['Todo', 'todo'],
        ['In Progress', 'doing'],
        ['Done', 'done'],
      ];
      const laneRows = defaults.map(([lname, status], idx) => ({
        id: uid(),
        workspace_id: workspaceId,
        project_id: project.id,
        name: lname,
        status,
        sort_order: idx,
      }));
      const { error: laneErr } = await supabase.from('lanes').insert(laneRows);
      if (laneErr) throw new Error(laneErr.message);
      return project;
    },
    suggestProjectKey: async (name: string) => {
      const existing = await createCloudApi(workspaceId).listProjects(true);
      return makeKey(name, existing);
    },
    renameProject: async (id: string, name: string): Promise<Project> => {
      const { data, error } = await supabase
        .from('projects')
        .update({ name })
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as Project;
    },
    updateProject: async (project: Project): Promise<Project> => {
      const { data, error } = await supabase
        .from('projects')
        .update({
          name: project.name,
          notes: project.notes,
          key: project.key,
          icon: project.icon,
          color: project.color,
          theme_colors: project.theme_colors,
          theme_mode: project.theme_mode,
          theme_intensity: project.theme_intensity,
          theme_grain: project.theme_grain,
          archived: project.archived,
        })
        .eq('id', project.id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as Project;
    },
    moveProject: async (_id: string, _index: number) => createCloudApi(workspaceId).listProjects(false),
    setProjectArchived: async (id: string, archived: boolean): Promise<Project> => {
      const { data, error } = await supabase
        .from('projects')
        .update({ archived })
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as Project;
    },
    deleteProject: async (id: string) => {
      const { error } = await supabase.from('projects').delete().eq('id', id).eq('workspace_id', workspaceId);
      if (error) throw new Error(error.message);
    },

    listLanes: async (projectId: string): Promise<Lane[]> => {
      const { data, error } = await supabase
        .from('lanes')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('project_id', projectId)
        .order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []) as Lane[];
    },
    createLane: async (projectId: string, name: string, status: TaskStatus): Promise<Lane> => {
      const existing = await createCloudApi(workspaceId).listLanes(projectId);
      const lane: Lane = { id: uid(), project_id: projectId, name, status, sort_order: existing.length };
      const { error } = await supabase.from('lanes').insert({ ...lane, workspace_id: workspaceId });
      if (error) throw new Error(error.message);
      return lane;
    },
    renameLane: async (id: string, name: string): Promise<Lane> => {
      const { data, error } = await supabase
        .from('lanes')
        .update({ name })
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as Lane;
    },
    setLaneStatus: async (id: string, status: TaskStatus): Promise<Lane> => {
      const { data, error } = await supabase
        .from('lanes')
        .update({ status })
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as Lane;
    },
    moveLane: async (_id: string, _index: number) => [] as Lane[],
    deleteLane: async (id: string, moveTasksTo: string) => {
      await supabase.from('tasks').update({ lane_id: moveTasksTo }).eq('lane_id', id).eq('workspace_id', workspaceId);
      const { error } = await supabase.from('lanes').delete().eq('id', id).eq('workspace_id', workspaceId);
      if (error) throw new Error(error.message);
    },

    listTasks: async (projectId: string): Promise<TaskItem[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('project_id', projectId)
        .is('archived_at', null)
        .order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => mapTaskRow(r as Record<string, unknown>));
    },
    createTask: async (laneId: string, title: string, atTop = false): Promise<TaskItem> => {
      const { data: lane, error: laneErr } = await supabase
        .from('lanes')
        .select('*')
        .eq('id', laneId)
        .single();
      if (laneErr || !lane) throw new Error(laneErr?.message ?? 'Lane not found');

      const { data: projTasks } = await supabase
        .from('tasks')
        .select('number, sort_order, lane_id')
        .eq('project_id', lane.project_id);
      const maxNum = (projTasks ?? []).reduce((m, t) => Math.max(m, Number(t.number ?? 0)), 0);
      const laneCount = (projTasks ?? []).filter((t) => t.lane_id === laneId).length;

      const task: TaskItem = {
        id: uid(),
        project_id: lane.project_id,
        lane_id: laneId,
        number: maxNum + 1,
        title,
        notes: '',
        status: lane.status as TaskStatus,
        priority: 'none',
        due_date: null,
        sort_order: atTop ? -1 : laneCount,
        created_at: nowSec(),
        completed_at: lane.status === 'done' ? nowSec() : null,
        label_ids: [],
        kind: 'task',
        cycle_id: null,
        module_id: null,
        archived_at: null,
      };
      const { error } = await supabase.from('tasks').insert({
        ...task,
        workspace_id: workspaceId,
        jira_meta: {},
      });
      if (error) throw new Error(error.message);
      await supabase.from('task_history').insert({
        workspace_id: workspaceId,
        task_id: task.id,
        at: nowSec(),
        field: 'created',
        old_value: '',
        new_value: lane.name,
      });
      return task;
    },
    updateTask: async (task: TaskItem): Promise<TaskItem> => {
      const { data: prev } = await supabase.from('tasks').select('*').eq('id', task.id).single();
      let laneId = task.lane_id;
      if (prev && prev.status !== task.status) {
        const { data: targetLane } = await supabase
          .from('lanes')
          .select('id')
          .eq('project_id', task.project_id)
          .eq('status', task.status)
          .limit(1)
          .maybeSingle();
        if (targetLane) laneId = targetLane.id;
      }
      const completedAt = task.status === 'done' ? (task.completed_at ?? nowSec()) : null;
      const meta = getTaskMeta(task.id);
      const { data, error } = await supabase
        .from('tasks')
        .update({
          title: task.title,
          notes: task.notes,
          status: task.status,
          lane_id: laneId,
          priority: task.priority,
          kind: task.kind,
          due_date: task.due_date,
          module_id: task.module_id,
          cycle_id: task.cycle_id,
          label_ids: task.label_ids,
          completed_at: completedAt,
          assignee_name: meta.assignee,
          jira_meta: meta,
        })
        .eq('id', task.id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);

      if (prev) {
        const at = nowSec();
        const changes: Array<Record<string, unknown>> = [];
        const diff = (field: string, o: string, n: string) => {
          if (o !== n) changes.push({ workspace_id: workspaceId, task_id: task.id, at, field, old_value: o, new_value: n });
        };
        diff('title', String(prev.title ?? ''), task.title);
        diff('notes', String(prev.notes ?? ''), task.notes);
        diff('status', String(prev.status ?? ''), task.status);
        diff('priority', String(prev.priority ?? ''), task.priority);
        diff('type', String(prev.kind ?? ''), task.kind);
        diff('due date', String(prev.due_date ?? ''), String(task.due_date ?? ''));
        if (changes.length > 0) await supabase.from('task_history').insert(changes);
      }
      return mapTaskRow(data as Record<string, unknown>);
    },
    moveTask: async (id: string, laneId: string, index: number): Promise<TaskItem> => {
      const { data: lane } = await supabase.from('lanes').select('*').eq('id', laneId).single();
      const { data: prev } = await supabase.from('tasks').select('status, lane_id').eq('id', id).single();
      const status = (lane?.status as TaskStatus) ?? 'todo';
      const { data, error } = await supabase
        .from('tasks')
        .update({
          lane_id: laneId,
          status,
          sort_order: index,
          completed_at: status === 'done' ? nowSec() : null,
        })
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      if (prev && prev.lane_id !== laneId) {
        await supabase.from('task_history').insert({
          workspace_id: workspaceId,
          task_id: id,
          at: nowSec(),
          field: 'status',
          old_value: String(prev.status ?? ''),
          new_value: lane?.name ?? status,
        });
      }
      return mapTaskRow(data as Record<string, unknown>);
    },
    setTaskStatus: async (id: string, status: TaskStatus): Promise<TaskItem> => {
      const { data: prev } = await supabase.from('tasks').select('*').eq('id', id).single();
      if (!prev) throw new Error('Task not found');
      const { data: lane } = await supabase
        .from('lanes')
        .select('id')
        .eq('project_id', prev.project_id)
        .eq('status', status)
        .limit(1)
        .maybeSingle();
      const { data, error } = await supabase
        .from('tasks')
        .update({
          status,
          lane_id: lane?.id ?? prev.lane_id,
          completed_at: status === 'done' ? nowSec() : null,
        })
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      await supabase.from('task_history').insert({
        workspace_id: workspaceId,
        task_id: id,
        at: nowSec(),
        field: 'status',
        old_value: String(prev.status ?? ''),
        new_value: status,
      });
      return mapTaskRow(data as Record<string, unknown>);
    },
    deleteTask: async (id: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', id).eq('workspace_id', workspaceId);
      if (error) throw new Error(error.message);
    },
    archiveTask: async (id: string): Promise<TaskItem> => {
      const { data, error } = await supabase
        .from('tasks')
        .update({ archived_at: nowSec() })
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapTaskRow(data as Record<string, unknown>);
    },
    restoreTask: async (id: string): Promise<TaskItem> => {
      const { data, error } = await supabase
        .from('tasks')
        .update({ archived_at: null })
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapTaskRow(data as Record<string, unknown>);
    },
    archivedTasks: async (projectId: string): Promise<TaskItem[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('project_id', projectId)
        .not('archived_at', 'is', null);
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => mapTaskRow(r as Record<string, unknown>));
    },
    taskHistory: async (taskId: string): Promise<TaskChange[]> => {
      const { data, error } = await supabase
        .from('task_history')
        .select('task_id, at, field, old_value, new_value')
        .eq('workspace_id', workspaceId)
        .eq('task_id', taskId)
        .order('at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as TaskChange[];
    },

    listLabels: async (projectId: string): Promise<TaskLabel[]> => {
      const { data, error } = await supabase
        .from('labels')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('project_id', projectId)
        .order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []) as TaskLabel[];
    },
    createLabel: async (projectId: string, name: string, color: string): Promise<TaskLabel> => {
      const existing = await createCloudApi(workspaceId).listLabels(projectId);
      const label: TaskLabel = { id: uid(), project_id: projectId, name, color, sort_order: existing.length };
      const { error } = await supabase.from('labels').insert({ ...label, workspace_id: workspaceId });
      if (error) throw new Error(error.message);
      return label;
    },
    updateLabel: async (label: TaskLabel): Promise<TaskLabel> => {
      const { error } = await supabase.from('labels').update({ name: label.name, color: label.color }).eq('id', label.id);
      if (error) throw new Error(error.message);
      return label;
    },
    deleteLabel: async (id: string) => {
      await supabase.from('labels').delete().eq('id', id).eq('workspace_id', workspaceId);
    },
    setTaskLabels: async (taskId: string, labelIds: string[]): Promise<TaskItem> => {
      const { data, error } = await supabase
        .from('tasks')
        .update({ label_ids: labelIds })
        .eq('id', taskId)
        .eq('workspace_id', workspaceId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapTaskRow(data as Record<string, unknown>);
    },

    listModules: async (projectId: string): Promise<Module[]> => {
      const { data, error } = await supabase
        .from('modules')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('project_id', projectId)
        .order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []) as Module[];
    },
    createModule: async (projectId: string, name: string, description: string): Promise<Module> => {
      const existing = await createCloudApi(workspaceId).listModules(projectId);
      const mod: Module = { id: uid(), project_id: projectId, name, description, sort_order: existing.length };
      const { error } = await supabase.from('modules').insert({ ...mod, workspace_id: workspaceId });
      if (error) throw new Error(error.message);
      return mod;
    },
    updateModule: async (mod: Module): Promise<Module> => {
      const { error } = await supabase.from('modules').update({ name: mod.name, description: mod.description }).eq('id', mod.id);
      if (error) throw new Error(error.message);
      return mod;
    },
    deleteModule: async (id: string) => {
      await supabase.from('modules').delete().eq('id', id).eq('workspace_id', workspaceId);
    },

    listCycles: async (projectId: string): Promise<Cycle[]> => {
      const { data, error } = await supabase
        .from('cycles')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('project_id', projectId)
        .order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []) as Cycle[];
    },
    createCycle: async (projectId: string, name: string, startDate: string, endDate: string): Promise<Cycle> => {
      const existing = await createCloudApi(workspaceId).listCycles(projectId);
      const cycle: Cycle = { id: uid(), project_id: projectId, name, start_date: startDate, end_date: endDate, sort_order: existing.length };
      const { error } = await supabase.from('cycles').insert({ ...cycle, workspace_id: workspaceId });
      if (error) throw new Error(error.message);
      return cycle;
    },
    deleteCycle: async (id: string) => {
      await supabase.from('cycles').delete().eq('id', id).eq('workspace_id', workspaceId);
    },

    listPins: async (projectId: string): Promise<Pin[]> => {
      const { data, error } = await supabase
        .from('pins')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('project_id', projectId)
        .order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []) as Pin[];
    },
    pinItem: async (kind: PinKind, itemId: string): Promise<Pin> => {
      const { data: t } = await supabase.from('tasks').select('project_id').eq('id', itemId).maybeSingle();
      const pin: Pin = { id: uid(), project_id: t?.project_id ?? '', kind, item_id: itemId, sort_order: 0 };
      const { error } = await supabase.from('pins').insert({ ...pin, workspace_id: workspaceId });
      if (error) throw new Error(error.message);
      return pin;
    },
    unpinItem: async (kind: PinKind, itemId: string) => {
      await supabase.from('pins').delete().eq('workspace_id', workspaceId).eq('kind', kind).eq('item_id', itemId);
    },

    search: async (query: string, limit = 30): Promise<SearchResults> => {
      const q = `%${query.trim()}%`;
      const [pr, tk, md] = await Promise.all([
        supabase.from('projects').select('*').eq('workspace_id', workspaceId).ilike('name', q).limit(limit),
        supabase.from('tasks').select('*').eq('workspace_id', workspaceId).is('archived_at', null).ilike('title', q).limit(limit),
        supabase.from('modules').select('*').eq('workspace_id', workspaceId).ilike('name', q).limit(limit),
      ]);
      return {
        projects: (pr.data ?? []) as Project[],
        tasks: (tk.data ?? []).map((r) => mapTaskRow(r as Record<string, unknown>)),
        modules: (md.data ?? []) as Module[],
      };
    },

    exportAllJson: async () => {
      const [pr, tk] = await Promise.all([
        supabase.from('projects').select('*').eq('workspace_id', workspaceId),
        supabase.from('tasks').select('*').eq('workspace_id', workspaceId),
      ]);
      return JSON.stringify({ projects: pr.data ?? [], tasks: tk.data ?? [] }, null, 2);
    },
    exportProjectJson: async (projectId: string) => {
      const [pr, tk] = await Promise.all([
        supabase.from('projects').select('*').eq('workspace_id', workspaceId).eq('id', projectId),
        supabase.from('tasks').select('*').eq('workspace_id', workspaceId).eq('project_id', projectId),
      ]);
      return JSON.stringify({ projects: pr.data ?? [], tasks: tk.data ?? [] }, null, 2);
    },
    importJson: async (_json: string, _mode: ImportMode): Promise<ImportSummary> => ({ projects: 0, tasks: 0 }),

    getTaskMeta: async (taskId: string): Promise<string> => {
      const { data } = await supabase.from('tasks').select('jira_meta').eq('id', taskId).maybeSingle();
      return JSON.stringify(data?.jira_meta ?? {});
    },
    setTaskMeta: async (taskId: string, json: string) => {
      const parsed = JSON.parse(json) as Record<string, unknown>;
      await supabase
        .from('tasks')
        .update({
          jira_meta: parsed,
          assignee_name: typeof parsed.assignee === 'string' ? parsed.assignee : '',
        })
        .eq('id', taskId)
        .eq('workspace_id', workspaceId);
    },
  };
}
