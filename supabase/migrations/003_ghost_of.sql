-- Any board entry's ghost track (tap a time in the leaderboard to race that run).
create function board_ghost_of(b text, t text)
returns table (tag text, ms int, ghost jsonb)
language sql stable security definer set search_path = public as $$
  select p.tag, r.ms, r.ghost from runs r join players p using (key_hash) where r.board = b and lower(p.tag) = lower(t) limit 1;
$$;
revoke all on function board_ghost_of from public;
grant execute on function board_ghost_of to anon, authenticated;
