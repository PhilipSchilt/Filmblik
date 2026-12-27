-- Profielfoto bij een account, zichtbaar voor anderen. Draaien na sterren.sql. Voegt alleen toe: bestaande accounts blijven zoals ze zijn.
-- av: de sleutel van een plaatje uit gezichten.json. Leeg = nog niets gekozen; de website toont dan een vast plaatje bij de naam.
alter table app.account add column av text check (av ~ '^[a-z]{2,20}$');

create function public.tb_avatar(token text, av text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  if coalesce(tb_avatar.av, '') !~ '^[a-z]{2,20}$' then return '{"error":"data"}'; end if;
  update app.account a set av = tb_avatar.av where a.id = who;
  return jsonb_build_object('av', tb_avatar.av);
end $$;
revoke execute on function public.tb_avatar(text, text) from public, authenticated;
grant execute on function public.tb_avatar(text, text) to anon;

-- Gelijk aan sterren.sql met av erbij, van jezelf en per vriend.
create or replace function public.tb_load(token text, rev bigint default 0) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  select case when l.rev = tb_load.rev then jsonb_build_object('rev', l.rev) else jsonb_build_object('rev', l.rev, 'd', l.d, 'w', l.w, 'wt', l.wt, 'lb', l.lb, 'v', l.v, 'r', l.r, 'z', l.z) end
    into r from app.list l where l.account = who;
  return r || (select jsonb_build_object('name', a.name, 'invite', a.invite, 'lbn', a.lbn, 'av', a.av) from app.account a where a.id = who)
    || jsonb_build_object('friends', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.name, 'lbn', a.lbn, 'av', a.av, 's', l.s, 'w', l.wl, 'z', l.z)), '[]')
      from app.friend f join app.account a on a.id = f.b join app.list l on l.account = f.b where f.a = who));
end $$;

-- Gelijk aan zoeken.sql met av erbij.
create or replace function public.tb_people(token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  return jsonb_build_object('people', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'n', x.name, 'lbn', x.lbn, 'av', x.av) order by x.key), '[]')
    from (select a.id, a.name, a.lbn, a.av, a.key from app.account a where a.id <> who order by a.key limit 1000) x));
end $$;
