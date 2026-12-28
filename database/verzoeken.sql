-- Vriendschapsverzoeken. Draaien na gebruikersnaam.sql. Bestaande vriendschappen blijven zoals ze zijn.
-- Wie via zoeken iemand toevoegt, stuurt een verzoek. Alleen de maker van de app (app.account.beheer, zie vergeten.sql) wordt zonder verzoek vrienden.
-- Een persoonlijke link (tb_befriend) maakt nog steeds meteen vrienden: wie zijn link stuurt, geeft daarmee toestemming.
begin;
-- nee: geweigerd. De rij blijft dan staan, zodat diegene het niet te zien krijgt en niet opnieuw kan vragen.
create table app.verzoek (
  van uuid not null references app.account on delete cascade, naar uuid not null references app.account on delete cascade,
  at timestamptz not null default now(), nee boolean not null default false,
  primary key (van, naar), check (van <> naar)
);
create index on app.verzoek (naar);
alter table app.verzoek enable row level security;
revoke all on app.verzoek from public, anon, authenticated;

-- Hoe twee mensen ook vrienden worden: open verzoeken tussen hen zijn dan klaar.
create function app.verzoekklaar() returns trigger language plpgsql set search_path = '' as $$
begin
  delete from app.verzoek v where v.van in (new.a, new.b) and v.naar in (new.a, new.b);
  return null;
end $$;
revoke execute on function app.verzoekklaar() from public;
create trigger verzoekklaar after insert on app.friend for each row execute function app.verzoekklaar();

-- Meteen vrienden: {name}. Verzoek verstuurd: {name, verzoek: true}. Vroeg de ander het al aan jou, dan zijn jullie meteen vrienden.
create or replace function public.tb_add(token text, id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); r app.account;
begin
  if who is null then return '{"error":"session"}'; end if;
  select * into r from app.account a where a.id = tb_add.id;
  if r.id is null then return '{"error":"gone"}'; end if;
  if r.id = who then return '{"error":"self"}'; end if;
  -- Vragen twee mensen elkaar tegelijk, dan ziet de tweede het verzoek van de eerste.
  perform pg_advisory_xact_lock(hashtextextended(least(who, r.id)::text || greatest(who, r.id)::text, 0));
  if exists (select 1 from app.friend f where f.a = who and f.b = r.id) then return jsonb_build_object('name', r.name); end if;
  if (select count(*) from app.friend f where f.a in (who, r.id)) > 400 then return '{"error":"many"}'; end if;
  if app.beheerder(token) or exists (select 1 from app.verzoek v where v.van = r.id and v.naar = who) then
    insert into app.friend (a, b) values (who, r.id), (r.id, who) on conflict do nothing;
    return jsonb_build_object('name', r.name);
  end if;
  if not exists (select 1 from app.verzoek v where v.van = who and v.naar = r.id) then
    if app.busy('vz:' || who, 60, interval '1 hour') then return '{"error":"verzoeken"}'; end if;
    insert into app.verzoek (van, naar) values (who, r.id);
  end if;
  return jsonb_build_object('name', r.name, 'verzoek', true);
end $$;

create function public.tb_answer(token text, id uuid, ja boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token); naam text;
begin
  if who is null then return '{"error":"session"}'; end if;
  select a.name into naam from app.verzoek v join app.account a on a.id = v.van where v.van = tb_answer.id and v.naar = who and not v.nee;
  if naam is null then return '{"error":"verzoekweg"}'; end if;
  if coalesce(tb_answer.ja, false) then return public.tb_add(token, tb_answer.id); end if;
  update app.verzoek v set nee = true where v.van = tb_answer.id and v.naar = who;
  return jsonb_build_object('name', naam);
end $$;

-- in: wie jou vraagt, nieuwste eerst. uit: aan wie je iets vroeg (ook als die nee zei). baas: het account van de maker, voor het vinkje. zelf: ben jij dat?
create function public.tb_requested(token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  return jsonb_build_object(
    'in', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'n', x.name, 'gn', x.gn, 'lbn', x.lbn, 'av', x.av) order by x.at desc), '[]')
      from (select a.id, a.name, a.gn, a.lbn, a.av, v.at from app.verzoek v join app.account a on a.id = v.van where v.naar = who and not v.nee order by v.at desc limit 200) x),
    'uit', (select coalesce(jsonb_agg(v.naar order by v.naar), '[]') from app.verzoek v where v.van = who),
    'baas', (select coalesce(jsonb_agg(a.id order by a.id), '[]') from app.account a where a.beheer),
    'zelf', coalesce((select a.beheer from app.account a where a.id = who), false));
end $$;
revoke execute on function public.tb_answer(text, uuid, boolean), public.tb_requested(text) from public, authenticated;
grant execute on function public.tb_answer(text, uuid, boolean), public.tb_requested(text) to anon;
commit;
