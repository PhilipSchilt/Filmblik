# Gezien?

Swipe door films; "gezien" en "watchlist" gaan direct naar je Letterboxd. Werkt op een computer in Chrome, Edge of Brave.

## Installeren
1. Pak de zip uit op een vaste plek.
2. Open `chrome://extensions`, zet **Ontwikkelaarsmodus** aan en kies **Uitgepakte extensie laden**. Kies de map `gezien-swiper`.
3. Log in op letterboxd.com en klik op het extensie-icoon.
4. Vul je gratis TMDB-sleutel in (themoviedb.org/settings/api) en klik op **Haal mijn films op**.

## Swipen
| Richting | Betekenis | Naar Letterboxd |
|---|---|---|
| → | Gezien | ja, zonder datum |
| ↑ | Watchlist (dus niet gezien) | ja |
| ← | Niet gezien | nee |
| ↓ | Weet niet, komt na 30 dagen terug | nee |

`Z` maakt ongedaan, ook als de film al op Letterboxd staat.

## Goed om te weten
- Letterboxd heeft geen openbare API. De extensie doet dezelfde verzoeken als de knoppen op de site. Verandert Letterboxd die, dan stopt het synchroniseren; je swipes blijven bewaard en zijn als CSV te downloaden.
- Alles staat lokaal in je browser. De extensie verwijderen wist ook je swipes.
- De kans is een schatting op basis van bekendheid, genre, periode, taal, filmreeks, makers en verwante films. Elke swipe stelt die bij.
