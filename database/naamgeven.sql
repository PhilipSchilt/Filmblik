-- De maker kan de gebruikersnaam van een ander wijzigen. Draaien na vriendenvan.sql. Voegt alleen toe.
-- Alleen gn verandert. key blijft, zodat diegene nog kan inloggen met de naam van eerst en niemand die naam intussen overneemt.
create function public.tb_setname(token text, id uuid, gn text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare g text := lower(ltrim(btrim(coalesce(tb_setname.gn, '')), '@'));
begin
  if not app.beheerder(token) then return '{"error":"beheer"}'; end if;
  if g !~ '^[a-z0-9_]{2,20}$' then return '{"error":"gn"}'; end if;
  perform pg_advisory_xact_lock(hashtext('tb_gn'));
  if not app.vrij(g, tb_setname.id) then return jsonb_build_object('error', 'taken', 'tip', app.voorstel(g, tb_setname.id)); end if;
  update app.account a set gn = g where a.id = tb_setname.id;
  if not found then return '{"error":"gone"}'; end if;
  return jsonb_build_object('gn', g);
end $$;
revoke execute on function public.tb_setname(text, uuid, text) from public, authenticated;
grant execute on function public.tb_setname(text, uuid, text) to anon;
