-- Wachtwoord vergeten. Draaien na tips.sql. Voegt alleen toe: bestaande lijsten en functies blijven zoals ze zijn.
-- Er zijn geen e-mailadressen. Daarom gaat een aanvraag naar de beheerder, die de persoon zelf een link stuurt. Die werkt één keer, 24 uur lang.
-- Beheerder aanwijzen, met de hand: update app.account set beheer = true where key = '…';
alter table app.account add column beheer boolean not null default false;
-- Eén rij per account. hash: alleen de hash van de code in de link, leeg zolang er nog geen link is.
create table app.reset (
  account uuid primary key references app.account on delete cascade,
  at timestamptz not null default now(), hash bytea unique, made timestamptz
);
alter table app.reset enable row level security;
revoke all on app.reset from public, anon, authenticated;

-- Welk account hoort bij deze code? Leeg als de link gebruikt, vervangen of verlopen is.
create function app.resetter(code text) returns uuid language sql stable set search_path = '' as
$$ select r.account from app.reset r where r.hash = sha256(convert_to(coalesce(code, ''), 'UTF8')) and r.made > now() - interval '24 hours' $$;
create function app.beheerder(token text) returns boolean language sql volatile set search_path = '' as
$$ select coalesce((select a.beheer from app.account a where a.id = app.who(token)), false) $$;
revoke execute on function app.resetter(text), app.beheerder(text) from public;

-- Dat een naam niet bestaat mag je zien: bij een account maken zie je ook of hij bezet is.
create function public.tb_forgot(name text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := left(lower(app.clean(name)), 24); who uuid;
begin
  if app.busy('+forgot', 100, interval '1 hour') then return '{"error":"busy"}'; end if;
  select a.id into who from app.account a where a.key = k;
  if who is null then return '{"error":"nobody"}'; end if;
  insert into app.reset (account) values (who) on conflict (account) do update set at = now();
  return jsonb_build_object('ok', true, 'wie', (select a.name from app.account a where a.beheer order by a.made limit 1));
end $$;

-- Alleen voor de beheerder: wie vroeg om een nieuw wachtwoord? Anderen krijgen beheer = false.
create function public.tb_requests(token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if not app.beheerder(token) then return '{"beheer":false}'; end if;
  return jsonb_build_object('beheer', true, 'r', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.name, 'link', r.made is not null) order by r.at desc), '[]')
    from app.reset r join app.account a on a.id = r.account where r.at > now() - interval '14 days'));
end $$;

-- Een nieuwe link maakt de vorige ongeldig.
create function public.tb_resetlink(token text, id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare c text := app.code(16);
begin
  if not app.beheerder(token) then return '{"error":"beheer"}'; end if;
  update app.reset r set hash = sha256(convert_to(c, 'UTF8')), made = now() where r.account = tb_resetlink.id;
  if not found then return '{"error":"gone"}'; end if;
  return jsonb_build_object('code', c);
end $$;

create function public.tb_resetdrop(token text, id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if not app.beheerder(token) then return '{"error":"beheer"}'; end if;
  delete from app.reset r where r.account = tb_resetdrop.id;
  return '{"ok":true}';
end $$;

create function public.tb_resetname(code text) returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce((select jsonb_build_object('name', a.name) from app.account a where a.id = app.resetter(code)), '{"error":"reset"}') $$;

-- De code is lang genoeg om niet te raden. Hierna ben je meteen ingelogd; je andere toestellen blijven dat ook, net als bij wijzigen.
create function public.tb_reset(code text, pw text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid;
begin
  if length(coalesce(pw, '')) < 6 or octet_length(pw) > 72 then return '{"error":"password"}'; end if;
  delete from app.reset r where r.account = app.resetter(code) and r.hash = sha256(convert_to(code, 'UTF8')) returning r.account into who;
  if who is null then return '{"error":"reset"}'; end if;
  update app.account a set pw = extensions.crypt(tb_reset.pw, extensions.gen_salt('bf', 10)) where a.id = who;
  delete from app.attempt t where t.key = 'in:' || (select a.key from app.account a where a.id = who);
  return app.enter(who);
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('tb_forgot', 'tb_requests', 'tb_resetlink', 'tb_resetdrop', 'tb_resetname', 'tb_reset') loop
    execute format('revoke execute on function %s from public, authenticated', f);
    execute format('grant execute on function %s to anon', f);
  end loop;
end $$;
