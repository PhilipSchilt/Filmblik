-- Series bij een account. Draaien na profielfoto.sql. Voegt alleen toe: bestaande lijsten blijven zoals ze zijn.
-- series: {serieId: [keuze, tijd, seizoen, aflevering, sterren, hartje]}, zie gezien-mobiel/series.js. Wat vrienden ervan zien: vriendenseries.sql.
alter table app.list add column series jsonb not null default '{}';

-- Stuurt je hele lijst en krijgt de samengevoegde lijst terug. Per serie wint de nieuwste keuze.
create function public.tb_series(token text, r jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); o jsonb; fresh jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  if coalesce(jsonb_typeof(tb_series.r), '') <> 'object' or length(tb_series.r::text) > 200000 then return '{"error":"data"}'; end if;
  select l.series into o from app.list l where l.account = who for update;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}') into fresh from jsonb_each(tb_series.r) e
    where e.key ~ '^\d{1,9}$' and e.value::text ~ '^\["(seen|watch|no|skip|)", \d{1,16}, \d{1,4}, \d{1,5}, ([0-4](\.5)?|5), [01]\]$'
      and (o->e.key is null or (o->e.key->>1)::numeric < (e.value->>1)::numeric);
  if length((o || fresh)::text) > 300000 then return '{"error":"data"}'; end if;
  if fresh <> '{}' then update app.list l set series = l.series || fresh, at = now() where l.account = who; end if;
  return jsonb_build_object('r', o || fresh);
end $$;
revoke execute on function public.tb_series(text, jsonb) from public, authenticated;
grant execute on function public.tb_series(text, jsonb) to anon;
