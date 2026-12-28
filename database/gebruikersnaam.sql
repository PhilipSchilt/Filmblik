-- Gebruikersnamen (@naam). Draaien na vergeten.sql. Lijsten, vrienden en wachtwoorden blijven zoals ze zijn; elk bestaand account krijgt een gebruikersnaam.
-- gn is uniek, de voornaam (name) sinds dit bestand niet meer: er kunnen dus twee Anna's zijn.
-- key: waarmee je inlogt. Bij nieuwe accounts gelijk aan gn. Bij oude accounts nog de voornaam van toen, tot je je gebruikersnaam wijzigt.
begin;
alter table app.account add column gn text unique check (gn ~ '^[a-z0-9_]{2,20}$');

-- Voornaam naar gebruikersnaam: 'José Maria' wordt jose_maria.
create function app.slug(t text) returns text language sql immutable set search_path = '' as $$
  select btrim(left(btrim(regexp_replace(translate(lower(regexp_replace(normalize(coalesce(t, ''), NFD), '[\u0300-\u036f]', '', 'g')), 'øłđıßæ', 'oldisa'), '[^a-z0-9_]+', '_', 'g'), '_'), 20), '_') $$;
-- Vrij voor dit account (null = nieuw account)? Ook de inlognaam van een ander telt als bezet.
create function app.vrij(g text, who uuid default null) returns boolean language sql stable set search_path = '' as $$
  select g not in ('admin', 'beheer', 'beheerder', 'filmblik', 'tinderboxd', 'support', 'help', 'letterboxd')
    and not exists (select 1 from app.account a where (a.gn = g or a.key = g) and a.id is distinct from who) $$;
-- De eerste vrije: anna, anders anna2, anna3 enzovoort.
create function app.voorstel(t text, who uuid default null) returns text language plpgsql stable set search_path = '' as $$
declare base text := app.slug(t); c text; n int := 1;
begin
  if length(base) < 2 then base := 'film' || base; end if;
  c := base;
  while not app.vrij(c, who) loop n := n + 1; c := left(base, 20 - length(n::text)) || n; end loop;
  return c;
end $$;
-- Welk account hoort bij wat iemand bij inloggen typt? Gebruikersnaam, met of zonder @, of de voornaam van een oud account.
create function app.vind(t text) returns app.account language plpgsql stable set search_path = '' as $$
declare k text := left(lower(ltrim(app.clean(t), '@')), 24); r app.account;
begin
  select * into r from app.account a where a.key = k or a.gn = k;
  if r.id is null then select * into r from app.account a where a.gn = app.slug(k); end if;
  return r;
end $$;
revoke execute on function app.slug(text), app.vrij(text, uuid), app.voorstel(text, uuid), app.vind(text) from public;

do $$ declare r record; begin
  for r in select id, name from app.account order by made, id loop
    update app.account a set gn = app.voorstel(r.name, r.id) where a.id = r.id;
  end loop;
end $$;
alter table app.account alter column gn set not null;

-- Gelijk aan accounts.sql met gn erbij.
create or replace function app.enter(who uuid) returns jsonb language plpgsql volatile set search_path = '' as $$
declare t text := app.code(32);
begin
  insert into app.session (hash, account) values (sha256(convert_to(t, 'UTF8')), who);
  return (select jsonb_build_object('token', t, 'name', name, 'gn', gn, 'invite', invite) from app.account where id = who);
end $$;

