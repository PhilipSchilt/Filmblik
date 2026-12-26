-- Accounts voor Tinderboxd. De tabellen staan in een schema dat niet via de API te bereiken is;
-- de website gebruikt alleen de functies tb_* onderaan. Wachtwoorden: bcrypt. Sessies: alleen de hash van het token.
create extension if not exists pgcrypto with schema extensions;
create schema app;
revoke all on schema app from public, anon, authenticated;

create table app.account (
  id uuid primary key default gen_random_uuid(),
  name text not null, key text not null unique, pw text not null,
  invite text not null unique, made timestamptz not null default now()
);
create table app.session (
  hash bytea primary key, account uuid not null references app.account on delete cascade, seen timestamptz not null default now()
);
create index on app.session (account);
-- d: {filmId: [keuze, tijd]}, w/wt: gewichten, lb: Letterboxd, v: vrienden via losse links, s/wl: bits voor vrienden.
create table app.list (
  account uuid primary key references app.account on delete cascade,
  rev bigint not null default 1, d jsonb not null default '{}', w jsonb, wt numeric not null default 0,
  lb jsonb, v jsonb, s text not null default '', wl text not null default '', at timestamptz not null default now()
);
create table app.friend (
  a uuid not null references app.account on delete cascade, b uuid not null references app.account on delete cascade,
  primary key (a, b), check (a <> b)
);
create index on app.friend (b);
create table app.attempt (key text not null, at timestamptz not null default now());
create index on app.attempt (key, at);
alter table app.account enable row level security;
alter table app.session enable row level security;
alter table app.list enable row level security;
alter table app.friend enable row level security;
alter table app.attempt enable row level security;

create function app.code(n int) returns text language sql volatile set search_path = '' as
$$ select encode(extensions.gen_random_bytes(n), 'hex') $$;
create function app.clean(t text) returns text language sql immutable set search_path = '' as
$$ select btrim(regexp_replace(normalize(coalesce(t, ''), NFC), '\s+', ' ', 'g')) $$;
create function app.who(t text) returns uuid language plpgsql volatile set search_path = '' as $$
declare r app.session;
begin
  select * into r from app.session where hash = sha256(convert_to(coalesce(t, ''), 'UTF8')) and seen > now() - interval '400 days';
  if r.seen < now() - interval '1 day' then update app.session set seen = now() where hash = r.hash; end if;
  return r.account;
end $$;
create function app.enter(who uuid) returns jsonb language plpgsql volatile set search_path = '' as $$
declare t text := app.code(32);
begin
  insert into app.session (hash, account) values (sha256(convert_to(t, 'UTF8')), who);
  return (select jsonb_build_object('token', t, 'name', name, 'invite', invite) from app.account where id = who);
end $$;
-- Te vaak geprobeerd? Zo niet, tel deze poging mee.
create function app.busy(k text, most int, span interval) returns boolean language plpgsql volatile set search_path = '' as $$
begin
  delete from app.attempt where at < now() - interval '1 day';
  if (select count(*) from app.attempt where key = k and at > now() - span) >= most then return true; end if;
  insert into app.attempt (key) values (k);
  return false;
end $$;

