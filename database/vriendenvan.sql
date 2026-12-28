-- De vrienden van een vriend. Draaien na verzoeken.sql. Voegt alleen toe: bestaande tabellen en functies blijven zoals ze zijn.
-- Alleen voor wie zelf met diegene bevriend is, en jijzelf staat er niet bij. Per persoon hetzelfde als in tb_people.
create function public.tb_friendsof(token text, id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  if not exists (select 1 from app.friend f where f.a = who and f.b = tb_friendsof.id) then return '{"error":"friend"}'; end if;
  return jsonb_build_object('people', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.name, 'gn', a.gn, 'lbn', a.lbn, 'av', a.av) order by a.key), '[]')
    from app.friend f join app.account a on a.id = f.b where f.a = tb_friendsof.id and f.b <> who));
end $$;
revoke execute on function public.tb_friendsof(text, uuid) from public, authenticated;
grant execute on function public.tb_friendsof(text, uuid) to anon;
