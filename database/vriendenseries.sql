-- Series van je vrienden. Draaien na series.sql. Voegt alleen toe: bestaande lijsten en functies blijven zoals ze zijn.
-- Geeft per vriend { serieId: [keuze, 0, seizoen, aflevering, sterren, hartje] }, alleen gezien en watchlist. Wat iemand niet wil zien en
-- wanneer iemand iets koos, gaat niet mee.
create function public.tb_friendseries(token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  return jsonb_build_object('f', (select coalesce(jsonb_object_agg(f.b, (
      select coalesce(jsonb_object_agg(e.key, case when e.value->>0 = 'seen' then jsonb_set(e.value, '{1}', '0') else '["watch", 0, 0, 0, 0, 0]' end), '{}')
      from jsonb_each(l.series) e where e.value->>0 in ('seen', 'watch'))), '{}')
    from app.friend f join app.list l on l.account = f.b where f.a = who));
end $$;
revoke execute on function public.tb_friendseries(text) from public, authenticated;
grant execute on function public.tb_friendseries(text) to anon;
