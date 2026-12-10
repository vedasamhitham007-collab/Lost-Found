-- ReFind Initial Schema Migration
-- Enables pgvector + pgcrypto, creates core tables, RLS policies, views, RPC, and storage policies.

create extension if not exists pgcrypto;
create extension if not exists vector;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- 2. Items
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('lost', 'found')),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  status text not null default 'open' check (status in ('open', 'matched', 'claimed', 'resolved', 'closed')),
  lost_or_found_at timestamptz not null,
  location_name text not null,
  lat double precision,
  lng double precision,
  zone text not null,
  current_storage_location text,
  hidden_details text,
  image_urls text[] not null default '{}',
  attributes jsonb not null default '{}'::jsonb,
  search_text text,
  embedding vector(768),
  ai_status text not null default 'pending' check (ai_status in ('pending', 'completed', 'needs_clarification', 'failed')),
  clarification_questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 3. Matches
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  lost_item_id uuid not null references public.items(id) on delete cascade,
  found_item_id uuid not null references public.items(id) on delete cascade,
  score numeric(5, 2) not null,
  score_breakdown jsonb not null,
  ai_explanation text,
  status text not null default 'suggested' check (status in ('suggested', 'claimed', 'verified', 'rejected', 'expired')),
  created_at timestamptz not null default now(),
  unique (lost_item_id, found_item_id)
);

-- 4. Verification Sessions
create table if not exists public.verification_sessions (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  questions jsonb not null,
  answers jsonb,
  judgments jsonb,
  attempt_no int not null default 1,
  result text not null default 'pending' check (result in ('pending', 'passed', 'failed', 'manual_review')),
  created_at timestamptz not null default now()
);

