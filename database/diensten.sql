-- Je streamingdiensten bij een account. Draaien na vriendenseries.sql. Voegt alleen toe: bestaande accounts blijven zoals ze zijn.
-- diensten: {"k": [TMDB-nummers], "t": tijd van je keuze}. Vrienden krijgen dit niet te zien. Leeg = nog nooit gekozen.
alter table app.account add column diensten jsonb;

-- Stuurt je keuze en krijgt de nieuwste terug, die van hier of die van een ander toestel.
create function public.tb_services(token text, o jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  if tb_services.o is null or tb_services.o::text !~ '^\{"k": \[(\d{1,6}(, \d{1,6}){0,59})?\], "t": \d{1,16}\}$' then return '{"error":"data"}'; end if;
  select a.diensten into r from app.account a where a.id = who for update;
  if (tb_services.o->>'t')::numeric > coalesce((r->>'t')::numeric, 0) then
    r := tb_services.o;
    update app.account a set diensten = r where a.id = who;
  end if;
  return coalesce(r, '{"k": [], "t": 0}');
end $$;
revoke execute on function public.tb_services(text, jsonb) from public, authenticated;
grant execute on function public.tb_services(text, jsonb) to anon;
