-- Sector bests (2026-12-04): each player's fastest time per sector per board, from every checked finish (PB or not). Purple in the game = faster than the fastest of everyone.
create table sector_best (
  board text not null,
  s smallint not null check (s between 0 and 2),
  key_hash text not null references players(key_hash),
  cs int not null check (cs > 0),
  src text not null default 'replay',
  created_at timestamptz not null default now(),
  primary key (board, s, key_hash)
);
alter table sector_best enable row level security;
create function board_sectors(b text)
returns table (s smallint, cs int, tag text)
language sql stable security definer set search_path = public as $$
  select distinct on (x.s) x.s, x.cs, p.tag from sector_best x join players p using (key_hash) where x.board = b order by x.s, x.cs, x.created_at;
$$;
revoke all on function board_sectors from public;
grant execute on function board_sectors to anon, authenticated;
