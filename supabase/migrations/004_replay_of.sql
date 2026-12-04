-- A board entry's inputs (yaw, t, f as submitted) plus its ghost track: the camera in the leaderboard re-runs the inputs through the game's physics, so the replay is exact (rocket, lean, everything).
-- Imported runs have replay = null; the game then falls back to the 10 Hz track.
create function board_replay_of(b text, t text)
returns table (tag text, ms int, replay jsonb, ghost jsonb)
language sql stable security definer set search_path = public as $$
  select p.tag, r.ms, r.replay, r.ghost from runs r join players p using (key_hash) where r.board = b and lower(p.tag) = lower(t) limit 1;
$$;
revoke all on function board_replay_of from public;
grant execute on function board_replay_of to anon, authenticated;
