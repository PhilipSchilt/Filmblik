-- Sterren en hartjes bij een account. Draaien na wachtwoord.sql. Voegt alleen toe: bestaande lijsten blijven zoals ze zijn.
-- r: {filmId: [sterren, tijd, hartje]}, sterren 0 tot en met 5 in halven, hartje 0 of 1.
-- z: wat vrienden zien, één teken per film op volgorde van films.json (zie packRates in index.html).
alter table app.list add column r jsonb not null default '{}', add column z text not null default '';

-- Per film wint de nieuwste, net als bij tb_save.
create function public.tb_rate(token text, r jsonb, z text default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); o jsonb; fresh jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  if coalesce(jsonb_typeof(tb_rate.r), '') <> 'object' or length(tb_rate.r::text) > 400000
    or coalesce(tb_rate.z, '') !~ '^[A-Za-z0-9_-]*$' or length(tb_rate.z) > 20000 then return '{"error":"data"}'; end if;
  select l.r into o from app.list l where l.account = who for update;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}') into fresh from jsonb_each(tb_rate.r) e
    where e.key ~ '^\d{1,9}$' and e.value::text ~ '^\[([0-4](\.5)?|5), \d{1,16}, [01]\]$'
      and (o->e.key is null or (o->e.key->>1)::numeric < (e.value->>1)::numeric);
  if length((o || fresh)::text) > 600000 then return '{"error":"data"}'; end if;
  update app.list l set rev = l.rev + 1, at = now(), r = l.r || fresh, z = coalesce(tb_rate.z, l.z) where l.account = who;
  return '{"ok":true}';
end $$;
revoke execute on function public.tb_rate(text, jsonb, text) from public, authenticated;
grant execute on function public.tb_rate(text, jsonb, text) to anon;

-- Gelijk aan letterboxd.sql met r en z erbij, en z per vriend.
create or replace function public.tb_load(token text, rev bigint default 0) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  select case when l.rev = tb_load.rev then jsonb_build_object('rev', l.rev) else jsonb_build_object('rev', l.rev, 'd', l.d, 'w', l.w, 'wt', l.wt, 'lb', l.lb, 'v', l.v, 'r', l.r, 'z', l.z) end
    into r from app.list l where l.account = who;
  return r || (select jsonb_build_object('name', a.name, 'invite', a.invite, 'lbn', a.lbn) from app.account a where a.id = who)
    || jsonb_build_object('friends', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.name, 'lbn', a.lbn, 's', l.s, 'w', l.wl, 'z', l.z)), '[]')
      from app.friend f join app.account a on a.id = f.b join app.list l on l.account = f.b where f.a = who));
end $$;
