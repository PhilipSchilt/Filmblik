-- Films en series tippen aan vrienden. Draaien na diensten.sql. Voegt alleen toe: bestaande tabellen en functies blijven zoals ze zijn.
-- Een tip hoort bij de vriendschap: wie iemand verwijdert, is ook de tips tussen hen kwijt. soort: f = film, s = serie (TMDB-nummers overlappen).
create table app.tip (
  van uuid not null, naar uuid not null, soort text not null check (soort in ('f', 's')), item int not null check (item between 1 and 999999999),
  at timestamptz not null default now(),
  primary key (van, naar, soort, item), foreign key (van, naar) references app.friend (a, b) on delete cascade
);
create index on app.tip (naar);
alter table app.tip enable row level security;
revoke all on app.tip from public, anon, authenticated;

-- Geef een tip, of neem hem terug (aan = false).
create function public.tb_tip(token text, naar uuid, soort text, item int, aan boolean default true) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  if coalesce(tb_tip.soort, '') not in ('f', 's') or coalesce(tb_tip.item, 0) not between 1 and 999999999 then return '{"error":"data"}'; end if;
  if not coalesce(tb_tip.aan, false) then
    delete from app.tip t where t.van = who and t.naar = tb_tip.naar and t.soort = tb_tip.soort and t.item = tb_tip.item;
    return '{"ok":true}';
  end if;
  -- Vastgehouden tot de tip er staat, zodat ontvrienden er niet tussendoor kan.
  perform 1 from app.friend f where f.a = who and f.b = tb_tip.naar for key share;
  if not found then return '{"error":"friend"}'; end if;
  if app.busy('tip:' || who, 120, interval '1 hour') then return '{"error":"tips"}'; end if;
  if (select count(*) from app.tip t where t.van = who and t.naar = tb_tip.naar) >= 500 then return '{"error":"tips"}'; end if;
  insert into app.tip (van, naar, soort, item) values (who, tb_tip.naar, tb_tip.soort, tb_tip.item) on conflict do nothing;
  return '{"ok":true}';
end $$;

-- in: tips die je kreeg [van, soort, item, tijd], uit: tips die je gaf [naar, soort, item]. Nieuwste eerst.
create function public.tb_tips(token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  return jsonb_build_object(
    'in', (select coalesce(jsonb_agg(jsonb_build_array(x.van, x.soort, x.item, floor(extract(epoch from x.at) * 1000)::bigint) order by x.at desc), '[]')
      from (select * from app.tip t where t.naar = who order by t.at desc limit 1000) x),
    'uit', (select coalesce(jsonb_agg(jsonb_build_array(x.naar, x.soort, x.item) order by x.at desc), '[]')
      from (select * from app.tip t where t.van = who order by t.at desc limit 5000) x));
end $$;
revoke execute on function public.tb_tip(text, uuid, text, int, boolean), public.tb_tips(text) from public, authenticated;
grant execute on function public.tb_tip(text, uuid, text, int, boolean), public.tb_tips(text) to anon;
