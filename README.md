# Letterboxd-filmlijst

Swipe door films om te zeggen of je ze hebt gezien, en zet ze op Letterboxd. Er zijn twee versies die niets van elkaars swipes weten.

| Map | Wat |
|---|---|
| `gezien-mobiel/` | Webpagina voor je telefoon, met filters op genre, periode en regisseur. Leest je Letterboxd-export in en maakt CSV-bestanden voor letterboxd.com/import. |
| `gezien-swiper/` | Browserextensie voor op de computer, die direct naar Letterboxd schrijft. Zie de README in die map. |
| `tools/` | Scripts die de filmlijst en posterbladen maken. |
| `tests/` | Tests met nagebootste sites. |

## Webpagina lokaal openen

    cd gezien-mobiel && python3 -m http.server

De pagina werkt als gewone statische website. Swipes staan dan alleen in de browser. Als Claude-artifact worden ze ook online bewaard.

Elk bestand in `p/` bevat negen posters, en vanaf nummer 444 achttien, omdat een Claude-artifact maximaal 512 bestanden mag hebben. Welke film waar staat, volgt uit de volgorde in `films.json`: verander die volgorde niet.

## Films bijwerken

    TMDB_TOKEN=... node tools/films.mjs pad/naar/export.zip 4500
    python3 tools/posters.py

Of voeg alleen films toe die bij een smaak passen (`smaak.json` met `seen` en `watch`, beide lijsten van TMDB-nummers):

    TMDB_TOKEN=... node tools/uitbreiden.mjs smaak.json 900
    python3 tools/posters.py

Nodig: een recente Node, Python met Pillow en een TMDB-token. Zet het token en je export nooit in de repository.

## Testen

Nodig: Node met Playwright, Python en openssl.

    node tests/mobiel.js
    node tests/extensie.js

This product uses the TMDB API but is not endorsed or certified by TMDB.