create function public.tb_signup(name text, pw text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare n text := app.clean(name); who uuid;
begin
  if length(n) not between 2 and 24 or n ~ '[[:cntrl:]<>]' then return '{"error":"name"}'; end if;
  if length(coalesce(pw, '')) < 6 or octet_length(pw) > 72 then return '{"error":"password"}'; end if;
  if exists (select 1 from app.account a where a.key = lower(n)) then return '{"error":"taken"}'; end if;
  if app.busy('+new', 100, interval '1 hour') then return '{"error":"busy"}'; end if;
  insert into app.account (name, key, pw, invite) values (n, lower(n), extensions.crypt(pw, extensions.gen_salt('bf', 10)), app.code(8))
    on conflict (key) do nothing returning id into who;
  if who is null then return '{"error":"taken"}'; end if;
  insert into app.list (account) values (who);
  return app.enter(who);
end $$;

create function public.tb_login(name text, pw text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := left(lower(app.clean(name)), 24); r app.account;
begin
  if app.busy('in:' || k, 10, interval '15 minutes') then return '{"error":"busy"}'; end if;
  select * into r from app.account a where a.key = k;
  if r.id is null or r.pw <> extensions.crypt(coalesce(pw, ''), r.pw) then return '{"error":"wrong"}'; end if;
  delete from app.attempt where key = 'in:' || k;
  return app.enter(r.id);
end $$;

create function public.tb_logout(token text) returns void language sql volatile security definer set search_path = '' as
$$ delete from app.session where hash = sha256(convert_to(token, 'UTF8')) $$;

create function public.tb_delete(token text, pw text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r app.account;
begin
  select * into r from app.account where id = app.who(token);
  if r.id is null then return '{"error":"session"}'; end if;
  if app.busy('in:' || r.key, 10, interval '15 minutes') then return '{"error":"busy"}'; end if;
  if r.pw <> extensions.crypt(coalesce(pw, ''), r.pw) then return '{"error":"wrong"}'; end if;
  delete from app.account where id = r.id;
  return '{"ok":true}';
end $$;

-- Per film wint de nieuwste keuze, zodat toestellen elkaar niet overschrijven. Alleen wat meegestuurd is, verandert.
create function public.tb_save(token text, d jsonb default null, w jsonb default null, wt numeric default 0, lb jsonb default null, v jsonb default null, s text default null, wl text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); o app.list; fresh jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  if coalesce(length(d::text), 0) > 600000 or coalesce(length(w::text), 0) > 5000 or coalesce(length(lb::text), 0) > 200000 or coalesce(length(v::text), 0) > 400000
    or coalesce(s, '') !~ '^[\w-]*$' or coalesce(wl, '') !~ '^[\w-]*$' or length(s) > 4000 or length(wl) > 4000
    or (d is not null and jsonb_typeof(d) <> 'object') then return '{"error":"data"}'; end if;
  select * into o from app.list l where l.account = who for update;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}') into fresh from jsonb_each(coalesce(d, '{}')) e
    where e.key ~ '^\d{1,9}$' and jsonb_typeof(e.value) = 'array' and jsonb_array_length(e.value) = 2
      and e.value->>0 in ('seen', 'watch', 'no', 'skip', '') and jsonb_typeof(e.value->1) = 'number'
      and (o.d->e.key is null or (o.d->e.key->>1)::numeric < (e.value->>1)::numeric);
  if length((o.d || fresh)::text) > 900000 then return '{"error":"data"}'; end if;
  update app.list l set rev = l.rev + 1, at = now(), d = l.d || fresh,
    w = case when tb_save.w is not null and tb_save.wt > l.wt then tb_save.w else l.w end,
    wt = greatest(l.wt, coalesce(case when tb_save.w is not null then tb_save.wt end, 0)),
    lb = case when tb_save.lb is not null and coalesce((tb_save.lb->>'t')::numeric, 0) > coalesce((l.lb->>'t')::numeric, 0) then tb_save.lb else l.lb end,
    v = coalesce(tb_save.v, l.v), s = coalesce(tb_save.s, l.s), wl = coalesce(tb_save.wl, l.wl)
  where l.account = who;
  return '{"ok":true}';
end $$;

create function public.tb_load(token text, rev bigint default 0) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r jsonb;
begin
  if who is null then return '{"error":"session"}'; end if;
  select case when l.rev = tb_load.rev then jsonb_build_object('rev', l.rev) else jsonb_build_object('rev', l.rev, 'd', l.d, 'w', l.w, 'wt', l.wt, 'lb', l.lb, 'v', l.v) end
    into r from app.list l where l.account = who;
  return r || (select jsonb_build_object('name', a.name, 'invite', a.invite) from app.account a where a.id = who)
    || jsonb_build_object('friends', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.name, 's', l.s, 'w', l.wl)), '[]')
      from app.friend f join app.account a on a.id = f.b join app.list l on l.account = f.b where f.a = who));
end $$;

create function public.tb_invite(code text) returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce((select jsonb_build_object('name', a.name) from app.account a where a.invite = code), '{"error":"invite"}') $$;

-- Wie zijn link stuurt, geeft daarmee toestemming. Daarom zijn beiden meteen vrienden.
create function public.tb_befriend(token text, code text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r app.account;
begin
  if who is null then return '{"error":"session"}'; end if;
  select * into r from app.account a where a.invite = code;
  if r.id is null then return '{"error":"invite"}'; end if;
  if r.id = who then return '{"error":"self"}'; end if;
  if (select count(*) from app.friend where a in (who, r.id)) > 400 then return '{"error":"busy"}'; end if;
  insert into app.friend (a, b) values (who, r.id), (r.id, who) on conflict do nothing;
  return jsonb_build_object('name', r.name);
end $$;

-- De eigen link vervalt, zodat iemand die je verwijdert niet met de oude link terug kan komen.
create function public.tb_unfriend(token text, id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); code text := app.code(8);
begin
  if who is null then return '{"error":"session"}'; end if;
  delete from app.friend f where (f.a = who and f.b = tb_unfriend.id) or (f.b = who and f.a = tb_unfriend.id);
  update app.account a set invite = code where a.id = who;
  return jsonb_build_object('invite', code);
end $$;

revoke execute on all functions in schema app from public;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'tb\_%' loop
    execute format('revoke execute on function %s from public, authenticated', f);
    execute format('grant execute on function %s to anon', f);
  end loop;
end $$;
