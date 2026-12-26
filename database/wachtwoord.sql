-- Nieuw wachtwoord kiezen. Wie is ingelogd hoeft het oude niet te weten, want er is geen e-mailadres om het te herstellen.
-- Andere toestellen blijven ingelogd. Draaien na zoeken.sql.
create function public.tb_password(token text, pw text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.who(token);
begin
  if who is null then return '{"error":"session"}'; end if;
  if length(coalesce(pw, '')) < 6 or octet_length(pw) > 72 then return '{"error":"password"}'; end if;
  if app.busy('pw:' || who, 10, interval '15 minutes') then return '{"error":"busy"}'; end if;
  update app.account a set pw = extensions.crypt(tb_password.pw, extensions.gen_salt('bf', 10)) where a.id = who;
  return '{"ok":true}';
end $$;
revoke execute on function public.tb_password(text, text) from public, authenticated;
grant execute on function public.tb_password(text, text) to anon;
