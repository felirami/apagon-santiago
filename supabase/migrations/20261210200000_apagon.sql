begin;

create schema apagon_private;
revoke all on schema apagon_private from public, anon, authenticated;

create table apagon_private.rooms (
  code text primary key,
  host_actor text not null,
  topic uuid not null default pg_catalog.gen_random_uuid(),
  round_id uuid not null default pg_catalog.gen_random_uuid(),
  phase text not null default 'lobby' check (phase in ('lobby', 'running', 'won')),
  deadline timestamptz,
  finished_at timestamptz,
  last_district smallint,
  revision integer not null default 0,
  expires_at timestamptz not null default (now() + interval '12 hours')
);

create table apagon_private.districts (
  code text not null references apagon_private.rooms on delete cascade,
  district_id smallint not null check (district_id between 1 and 4),
  left_order integer[] not null,
  right_order integer[] not null,
  restored_at timestamptz,
  primary key (code, district_id)
);

-- The signal carries no game state, room code, player data, or credentials.
create table public.apagon_signals (
  topic uuid primary key,
  revision integer not null
);

alter table apagon_private.rooms enable row level security;
alter table apagon_private.districts enable row level security;
alter table public.apagon_signals enable row level security;
revoke all on public.apagon_signals from public, anon, authenticated;
grant select on public.apagon_signals to anon, authenticated;
create policy "Read APAGÓN signals" on public.apagon_signals for select
  to anon, authenticated using (true);
alter publication supabase_realtime add table public.apagon_signals;

create function apagon_private.make_puzzles(p_code text)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_district smallint;
  v_left integer[];
  v_right integer[];
begin
  delete from apagon_private.districts where code = p_code;
  for v_district in 1..4 loop
    select array_agg(n order by random()) into v_left from generate_series(1, 4) as n;
    select array_agg(n order by random()) into v_right from generate_series(1, 4) as n;
    if v_left = v_right then
      v_right := array[v_right[2], v_right[3], v_right[4], v_right[1]];
    end if;
    insert into apagon_private.districts (code, district_id, left_order, right_order)
      values (p_code, v_district, v_left, v_right);
  end loop;
end;
$$;

