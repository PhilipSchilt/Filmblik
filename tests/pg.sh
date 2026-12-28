# Lokale Postgres voor account.js, als root: bash tests/pg.sh start; PSQL="psql -h /tmp/tbpg -p 5499 -U postgres" node tests/account.js; bash tests/pg.sh stop
PG=/usr/lib/postgresql/16/bin; D=/tmp/tbpg
S="$(cd "$(dirname "$0")/../database" && pwd)"
if [ "$1" = stop ]; then su postgres -c "$PG/pg_ctl -D $D/d stop -m fast" >/dev/null; rm -rf $D; exit; fi
mkdir $D; chown postgres $D; su postgres -c "$PG/initdb -D $D/d -E UTF8 --locale=C.UTF-8 >/dev/null 2>&1 && $PG/pg_ctl -D $D/d -o '-p 5499 -k $D -c listen_addresses=' -l $D/log -w start" | tail -1
Q="psql -h $D -p 5499 -U postgres -v ON_ERROR_STOP=1"; $Q -qc "create role anon nologin; create role authenticated nologin; create schema extensions; grant usage on schema extensions to anon;"; $Q -q -f "$S"/accounts.sql && $Q -q -f "$S"/letterboxd.sql && $Q -q -f "$S"/zoeken.sql && $Q -q -f "$S"/wachtwoord.sql && $Q -q -f "$S"/sterren.sql && $Q -q -f "$S"/profielfoto.sql && $Q -q -f "$S"/series.sql && $Q -q -f "$S"/vriendenseries.sql && $Q -q -f "$S"/diensten.sql && $Q -q -f "$S"/tips.sql && $Q -q -f "$S"/vergeten.sql && $Q -q -f "$S"/gebruikersnaam.sql && $Q -q -f "$S"/verzoeken.sql && $Q -q -f "$S"/vriendenvan.sql