-- Met gn: is deze vrij? Zonder gn: een voorstel bij een voornaam.
create function public.tb_handle(name text default null, gn text default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare g text := lower(ltrim(btrim(coalesce(tb_handle.gn, '')), '@'));
begin
  if g = '' then return jsonb_build_object('gn', app.voorstel(left(tb_handle.name, 100))); end if;
  if g !~ '^[a-z0-9_]{2,20}$' then return '{"error":"gn"}'; end if;
  if not app.vrij(g) then return jsonb_build_object('error', 'taken', 'tip', app.voorstel(g)); end if;
  return jsonb_build_object('gn', g);
end $$;

-- Profiel maken. Zonder gn kiest de server er een bij de voornaam.
create function public.tb_join(name text, pw text, gn text default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare n text := app.clean(tb_join.name); g text := lower(ltrim(btrim(coalesce(tb_join.gn, '')), '@')); who uuid;
begin
  if length(n) not between 2 and 24 or n ~ '[[:cntrl:]<>]' then return '{"error":"name"}'; end if;
  if g <> '' and g !~ '^[a-z0-9_]{2,20}$' then return '{"error":"gn"}'; end if;
  if length(coalesce(pw, '')) < 6 or octet_length(pw) > 72 then return '{"error":"password"}'; end if;
  -- Eén tegelijk, zodat twee mensen niet dezelfde naam krijgen.
  perform pg_advisory_xact_lock(hashtext('tb_gn'));
  if g = '' then g := app.voorstel(n); elsif not app.vrij(g) then return jsonb_build_object('error', 'taken', 'tip', app.voorstel(g)); end if;
  if app.busy('+new', 100, interval '1 hour') then return '{"error":"busy"}'; end if;
  insert into app.account (name, key, gn, pw, invite) values (n, g, g, extensions.crypt(pw, extensions.gen_salt('bf', 10)), app.code(8)) returning id into who;
  insert into app.list (account) values (who);
  return app.enter(who);
end $$;

-- Voor wie de vorige versie van de website nog open heeft. Daar ziet niemand zijn gebruikersnaam, dus een bezette voornaam blijft daar bezet.
create or replace function public.tb_signup(name text, pw text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if (app.vind(tb_signup.name)).id is not null then return '{"error":"taken"}'; end if;
  return public.tb_join(tb_signup.name, tb_signup.pw);
end $$;

create or replace function public.tb_login(name text, pw text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r app.account := app.vind(tb_login.name); k text := coalesce(r.key, left(lower(app.clean(tb_login.name)), 24));
begin
  if app.busy('in:' || k, 10, interval '15 minutes') then return '{"error":"busy"}'; end if;
  if r.id is null or r.pw <> extensions.crypt(coalesce(pw, ''), r.pw) then return '{"error":"wrong"}'; end if;
  delete from app.attempt where key = 'in:' || k;
  return app.enter(r.id);
end $$;

-- Wijzigen. Daarna log je in met de nieuwe naam; de oude komt vrij.
create function public.tb_username(token text, gn text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); g text := lower(ltrim(btrim(coalesce(tb_username.gn, '')), '@'));
begin
  if who is null then return '{"error":"session"}'; end if;
  if g !~ '^[a-z0-9_]{2,20}$' then return '{"error":"gn"}'; end if;
  perform pg_advisory_xact_lock(hashtext('tb_gn'));
  if not app.vrij(g, who) then return jsonb_build_object('error', 'taken', 'tip', app.voorstel(g, who)); end if;
  if app.busy('gn:' || who, 10, interval '1 day') then return '{"error":"gnbusy"}'; end if;
  update app.account a set gn = g, key = g where a.id = who;
  return jsonb_build_object('gn', g);
end $$;

-- Gelijk aan profielfoto.sql met gn erbij, van jezelf en per vriend.
create or replace function public.tb_load(token text, rev bigint default 0) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  select case when l.rev = tb_load.rev then jsonb_build_object('rev', l.rev) else jsonb_build_object('rev', l.rev, 'd', l.d, 'w', l.w, 'wt', l.wt, 'lb', l.lb, 'v', l.v, 'r', l.r, 'z', l.z) end
    into r from app.list l where l.account = who;
  return r || (select jsonb_build_object('name', a.name, 'gn', a.gn, 'invite', a.invite, 'lbn', a.lbn, 'av', a.av) from app.account a where a.id = who)
    || jsonb_build_object('friends', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.name, 'gn', a.gn, 'lbn', a.lbn, 'av', a.av, 's', l.s, 'w', l.wl, 'z', l.z)), '[]')
      from app.friend f join app.account a on a.id = f.b join app.list l on l.account = f.b where f.a = who));
end $$;

-- Gelijk aan profielfoto.sql met gn erbij.
create or replace function public.tb_people(token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  return jsonb_build_object('people', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'n', x.name, 'gn', x.gn, 'lbn', x.lbn, 'av', x.av) order by lower(x.name), x.gn), '[]')
    from (select a.id, a.name, a.gn, a.lbn, a.av from app.account a where a.id <> who order by lower(a.name), a.gn limit 1000) x));
end $$;

-- Gelijk aan vergeten.sql, maar op gebruikersnaam (of de voornaam van een oud account), en met gn erbij omdat voornamen dubbel kunnen zijn.
create or replace function public.tb_forgot(name text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := (app.vind(tb_forgot.name)).id;
begin
  if app.busy('+forgot', 100, interval '1 hour') then return '{"error":"busy"}'; end if;
  if who is null then return '{"error":"nobody"}'; end if;
  insert into app.reset (account) values (who) on conflict (account) do update set at = now();
  return jsonb_build_object('ok', true, 'wie', (select a.name from app.account a where a.beheer order by a.made limit 1));
end $$;
create or replace function public.tb_requests(token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if not app.beheerder(token) then return '{"beheer":false}'; end if;
  return jsonb_build_object('beheer', true, 'r', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.name, 'gn', a.gn, 'link', r.made is not null) order by r.at desc), '[]')
    from app.reset r join app.account a on a.id = r.account where r.at > now() - interval '14 days'));
end $$;
create or replace function public.tb_resetname(code text) returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce((select jsonb_build_object('name', a.name, 'gn', a.gn) from app.account a where a.id = app.resetter(code)), '{"error":"reset"}') $$;

revoke execute on function public.tb_handle(text, text), public.tb_join(text, text, text), public.tb_username(text, text) from public, authenticated;
grant execute on function public.tb_handle(text, text), public.tb_join(text, text, text), public.tb_username(text, text) to anon;
commit;
