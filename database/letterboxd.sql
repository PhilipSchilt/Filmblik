-- Letterboxd-naam bij een account, zichtbaar voor vrienden. Draaien na accounts.sql.
alter table app.account add column lbn text check (lbn ~ '^[a-z0-9_]{2,30}$');

-- Leeg of null haalt de naam weg.
create function public.tb_letterboxd(token text, naam text default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); n text := nullif(lower(btrim(coalesce(naam, ''))), '');
begin
  if who is null then return '{"error":"session"}'; end if;
  if n !~ '^[a-z0-9_]{2,30}$' then return '{"error":"lbn"}'; end if;
  update app.account a set lbn = n where a.id = who;
  return jsonb_build_object('lbn', n);
end $$;
revoke execute on function public.tb_letterboxd(text, text) from public, authenticated;
grant execute on function public.tb_letterboxd(text, text) to anon;

create or replace function public.tb_load(token text, rev bigint default 0) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  select case when l.rev = tb_load.rev then jsonb_build_object('rev', l.rev) else jsonb_build_object('rev', l.rev, 'd', l.d, 'w', l.w, 'wt', l.wt, 'lb', l.lb, 'v', l.v) end
    into r from app.list l where l.account = who;
  return r || (select jsonb_build_object('name', a.name, 'invite', a.invite, 'lbn', a.lbn) from app.account a where a.id = who)
    || jsonb_build_object('friends', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.name, 'lbn', a.lbn, 's', l.s, 'w', l.wl)), '[]')
      from app.friend f join app.account a on a.id = f.b join app.list l on l.account = f.b where f.a = who));
end $$;
