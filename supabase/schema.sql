-- OpenBoard Supabase Schema (Auth, Workspaces, Projects, Lanes, Tasks, Jira Meta, Realtime)

create schema if not exists private;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  owner_id uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null,
  email text not null default '',
  display_name text not null default '',
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index if not exists idx_workspace_members_user on public.workspace_members (user_id);

create or replace function private.is_workspace_member(ws_id uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = ws_id and user_id = (select auth.uid())
  );
$$;

create table if not exists public.projects (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  notes text not null default '',
  archived boolean not null default false,
  sort_order bigint not null default 0,
  created_at bigint not null default 0,
  key text not null,
  icon text not null default '📋',
  color text not null default '#6366F1',
  theme_colors jsonb not null default '[]'::jsonb,
  theme_mode text not null default 'auto',
  theme_intensity bigint not null default 50,
  theme_grain bigint not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists idx_projects_workspace on public.projects (workspace_id, sort_order);

create table if not exists public.lanes (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  name text not null,
  status text not null,
  sort_order bigint not null default 0
);
create index if not exists idx_lanes_project on public.lanes (project_id, sort_order);

create table if not exists public.labels (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  name text not null,
  color text not null,
  sort_order bigint not null default 0
);
create index if not exists idx_labels_project on public.labels (project_id, sort_order);

create table if not exists public.modules (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  name text not null,
  description text not null default '',
  sort_order bigint not null default 0
);
create index if not exists idx_modules_project on public.modules (project_id, sort_order);

create table if not exists public.cycles (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  name text not null,
  start_date text not null,
  end_date text not null,
  sort_order bigint not null default 0
);
create index if not exists idx_cycles_project on public.cycles (project_id, sort_order);

create table if not exists public.tasks (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  lane_id text not null,
  number bigint not null,
  title text not null,
  notes text not null default '',
  status text not null,
  priority text not null default 'none',
  due_date text,
  sort_order bigint not null default 0,
  created_at bigint not null default 0,
  completed_at bigint,
  label_ids jsonb not null default '[]'::jsonb,
  kind text not null default 'task',
  cycle_id text,
  module_id text,
  archived_at bigint,
  assignee_user_id uuid,
  assignee_name text not null default '',
  jira_meta jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists idx_tasks_project on public.tasks (project_id, sort_order);
create index if not exists idx_tasks_assignee on public.tasks (assignee_user_id);

create table if not exists public.task_history (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id text not null references public.tasks(id) on delete cascade,
  at bigint not null,
  field text not null,
  old_value text not null default '',
  new_value text not null default ''
);
create index if not exists idx_task_history_task on public.task_history (task_id, at desc);

create table if not exists public.pins (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  kind text not null,
  item_id text not null,
  sort_order bigint not null default 0
);
create index if not exists idx_pins_project on public.pins (project_id, sort_order);

-- Enable RLS on all tables
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
alter table public.lanes enable row level security;
alter table public.labels enable row level security;
alter table public.modules enable row level security;
alter table public.cycles enable row level security;
alter table public.tasks enable row level security;
alter table public.task_history enable row level security;
alter table public.pins enable row level security;

-- Workspaces policies
drop policy if exists "workspaces_select" on public.workspaces;
create policy "workspaces_select" on public.workspaces for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_workspace_member(id));

drop policy if exists "workspaces_insert" on public.workspaces;
create policy "workspaces_insert" on public.workspaces for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "workspaces_update" on public.workspaces;
create policy "workspaces_update" on public.workspaces for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Workspace members policies
drop policy if exists "members_select" on public.workspace_members;
create policy "members_select" on public.workspace_members for select to authenticated
  using (private.is_workspace_member(workspace_id));

drop policy if exists "members_insert" on public.workspace_members;
create policy "members_insert" on public.workspace_members for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Workspace-scoped policies for all data tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array['projects','lanes','labels','modules','cycles','tasks','task_history','pins']
  loop
    execute format('drop policy if exists "%s_select" on public.%I', tbl, tbl);
    execute format('create policy "%s_select" on public.%I for select to authenticated using (private.is_workspace_member(workspace_id))', tbl, tbl);

    execute format('drop policy if exists "%s_insert" on public.%I', tbl, tbl);
    execute format('create policy "%s_insert" on public.%I for insert to authenticated with check (private.is_workspace_member(workspace_id))', tbl, tbl);

    execute format('drop policy if exists "%s_update" on public.%I', tbl, tbl);
    execute format('create policy "%s_update" on public.%I for update to authenticated using (private.is_workspace_member(workspace_id)) with check (private.is_workspace_member(workspace_id))', tbl, tbl);

    execute format('drop policy if exists "%s_delete" on public.%I', tbl, tbl);
    execute format('create policy "%s_delete" on public.%I for delete to authenticated using (private.is_workspace_member(workspace_id))', tbl, tbl);
  end loop;
end $$;

-- RPC to join a workspace by invite code
create or replace function public.join_workspace_by_code(code text, member_email text default '', member_name text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  ws_id uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;
  select id into ws_id from public.workspaces where invite_code = upper(trim(code));
  if ws_id is null then
    raise exception 'Invalid workspace invite code';
  end if;
  insert into public.workspace_members (workspace_id, user_id, email, display_name, role)
  values (ws_id, uid, coalesce(member_email, ''), coalesce(member_name, ''), 'member')
  on conflict (workspace_id, user_id) do nothing;
  return ws_id;
end;
$$;

-- Enable Realtime on core synced tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array['projects','lanes','labels','modules','cycles','tasks','task_history','pins','workspace_members']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- Profiles (unique lowercase usernames)
create table if not exists public.profiles (
  user_id uuid primary key,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  email text not null default '',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles_insert" on public.profiles;
create policy "profiles_insert" on public.profiles for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update on public.profiles to authenticated;

create or replace function public.is_username_available(uname text)
returns boolean language sql security definer set search_path = '' stable as $$
  select not exists (select 1 from public.profiles where username = lower(trim(uname)));
$$;
grant execute on function public.is_username_available(text) to anon, authenticated;

-- Workspace Invites (by @username with accept/decline)
create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  workspace_name text not null,
  invited_by_username text not null,
  invited_user_id uuid not null,
  invited_username text not null,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique (workspace_id, invited_user_id)
);
alter table public.workspace_invites enable row level security;
drop policy if exists "invites_select" on public.workspace_invites;
create policy "invites_select" on public.workspace_invites for select to authenticated
  using (invited_user_id = (select auth.uid()) or private.is_workspace_member(workspace_id));
drop policy if exists "invites_update" on public.workspace_invites;
create policy "invites_update" on public.workspace_invites for update to authenticated
  using (invited_user_id = (select auth.uid())) with check (invited_user_id = (select auth.uid()));
grant select, update on public.workspace_invites to authenticated;