create function public.apagon_game(
  p_action text,
  p_code text,
  p_actor text,
  p_round uuid default null,
  p_district smallint default null,
  p_connections integer[] default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_room apagon_private.rooms%rowtype;
  v_puzzle apagon_private.districts%rowtype;
  v_code text;
  v_alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_now timestamptz;
  v_phase text;
  v_outcome text := 'ok';
  v_changed boolean := false;
  v_matches smallint;
begin
  if p_action is null or p_action not in ('create', 'state', 'start', 'solve', 'replay')
     or p_actor is null or p_actor !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('error', 'invalid');
  end if;

  if p_action = 'create' then
    -- Serialize the room limit for this browser while allowing other hosts to create rooms.
    perform pg_advisory_xact_lock(hashtextextended(p_actor, 0));
    if (select count(*) from apagon_private.rooms
        where host_actor = p_actor and expires_at > clock_timestamp()) >= 12 then
      return jsonb_build_object('error', 'room_limit');
    end if;

    for v_attempt in 1..12 loop
      select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::integer, 1), '')
        into v_code from generate_series(1, 6);
      insert into apagon_private.rooms (code, host_actor) values (v_code, p_actor)
        on conflict (code) do nothing returning * into v_room;
      exit when found;
    end loop;
    if v_room.code is null then
      return jsonb_build_object('error', 'room_limit');
    end if;
    perform apagon_private.make_puzzles(v_room.code);
    insert into public.apagon_signals values (v_room.topic, v_room.revision);
  elsif p_action = 'state' then
    select * into v_room from apagon_private.rooms where code = p_code for share;
  else
    select * into v_room from apagon_private.rooms where code = p_code for update;
  end if;

  v_now := clock_timestamp();
  if v_room.code is null or v_room.expires_at <= v_now then
    return jsonb_build_object('error', 'not_found');
  end if;
  v_phase := case
    when v_room.phase = 'running' and v_room.deadline <= v_now then 'lost'
    else v_room.phase
  end;

  if p_action in ('start', 'replay') then
    if v_room.host_actor <> p_actor then
      return jsonb_build_object('error', 'host_only');
    end if;
    if v_room.round_id is distinct from p_round then
      v_outcome := 'stale';
    elsif (p_action = 'start' and v_phase = 'lobby')
        or (p_action = 'replay' and v_phase in ('won', 'lost')) then
      if p_action = 'replay' then
        perform apagon_private.make_puzzles(v_room.code);
        v_room.round_id := pg_catalog.gen_random_uuid();
      end if;
      v_room.phase := 'running';
      v_room.deadline := clock_timestamp() + interval '90 seconds';
      v_room.finished_at := null;
      v_room.last_district := null;
      v_phase := 'running';
      v_changed := true;
    else
      v_outcome := 'already';
    end if;
  elsif p_action = 'solve' then
    if v_room.round_id is distinct from p_round then
      v_outcome := 'stale';
    elsif v_phase = 'lost' then
      v_outcome := 'late';
    elsif exists (select 1 from apagon_private.districts
        where code = v_room.code and district_id = p_district and restored_at is not null) then
      v_outcome := 'already';
    elsif v_phase <> 'running' then
      v_outcome := 'closed';
    else
      select * into v_puzzle from apagon_private.districts
        where code = v_room.code and restored_at is null
        order by md5(p_actor || ':' || district_id) limit 1;

      if v_puzzle.district_id is distinct from p_district then
        v_outcome := 'changed';
      elsif p_connections is null or cardinality(p_connections) <> 4 then
        v_outcome := 'incorrect';
      else
        select count(*) into v_matches from generate_series(1, 4) as terminal
          where v_puzzle.left_order[terminal] = v_puzzle.right_order[p_connections[terminal]];
        if v_matches <> 4 then
          v_outcome := 'incorrect';
        else
          update apagon_private.districts set restored_at = v_now
            where code = v_room.code and district_id = p_district;
          v_room.last_district := p_district;
          v_outcome := 'restored';
          v_changed := true;
          if not exists (select 1 from apagon_private.districts
              where code = v_room.code and restored_at is null) then
            v_room.phase := 'won';
            v_room.finished_at := v_now;
            v_phase := 'won';
          end if;
        end if;
      end if;
    end if;
  end if;

  if v_changed then
    update apagon_private.rooms
      set round_id = v_room.round_id, phase = v_room.phase, deadline = v_room.deadline,
        finished_at = v_room.finished_at, last_district = v_room.last_district,
        revision = revision + 1
      where code = v_room.code
      returning * into v_room;
    update public.apagon_signals set revision = v_room.revision where topic = v_room.topic;
  end if;

  v_now := clock_timestamp();
  if v_phase = 'running' and v_room.deadline <= v_now then
    v_phase := 'lost';
  end if;
  return jsonb_build_object(
    'outcome', v_outcome,
    'code', v_room.code,
    'topic', v_room.topic,
    'host', v_room.host_actor = p_actor,
    'round', v_room.round_id,
    'phase', v_phase,
    'deadline', v_room.deadline,
    'finished_at', v_room.finished_at,
    'server_now', v_now,
    'last_district', v_room.last_district,
    'revision', v_room.revision,
    'restored', coalesce((select jsonb_agg(district_id order by district_id)
      from apagon_private.districts where code = v_room.code and restored_at is not null), '[]'::jsonb),
    'puzzle', case when v_phase = 'running' then (
      select jsonb_build_object('id', district_id, 'source', left_order, 'target', right_order)
        from apagon_private.districts where code = v_room.code and restored_at is null
        order by md5(p_actor || ':' || district_id) limit 1
    ) else null end
  );
end;
$$;

revoke all on function apagon_private.make_puzzles(text) from public, anon, authenticated;
revoke all on function public.apagon_game(text, text, text, uuid, smallint, integer[])
  from public, anon, authenticated;
grant execute on function public.apagon_game(text, text, text, uuid, smallint, integer[]) to service_role;

commit;