-- 5. Handovers
create table if not exists public.handovers (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches(id) on delete cascade,
  pickup_location text not null,
  pickup_window text not null,
  code_hash text not null,
  code_encrypted text,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- 7. Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 8. Agent Events
create table if not exists public.agent_events (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.items(id) on delete cascade,
  match_id uuid references public.matches(id) on delete cascade,
  agent text not null,
  status text not null,
  input_summary text,
  output_summary text,
  duration_ms int not null default 0,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists items_embedding_hnsw_idx
  on public.items using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

create index if not exists items_type_status_idx on public.items (type, status);
create index if not exists items_reporter_idx on public.items (reporter_id, created_at desc);
create index if not exists items_zone_idx on public.items (zone);
create index if not exists matches_lost_idx on public.matches (lost_item_id, score desc);
create index if not exists matches_found_idx on public.matches (found_item_id, score desc);
create index if not exists verification_match_idx on public.verification_sessions (match_id, attempt_no desc);
create index if not exists messages_match_created_idx on public.messages (match_id, created_at asc);
create index if not exists notifications_user_read_idx on public.notifications (user_id, read, created_at desc);
create index if not exists agent_events_item_idx on public.agent_events (item_id, created_at asc);
create index if not exists agent_events_match_idx on public.agent_events (match_id, created_at asc);

-- Helper functions (SECURITY DEFINER to avoid recursive RLS)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_match_participant(p_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.matches m
    join public.items li on li.id = m.lost_item_id
    join public.items fi on fi.id = m.found_item_id
    where m.id = p_match_id
      and (li.reporter_id = auth.uid() or fi.reporter_id = auth.uid())
  );
$$;

create or replace function public.is_item_owner(p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.items
    where id = p_item_id and reporter_id = auth.uid()
  );
$$;

-- Trigger to create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do update set
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Prevent non-admin users from escalating their own role
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() and current_user not in ('postgres', 'service_role') then
    raise exception 'Only admins may change user roles';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_profile_role on public.profiles;
create trigger enforce_profile_role
  before update on public.profiles
  for each row execute procedure public.prevent_role_escalation();

-- Enable RLS on ALL tables
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.matches enable row level security;
alter table public.verification_sessions enable row level security;
alter table public.handovers enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.agent_events enable row level security;

-- Profiles RLS
drop policy if exists "Profiles selectable by owner or admin" on public.profiles;
create policy "Profiles selectable by owner or admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists "Profiles updatable by owner" on public.profiles;
create policy "Profiles updatable by owner"
  on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Items RLS: strict privacy so hidden_details & current_storage_location are NEVER exposed to other users
drop policy if exists "Items selectable by owner or admin" on public.items;
create policy "Items selectable by owner or admin"
  on public.items for select
  using (reporter_id = auth.uid() or public.is_admin());

drop policy if exists "Items insertable by authenticated owner" on public.items;
create policy "Items insertable by authenticated owner"
  on public.items for insert
  with check (reporter_id = auth.uid());

drop policy if exists "Items updatable by owner or admin" on public.items;
create policy "Items updatable by owner or admin"
  on public.items for update
  using (reporter_id = auth.uid() or public.is_admin())
  with check (reporter_id = auth.uid() or public.is_admin());

drop policy if exists "Items deletable by owner or admin" on public.items;
create policy "Items deletable by owner or admin"
  on public.items for delete
  using (reporter_id = auth.uid() or public.is_admin());

-- Public-safe view for Browse gallery (explicitly omits hidden_details, current_storage_location, reporter_id)
create or replace view public.public_found_items as
select
  id,
  type,
  title,
  description,
  status,
  lost_or_found_at,
  location_name,
  lat,
  lng,
  zone,
  image_urls,
  attributes,
  created_at
from public.items
where type = 'found'
  and status in ('open', 'matched', 'claimed');

grant select on public.public_found_items to anon, authenticated;

-- Matches RLS
drop policy if exists "Matches selectable by participants or admin" on public.matches;
create policy "Matches selectable by participants or admin"
  on public.matches for select
  using (public.is_match_participant(id) or public.is_admin());

-- Verification Sessions RLS (questions never store answers; only claimant or admin can view)
drop policy if exists "Verification sessions selectable by claimant or admin" on public.verification_sessions;
create policy "Verification sessions selectable by claimant or admin"
  on public.verification_sessions for select
  using (claimant_id = auth.uid() or public.is_admin());

-- Handovers RLS
drop policy if exists "Handovers selectable by participants or admin" on public.handovers;
create policy "Handovers selectable by participants or admin"
  on public.handovers for select
  using (public.is_match_participant(match_id) or public.is_admin());

-- Messages RLS (only verified match participants or admin)
drop policy if exists "Messages selectable by match participants" on public.messages;
create policy "Messages selectable by match participants"
  on public.messages for select
  using (public.is_match_participant(match_id) or public.is_admin());

drop policy if exists "Messages insertable by verified match participants" on public.messages;
create policy "Messages insertable by verified match participants"
  on public.messages for insert
  with check (
    sender_id = auth.uid()
    and public.is_match_participant(match_id)
    and exists (
      select 1 from public.matches m
      where m.id = match_id and m.status = 'verified'
    )
  );

-- Notifications RLS
drop policy if exists "Notifications selectable by recipient" on public.notifications;
create policy "Notifications selectable by recipient"
  on public.notifications for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Notifications updatable by recipient" on public.notifications;
create policy "Notifications updatable by recipient"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Agent Events RLS
drop policy if exists "Agent events selectable by owner or admin" on public.agent_events;
create policy "Agent events selectable by owner or admin"
  on public.agent_events for select
  using (
    public.is_admin()
    or (item_id is not null and public.is_item_owner(item_id))
    or (match_id is not null and public.is_match_participant(match_id))
  );

-- RPC: match_candidates
-- Uses pgvector HNSW cosine distance with optional category/time filtering, omitting hidden_details & current_storage_location
create or replace function public.match_candidates(
  p_item_id uuid,
  p_opposite_type text,
  p_limit int default 20
)
returns table (
  id uuid,
  type text,
  reporter_id uuid,
  title text,
  description text,
  status text,
  lost_or_found_at timestamptz,
  location_name text,
  lat double precision,
  lng double precision,
  zone text,
  image_urls text[],
  attributes jsonb,
  search_text text,
  cosine_similarity double precision,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_embedding vector(768);
  v_category text;
  v_timestamp timestamptz;
begin
  select i.embedding, i.attributes ->> 'category', i.lost_or_found_at
  into v_embedding, v_category, v_timestamp
  from public.items i
  where i.id = p_item_id;

  if v_embedding is null then
    return;
  end if;

  return query
  select
    c.id,
    c.type,
    c.reporter_id,
    c.title,
    c.description,
    c.status,
    c.lost_or_found_at,
    c.location_name,
    c.lat,
    c.lng,
    c.zone,
    c.image_urls,
    c.attributes,
    c.search_text,
    (1 - (c.embedding <=> v_embedding))::double precision as cosine_similarity,
    c.created_at
  from public.items c
  where c.id <> p_item_id
    and c.type = p_opposite_type
    and c.status in ('open', 'matched')
    and c.embedding is not null
    -- Broad 90-day plausibility window (found shouldn't be way before lost, allow 2 day grace for clock skew)
    and (
      (p_opposite_type = 'found' and c.lost_or_found_at >= v_timestamp - interval '2 days' and c.lost_or_found_at <= v_timestamp + interval '90 days')
      or
      (p_opposite_type = 'lost' and c.lost_or_found_at <= v_timestamp + interval '2 days' and c.lost_or_found_at >= v_timestamp - interval '90 days')
    )
    -- Prioritize matching category when present, or allow 'other'
    and (
      v_category is null
      or v_category = 'other'
      or c.attributes ->> 'category' is null
      or c.attributes ->> 'category' = 'other'
      or lower(c.attributes ->> 'category') = lower(v_category)
    )
  order by c.embedding <=> v_embedding asc
  limit greatest(1, least(p_limit, 50));
end;
$$;

-- RPC: semantic search over public found items
create or replace function public.search_found_items(
  p_query_embedding vector(768),
  p_limit int default 24
)
returns table (
  id uuid,
  type text,
  title text,
  description text,
  status text,
  lost_or_found_at timestamptz,
  location_name text,
  lat double precision,
  lng double precision,
  zone text,
  image_urls text[],
  attributes jsonb,
  cosine_similarity double precision,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.type,
    c.title,
    c.description,
    c.status,
    c.lost_or_found_at,
    c.location_name,
    c.lat,
    c.lng,
    c.zone,
    c.image_urls,
    c.attributes,
    (1 - (c.embedding <=> p_query_embedding))::double precision as cosine_similarity,
    c.created_at
  from public.items c
  where c.type = 'found'
    and c.status in ('open', 'matched', 'claimed')
    and c.embedding is not null
  order by c.embedding <=> p_query_embedding asc
  limit greatest(1, least(p_limit, 50));
$$;

grant execute on function public.search_found_items(vector, int) to anon, authenticated;

-- Public platform stats RPC (safe aggregates only)
create or replace function public.get_platform_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_items', (select count(*) from public.items),
    'total_matches', (select count(*) from public.matches where score >= 60),
    'total_returned', (select count(*) from public.items where status = 'resolved') / 2
  );
$$;

grant execute on function public.get_platform_stats() to anon, authenticated;

-- Storage Bucket: item-images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-images',
  'item-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read item-images" on storage.objects;
create policy "Public read item-images"
  on storage.objects for select
  using (bucket_id = 'item-images');

drop policy if exists "Authenticated upload item-images" on storage.objects;
create policy "Authenticated upload item-images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owner delete item-images" on storage.objects;
create policy "Owner delete item-images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Realtime publication for notifications, messages, agent_events
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agent_events'
  ) then
    alter publication supabase_realtime add table public.agent_events;
  end if;
end $$;

