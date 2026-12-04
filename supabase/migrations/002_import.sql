-- Imported bests: times saved on a phone before the leaderboard existed (no input replay, so the server cannot check them).
-- Only players marked trusted (by hand: update players set trusted = true where tag = '...') may import. src = 'replay' (checked) or 'import'.
alter table players add column trusted boolean not null default false;
alter table runs add column src text not null default 'replay';
alter table runs alter column replay drop not null;
