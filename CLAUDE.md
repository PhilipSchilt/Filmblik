# Filmblik (voorheen Tinderboxd)

Lees eerst `README.md`: daar staat wat elke map doet en hoe je films bijwerkt. Hier staan alleen de afspraken en valkuilen.

## Werkwijze
- Teksten in de app en antwoorden aan de eigenaar zijn in het Nederlands, kort en gewoon.
- Er is alleen `main`. Elke push zet de website live: https://filmblik.app/ (de repository `filmblik.app` neemt `main` binnen een kwartier over; daar niets aan de app veranderen) en het oude adres https://philipschilt.github.io/Filmblik/, dat doorstuurt. Draai dus eerst alle tests, en controleer na de push of de website de nieuwe versie heeft.
- De browser bewaart bestanden ongeveer tien minuten. Zegt iemand dat iets nieuws ontbreekt, denk dan eerst daaraan.
- De app bestaat ook als privé Claude-artifact "Filmblik", met dezelfde bestanden uit `gezien-mobiel/`. Werk dat na een wijziging ook bij. Maximaal 512 bestanden; accounts werken daar niet.
- Elke tekst in de app is er ook in het Engels: zet `TL` voor nieuwe Nederlandse tekst en vul de Engelse aan in `gezien-mobiel/en.js`. `node tests/engels.js` zegt wat er mist.

## Niet doen
- In de app heet alles Filmblik. Verander `tinderboxd` in IndexedDB, in de `id` van `manifest.json` en in de `Client` van Jellyfin niet: daar hangen opgeslagen gegevens, installaties en koppelingen aan. Het oude webadres `/Tinderboxd/` wordt doorgestuurd door de repository `philipschilt.github.io`; laat die en GitHub Pages van deze repository staan en maak geen nieuwe repository met de naam Tinderboxd.
- `films.json` nooit herschikken of films eruit halen: vriendenlinks, posterbladen, `info.json` en `kast.json` gaan op volgorde. Alleen achteraan toevoegen (`tools/toevoegen.mjs`) of op dezelfde plek vervangen (`tools/vervangen.mjs`, en het paar in `VERHUISD` in `index.html` zetten).
- `series.json` ook nooit herschikken: de posters in `s/` gaan op volgorde. Sterren van series staan apart, want TMDB-nummers van films en series overlappen.
- Deze repository is openbaar: geen tokens, exports, swipes of andere persoonlijke gegevens. De Supabase-sleutel in `index.html` is openbaar en mag er staan.
- De database bevat echte accounts. Test tegen een lokale Postgres en kijk in de echte database hooguit naar aantallen.
- Letterboxd weigert geautomatiseerd verkeer. Omzeil dat niet.
- Het uiterlijk van de dvd's in de filmkast is goedgekeurd: niet veranderen zonder vraag.
- De filmkast moet licht blijven. Eerdere versies met lampen en schaduwen waren te traag.

## Valkuilen
- `waar.json` wordt elke maandag door GitHub ververst (`.github/workflows/waar.yml`), dus haal eerst de nieuwste `main` op. In de Claude-versie verandert hij alleen als je hem daar bijwerkt.
- `stills/` gaat ook op volgorde van `films.json` en `series.json`: draai `tools/stills.py` na toevoegen, vervangen of nieuwe seizoenen. Niet meesturen naar het Claude-artifact (TMDB is daar geblokkeerd en het maximum is 512 bestanden). `beeld.json` om dezelfde reden ook niet: zonder dat bestand past alles precies.
- `tools/.cache/` staat niet in git. `toevoegen.mjs` haalt de posterpaden dan opnieuw op, `vervangen.mjs` heeft `posters.json` nodig.
- Heel (TMDB 1381027, daar "Good Boy") heeft met de hand een andere poster: `/tAUbqTPUqLnPWM3AZy2ZPEKSVr7.jpg`. Zet die in `posters.json` voordat je `p/280.webp` of `t/39.webp` opnieuw maakt.
- Een titel op Letterboxd kan op TMDB anders zijn. Controleer bij toevoegen op regisseur en jaar.
- `kast.js` wordt geladen met `?v=…`. Een testserver moet het deel na `?` weghalen.
- `tests/account.js` heeft een lokale Postgres nodig: zie `tests/pg.sh`. Hij duurt ongeveer 95 seconden, de rest is korter. Draai er hooguit vier tegelijk.
- Een gratis Supabase-project pauzeert na ongeveer een week zonder gebruik.

## Nog nooit getest
Een echte telefoon of tablet, en de browserextensie met een echte Letterboxd-login.
