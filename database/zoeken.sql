-- Vrienden zoeken: wie is ingelogd ziet de namen van alle accounts en wordt met een tik vrienden, zonder bevestiging.
-- Draaien na letterboxd.sql.
create function public.tb_people(token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  return jsonb_build_object('people', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'n', x.name, 'lbn', x.lbn) order by x.key), '[]')
    from (select a.id, a.name, a.lbn, a.key from app.account a where a.id <> who order by a.key limit 1000) x));
end $$;

create function public.tb_add(token text, id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r app.account;
begin
  if who is null then return '{"error":"session"}'; end if;
  select * into r from app.account a where a.id = tb_add.id;
  if r.id is null then return '{"error":"gone"}'; end if;
  if r.id = who then return '{"error":"self"}'; end if;
  if (select count(*) from app.friend f where f.a in (who, r.id)) > 400 then return '{"error":"many"}'; end if;
  insert into app.friend (a, b) values (who, r.id), (r.id, who) on conflict do nothing;
  return jsonb_build_object('name', r.name);
end $$;
revoke execute on function public.tb_people(text), public.tb_add(text, uuid) from public, authenticated;
grant execute on function public.tb_people(text), public.tb_add(text, uuid) to anon;
