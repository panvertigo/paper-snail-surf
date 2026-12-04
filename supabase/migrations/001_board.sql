-- Leaderboard. Phones never write here directly: the board Edge Function replays each run with the game's physics and writes the time itself (service role).
-- Phones only read, through the board_* functions below (the tables themselves are closed to them).
-- A board = one course file + one physics version + one air-grip setting: "<course>|<course hash>|<physics hash>|<air accel>".

create table players (
  key_hash text primary key,          -- sha-256 of the phone's secret code (the code itself is never stored)
  tag text not null unique,           -- the typed name, fixed forever once claimed
  created_at timestamptz not null default now()
);
create unique index players_tag_lower on players (lower(tag));

create table runs (                   -- each player's best run per board
  board text not null,
  key_hash text not null references players(key_hash),
  ms int not null,
  ticks int not null,
  replay jsonb not null,              -- the per-tick inputs, as submitted
  ghost jsonb not null,               -- the 10 Hz position track the server made while checking it (what the record ghost plays)
  created_at timestamptz not null default now(),
  primary key (board, key_hash)
);
create index runs_board_ms on runs (board, ms, created_at);

create table hits (                   -- rate limiting: one row per request to the function (hashed IP and player), kept a day
  who text not null,
  at timestamptz not null default now()
);
create index hits_who_at on hits (who, at);

alter table players enable row level security;
alter table runs enable row level security;
alter table hits enable row level security;
-- no policies: anon and authenticated roles can read or write none of these tables directly

create function board_top(b text, n int default 10)
returns table (rank bigint, tag text, ms int, at timestamptz)
language sql stable security definer set search_path = public as $$
  select row_number() over (order by r.ms, r.created_at), p.tag, r.ms, r.created_at
  from runs r join players p using (key_hash) where r.board = b
  order by r.ms, r.created_at limit least(greatest(n, 1), 50);
$$;

create function board_count(b text) returns bigint
language sql stable security definer set search_path = public as $$ select count(*) from runs where board = b; $$;

create function board_ghost(b text)   -- the record holder's track
returns table (tag text, ms int, ghost jsonb)
language sql stable security definer set search_path = public as $$
  select p.tag, r.ms, r.ghost from runs r join players p using (key_hash) where r.board = b order by r.ms, r.created_at limit 1;
$$;

create function board_rank_of(b text, t text)   -- a tag's place on a board
returns table (rank bigint, ms int, total bigint)
language sql stable security definer set search_path = public as $$
  with me as (select r.ms, r.created_at from runs r join players p using (key_hash) where r.board = b and lower(p.tag) = lower(t))
  select (select count(*) from runs r2, me where r2.board = b and (r2.ms < me.ms or (r2.ms = me.ms and r2.created_at < me.created_at))) + 1,
         me.ms, (select count(*) from runs where board = b) from me;
$$;

revoke all on function board_top, board_count, board_ghost, board_rank_of from public;
grant execute on function board_top, board_count, board_ghost, board_rank_of to anon, authenticated;
