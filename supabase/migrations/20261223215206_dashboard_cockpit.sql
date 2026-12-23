create table public.dashboard_personal_projects (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 90), description text not null default '' check (char_length(description)<=1000),
 status text not null default 'active' check (status in ('active','paused','done','archived')),
 github_url text check (github_url is null or (char_length(github_url)<=400 and github_url ~* '^https://github[.]com/[^[:space:]]+$')),
 live_url text check (live_url is null or (char_length(live_url)<=400 and live_url ~* '^https?://[^[:space:]]+$')),
 next_items jsonb not null default '[]' check (jsonb_typeof(next_items)='array' and jsonb_array_length(next_items)<=30),
 milestones jsonb not null default '[]' check (jsonb_typeof(milestones)='array' and jsonb_array_length(milestones)<=100),
 revision integer not null default 1 check (revision>0), updated_at timestamptz not null default now()
);
create index dashboard_personal_projects_owner on public.dashboard_personal_projects(user_id, updated_at desc);
create table public.dashboard_budget (
 user_id uuid primary key references auth.users(id) on delete cascade,
 spendable_cents integer check (spendable_cents between 0 and 99999999), savings_cents integer check (savings_cents between 0 and 99999999),
 revision integer not null default 1 check (revision>0), updated_at timestamptz not null default now()
);
create table public.dashboard_stopwatch (
 user_id uuid primary key references auth.users(id) on delete cascade,
 status text not null check (status in ('running','paused','stopped')), accumulated_ms bigint not null check (accumulated_ms between 0 and 315360000000),
 running_since timestamptz, revision integer not null default 1 check (revision>0), updated_at timestamptz not null default now(),
 check ((status='running') = (running_since is not null))
);
alter table public.dashboard_personal_projects enable row level security;
alter table public.dashboard_budget enable row level security;
alter table public.dashboard_stopwatch enable row level security;
revoke all on public.dashboard_personal_projects,public.dashboard_budget,public.dashboard_stopwatch from public,anon,authenticated;
grant select,insert,update on public.dashboard_personal_projects,public.dashboard_budget,public.dashboard_stopwatch to authenticated;
create policy "owner admin access" on public.dashboard_personal_projects for all to authenticated
 using ((select auth.uid())=user_id and (select public.is_admin(auth.uid()))) with check ((select auth.uid())=user_id and (select public.is_admin(auth.uid())));
create policy "owner admin access" on public.dashboard_budget for all to authenticated
 using ((select auth.uid())=user_id and (select public.is_admin(auth.uid()))) with check ((select auth.uid())=user_id and (select public.is_admin(auth.uid())));
create policy "owner admin access" on public.dashboard_stopwatch for all to authenticated
 using ((select auth.uid())=user_id and (select public.is_admin(auth.uid()))) with check ((select auth.uid())=user_id and (select public.is_admin(auth.uid())));
