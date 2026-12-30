# Filmblik

Heette tot 28 december 2026 Tinderboxd. De opslag in de browser, de `id` in `manifest.json` en de naam waarmee Jellyfin de app kent, heten nog zo.

Swipe door films om te zeggen of je ze hebt gezien, en zet ze op Letterboxd. Er zijn twee versies die niets van elkaars swipes weten.

| Map | Wat |
|---|---|
| `gezien-mobiel/` | Webpagina voor je telefoon, met filters op genre, periode en regisseur. Leest je export van Letterboxd, IMDb, MovieMeter, Trakt of een andere site in en maakt CSV-bestanden voor letterboxd.com/import. |
| `gezien-swiper/` | Browserextensie voor op de computer, die direct naar Letterboxd schrijft. Zie de README in die map. |
| `tools/` | Scripts die de filmlijst en posterbladen maken. |
| `tests/` | Tests met nagebootste sites. |

## Webpagina lokaal openen

    cd gezien-mobiel && python3 -m http.server

De pagina werkt als gewone statische website. Swipes staan dan alleen in de browser. Als Claude-artifact worden ze ook online bewaard.

De posters staan op bladen: grote in `b/` en `p/`, kleine voor de bibliotheek in `t/`. Welke film waar staat, volgt uit de volgorde in `films.json`: verander die volgorde niet. Een Claude-artifact mag maximaal 512 bestanden hebben, vandaar de bladen.

Vrienden werken zonder server: een persoonlijke link bevat de naam, geziene films en watchlist van de maker (één bit per film, op volgorde van `films.json`). De link wijst vanuit Claude naar het adres in `SITE` in `index.html`.

Exports inlezen gebeurt in `importeer.js`, helemaal in de browser. Letterboxd komt in een eigen lijst (die staat er al op), andere sites worden gewone keuzes. Films worden herkend op TMDB-nummer of anders op titel, jaar en regisseur; kolomnamen staan in `COLS`, de uitleg per site in `SITES` in `index.html`.

Je hele lijst overzetten naar een ander toestel gaat ook via een link, met een QR-code (`qr.js`, een kopie van uqr, MIT).

Op de website kun je een account maken (voornaam, gebruikersnaam en wachtwoord). De gebruikersnaam (@naam) is uniek, de voornaam niet; je logt ermee in, anderen vinden je erop en je wijzigt hem onder Vrienden of Instellingen (`#gnaam`). De maker kan ook die van een ander wijzigen, met het potlood bij Vrienden zoeken of op de pagina van een vriend (`database/naamgeven.sql`, draaien na `vriendenvan.sql`); de inlognaam van eerst blijft dan werken. De app stelt er zelf een voor bij je voornaam. Accounts van voor de gebruikersnamen loggen ook nog in met hun voornaam van toen, tot ze hun gebruikersnaam wijzigen (`database/gebruikersnaam.sql`, draaien na `vergeten.sql`). In lijsten staat hij naast de naam; de Letterboxd-naam staat alleen op iemands profiel. Zijn twee vrienden naamgenoten, dan staat hun gebruikersnaam ook overal elders erbij. Wie niet is ingelogd, krijgt daar bij elke opening van de website een vraag over (`#join`); overslaan mag, en herladen telt niet als nieuwe opening. De lijst staat dan in Supabase en is op elk toestel gelijk; vrienden met een account zien elkaars actuele lijst. De database staat in `database/accounts.sql`: tabellen zijn niet via de API te bereiken, de website gebruikt alleen de functies `tb_*`. De sleutel in `index.html` is openbaar en hoort daar. Bij een account hoort een Letterboxd-naam, getypt of uit `profile.csv` in de export, die vrienden zien (`database/letterboxd.sql`, draaien na `accounts.sql`). Wie is ingelogd, vindt via Vrienden zoeken alle accounts (`database/zoeken.sql`, daarna draaien) en stuurt een vriendschapsverzoek, dat de ander bovenaan Vrienden accepteert of weigert (`database/verzoeken.sql`, draaien na `gebruikersnaam.sql`). Wie geweigerd is, merkt dat niet en kan niet opnieuw vragen. Een persoonlijke link maakt wel meteen vrienden. Het account van de maker (`app.account.beheer`) heeft een vinkje bij de naam en wordt zonder verzoek vrienden. In Claude zijn er geen accounts. Op de pagina van een vriend staat een knop naar diens vrienden, in hetzelfde scherm als het zoeken (`openPeople`); je ziet ze alleen van wie je zelf vriend bent, en alleen tussen accounts. Jijzelf staat er bovenaan, met Jij erachter; die rij maakt de app zelf (`database/vriendenvan.sql`, draaien na `verzoeken.sql`).

Wie zijn wachtwoord kwijt is, tikt bij het inloggen op Wachtwoord vergeten. Er zijn geen e-mailadressen, dus de aanvraag komt bij de beheerder: die ziet hem bovenaan Vrienden en stuurt de persoon zelf een link (`#nieuw=`), die één keer en hooguit 24 uur werkt. Een aanvraag bewijst niet wie hem deed, dus stuur de link alleen rechtstreeks naar die persoon. Dit staat in `database/vergeten.sql` (draaien na `tips.sql`); de beheerder wijs je daarna met de hand aan (`app.account.beheer`).

De vriendenlijst toont per vriend een banner met diens favoriete films: eerst hartjes, dan de hoogste sterren, aangevuld met bekende films die diegene heeft gezien. Iedereen kiest een profielfoto uit bekende filmpersonages. Die staan in `gezichten.webp` en `gezichten.json`, uit de posters gesneden door `tools/profielfotos.py`; daar voeg je ook nieuwe toe. Bij een account staat de keuze online (`database/profielfoto.sql`, draaien na `sterren.sql`), anders gaat hij mee in de vriendenlink. Wie niets kiest, krijgt een vast plaatje bij zijn naam. De beelden zijn van de filmstudio's: vervang ze of regel toestemming voordat je met de app geld verdient.

Bij het opstarten knippert het filmblik één keer (`#start` in `index.html`) en schuift het naar de kop. Dat gebeurt één keer per opening, niet na herladen en niet als iemand minder beweging heeft ingesteld; tikken slaat het over. Tests zetten `gezien-start` in sessionStorage op 1. Tik je op het blik in de kop, dan knippert het ook. Het blik staat als `#blikbak` in `index.html`, met het deksel los in elk logo, en neemt de kleur van de stijl aan.

Na het startscherm volgt een rondleiding van vier stappen (`TOUR` in `index.html`), bij elke opening tot iemand Volgende keer overslaan aanvinkt. Onder Instellingen kun je hem opnieuw bekijken. Verplaats je een knop, pas dan ook `TOUR` aan. Vrienden en Instellingen hebben elk een eigen korte uitleg (`UITLEG`), met een eigen Volgende keer overslaan. Zonder vinkje komt die bij elke opening één keer terug; na opnieuw bekijken ook nog een keer. Tests zetten `gezien-tour` in sessionStorage op 1 en `gezien-uitleg` in localStorage op `{"friends":1,"account":1}` om alles over te slaan.

Bij Vrienden staat Samen kijken (`samen` in `index.html`, `together` in `series.js`): kies een of meer vrienden en zie welke films of series jullie allemaal op de watchlist hebben, en daaronder wat sommigen willen zien en niemand van jullie nog heeft gezien.

Wie een account heeft, kan een vriend een film of serie tippen, met de knop onder Je vrienden bij de informatie (`openTip` in `index.html`, voor films en series dezelfde). De tip komt bij die vriend snel langs bij het swipen, met de naam erbij en steeds twee andere titels ertussen, ook als hij die eerder op niet gezien zette. Alle tips die je kreeg staan bovenaan Vrienden onder Getipt aan mij (`tipRij`), met van wie ze komen: eerst wat nog open staat, daarna wat je al koos, met je keuze of sterren erop; nieuwe tips geven een getal op die knop. Wat een vriend al zag of wil zien, kun je niet tippen. Tips staan in `database/tips.sql` (draaien na `diensten.sql`) en verdwijnen als je geen vrienden meer bent. Zonder account en in Claude zijn er geen tips.

De app is Nederlands of Engels. Je kiest het op het startscherm of bovenaan Instellingen (`gezien-taal` op het toestel); Nederlands is de standaard, ook op een Engelse telefoon. Een link met `?lang=en` achter het adres opent meteen in het Engels. De Nederlandse teksten staan gewoon in de code met `TL` ervoor (``TL`Nog ${n} films` ``), de Engelse in `en.js`. Vaste teksten in `index.html` hebben geen `TL` nodig, maar moeten wel in `en.js` staan. Engelse beschrijvingen staan in `info-en.json` (`tools/engels.mjs`). Nederlandstalige films heten in het Engels zoals in `o`. Waar te kijken blijft over Nederland gaan.

Onderin staat een balk met Films, Series, Vrienden, Videotheek en Instellingen; bovenin alleen de ratingmodus en het filter. Films en Series zijn allebei het swipen, met dezelfde indeling. In de Videotheek staan je eigen lijsten, op een tabblad Films en een tabblad Series (`openList` en `soort` in `index.html`); hij opent bij wat je het laatst bekeek. Importeren en Zet op Letterboxd staan onder Instellingen. Zoeken in de Videotheek gaat door alles wat in de app zit, ook wat je nog niet had geswiped. Onder Instellingen kies je de uitstraling: Filmhuis-stijl (standaard), Letterboxd-stijl of Tinder-stijl. Alle verschillen staan in de CSS onder `.lb` en `.fh`. Elke stijl heeft een lichte en een donkere stand en onthoudt zijn eigen keuze uit licht, donker en systeem (`gezien-licht` in localStorage); zonder keuze is de Letterboxd-stijl donker en zijn de andere twee licht. De kleuren staan als variabelen bij `data-mode`: gebruik die in nieuwe schermen, dan kloppen alle zes varianten. De Filmhuis-stijl haalt scherpe posters en filmbeelden rechtstreeks van image.tmdb.org; welke dat zijn staat in `beeld.json` (`tools/beeld.mjs`, op volgorde van `films.json` en `series.json`). Laden ze niet, dan zie je de posterbladen.

Bij elke film en serie staat onder Waar te kijken bij welke streamingdiensten hij in Nederland staat, en anders waar je hem kunt huren of kopen. Onder Instellingen kies je je eigen diensten; die gelden voor films en series samen. Bij een account staan ze online (`database/diensten.sql`, draaien na `vriendenseries.sql`) en gelden ze op al je toestellen; de nieuwste keuze wint en vrienden zien ze niet. De knop Alleen op mijn diensten (`waarKnop` in `index.html`) staat in het filter, bij je watchlist en bij Samen kijken, en blijft op dit toestel staan zoals je hem zet. De gegevens staan in `waar.json` en komen van JustWatch via TMDB; die bronvermelding is verplicht, dus laat haar staan. De logo's staan in `diensten.webp`.

Onder Instellingen kun je ook je eigen Jellyfin koppelen. Die staat dan als gewone dienst tussen de andere, voor films en series. De browser haalt de lijst rechtstreeks bij de server op (hooguit eens per zes uur, of met Ververs de lijst) en herkent alles op TMDB-nummer, series ook op IMDb-nummer. Het adres moet met https beginnen. Het adres, de toegangssleutel en de lijst staan alleen in `gezien-jellyfin` op dit toestel, het wachtwoord nergens. Adres, naam en toegang zijn daarbij versleuteld, met een sleutel die apart in IndexedDB ligt en niet uit te lezen is. Dat beschermt niet tegen iemand die je ontgrendelde toestel gebruikt. Ontkoppelen en uitloggen uit je account halen alles weg en trekken de toegang op de server in. In Claude en in de testmodus kan het niet.

De website is te installeren als app (`manifest.json`): op Android via een knop onder Instellingen, op een iPhone via Deel > Zet op beginscherm. De app opent dan zonder adresbalk en heeft het icoon uit `icon-192.png` en `icon-512.png`. Op een iPhone heeft de app een eigen opslag, los van Safari, dus daar log je opnieuw in. Bij openen en terugkomen kijkt de pagina zelf of er een nieuwe versie online staat en ververst dan, behalve als je ergens mee bezig bent (`vernieuw` in `index.html`). Met de hand kan het via Instellingen > Zoek naar een update. De terugknop van Android sluit eerst wat open staat (`CloseWatcher` in `index.html`). Komt er een nieuw soort scherm bij dat geen `.sheet` is, zet het dan in `LAGEN`.

Tussen de informatie van elke film en serie staan drie stills. In de filmkast en seriekast staan die ook op de achterkant van de hoes, met een vierde in het boekje. Een boxset toont stills uit zijn eigen seizoen; bij de informatie van een serie komen ze uit seizoen 1, en een seizoen dat je nog moet zien toont er geen, zodat je niets te vroeg ziet. In de repository staan alleen de paden (`stills/`, `tools/stills.py`, 256 films of 64 series per bestand); de beelden komen rechtstreeks van image.tmdb.org en worden pas opgehaald als je iets opent. In Claude is TMDB geblokkeerd, dus daar zijn er geen stills en hoeft `stills/` niet mee.

Series staan helemaal los van de films, met een eigen knop om te swipen en een eigen tabblad in de Videotheek: eigen lijst (`series.js`, `series.json`, `seriesinfo.json`) en eigen posters (`s/`). Per serie houd je bij tot en met welke aflevering je hebt gezien; komt er een seizoen bij, dan staat een serie die je bij had vanzelf weer bij Bezig. De seriekast is een eigen kast met een boxset per seizoen, dikker naarmate er meer afleveringen in zitten. Seizoenen die je nog moet zien staan er doorzichtig bij, met een slotje. Hij gebruikt dezelfde kast als de films: `kast.js` tekent de kast en laat je zoomen, draaien en openen, `seriekast.js` levert alleen de indeling en de dozen (via `soort`). Verander je `kast.js`, bekijk dan beide kasten. Swipen, het filter, de ratingmodus, de Videotheek, sterren geven en een geopende serie werken en ogen net als bij de films; houd dat gelijk. De ratingmodus geldt voor allebei: staat hij uit, dan vraagt een geziene serie alleen hoe ver je bent. Het filterscherm is hetzelfde scherm (`openFilter` in `index.html`), maar series onthouden een eigen keuze. Uit een IMDb-export komen series mee, op IMDb-nummer. Hoe ver je bent staat daar niet in, dus dat kies je zelf. Bij een account staan series ook online (`database/series.sql`, draaien na `profielfoto.sql`). Vrienden zien van elkaar welke series ze hebben gezien of willen zien, hoe ver ze zijn en hun sterren, maar niet wat iemand op niet gezien zette (`database/vriendenseries.sql`, draaien na `series.sql`). In een vriendenlink zonder account gaan series ook mee, zonder sterren. Ook `series.json` niet herschikken: de posters gaan op volgorde.

In de Videotheek, en op het startscherm als je alles hebt geswiped, opent het plaatje met dvd's de filmkast (`kast.js`): al je geziene films per genre in de schappen van een videotheek, met de delen van een reeks naast elkaar. Elk genre loopt in een eigen kolom naar beneden, met bordjes per franchise of regisseur; `reeksen.json` (`tools/reeksen.mjs`, met `TMDB_TOKEN`) zegt welke films daarbij horen en welke Nederlands zijn. Op de pagina van een vriend open je diens kast. Bovenin de kast, of onder Instellingen, kies je het ontwerp van beide kasten: Filmhuis (standaard), Jaren 90, Avond of Huiskamer. De kleuren van de eerste drie staan in `LOOKS` in `kast.js`; Huiskamer is de houten boekenkast van vroeger en staat in `huiskamer.js`, met de houtstructuur in `hout.webp` (`tools/hout.py`). De keuze blijft op het toestel (`gezien-kast`). De kleuren van de ruggen staan in `kast.json` (`tools/kleuren.py`, draaien na `tools/posters.py`) en alle hoezen piepklein in `voor.webp` (`tools/voorkanten.py`).

De ratingmodus staat standaard uit en zet je met de ster bovenin aan of weer uit (`gezien-raten` op het toestel, 1 is aan): na elke film die je op gezien zet, geef je sterren en eventueel een hartje. Nog een keer op dezelfde ster tikken maakt er een halve van, en nog een keer haalt hem weg; over de sterren vegen gaat ook per halve. Heb je alle films gehad (of alles in je filter), dan swipe je in de ratingmodus opnieuw door je geziene films zonder sterren: naar rechts geef je sterren, naar links sla je even over. Bij meer informatie kun je daar ook je keuze aanpassen, bijvoorbeeld als een film per ongeluk op gezien staat. In de Videotheek staat Geef sterren, voor films die je al had gezien. In de filmkast kies je bovenin de volgorde: per genre, favorieten eerst of hoogste rating. Sterren en hartjes staan in `r` bij je lijst en bij een account ook online (`database/sterren.sql`, draaien na `wachtwoord.sql`). Uit de Letterboxd-export komen `ratings.csv` en je likes mee, met halve sterren; wat je hier zelf gaf, gaat voor. Het bestand voor Letterboxd krijgt een kolom Rating. Hartjes kan Letterboxd niet importeren.

Op een computer: pijltjes om te swipen, Backspace of Z voor terug, Backspace of Escape om een scherm te sluiten.

Nieuwe gebruikers beginnen met bekende, afwisselende films, met voorrang voor de IMDb Top 250. Daarna neemt een profiel per genre het over. Ongeveer elke tien films komt er een Nederlandse kaskraker langs (`b` in `films.json`, gekozen in `tools/nederland.mjs`), en minder vaak als je ze niet kent. In de eerste 200 swipes komt er ook ongeveer elke acht films een horrorfilm langs (`HORROR_GAP` in `index.html`), en minder vaak als je die niet kent. De lijst komt uit [pictorium-awards-database](https://github.com/Eful97/pictorium-awards-database) (CC BY 4.0, 24 december 2026; hier alleen als kenmerk `q` in `films.json` gebruikt) en is niet van of goedgekeurd door IMDb. Verversen: `node tools/top.mjs awards.json`.

In de testmodus (Instellingen > Zet op Letterboxd > Testmodus) swipe je als nieuwe gebruiker. Alles blijft dan in het geheugen.

## Website op filmblik.app

De website staat op https://filmblik.app/. De repository [filmblik.app](https://github.com/PhilipSchilt/filmblik.app) is daarvoor een kopie van de map `gezien-mobiel/`: die kijkt elk kwartier of hier iets nieuws op `main` staat en neemt het over. Meteen overnemen kan daar via Actions > Website overnemen > Run workflow. Komt de app op een eigen server, dan moet die ook steeds `main` ophalen, en moet de datum van `index.html` daarna nieuw zijn, ook als alleen een ander bestand is veranderd: daaraan ziet de app dat er een nieuwe versie is, en `?v=` achter de andere bestanden komt ervandaan. De website stuurt `Access-Control-Allow-Origin: *` mee, want het oude adres kijkt daarmee of het nieuwe werkt.

Het oude adres op GitHub Pages blijft staan en stuurt door (bovenin `index.html`), met alles achter `#` erbij. De lijst, sterren, series, vrienden en uitstraling van dat toestel gaan mee via `verhuis.html`; het account (één keer opnieuw inloggen) en Jellyfin niet. Werkt filmblik.app niet, dan stuurt het oude adres niet door en doet de app het daar gewoon.

## Het oude adres op GitHub Pages

1. Maak de repository openbaar (bij een gratis account): Settings > General > Change repository visibility.
2. Ga naar Settings > Pages, kies bij Source **Deploy from a branch**, dan **main** en **/ (root)**, en klik op Save.

Na een paar minuten staat de app op https://philipschilt.github.io/Filmblik/. Elke push naar `main` werkt de website bij.

## Films bijwerken

    TMDB_TOKEN=... node tools/films.mjs pad/naar/export.zip 4500
    python3 tools/posters.py
    python3 tools/kleuren.py
    python3 tools/voorkanten.py
    node tools/reeksen.mjs

Of voeg alleen films toe die bij een smaak passen (`smaak.json` met `seen` en `watch`, beide lijsten van TMDB-nummers):

    TMDB_TOKEN=... node tools/uitbreiden.mjs smaak.json 900
    TMDB_TOKEN=... node tools/toevoegen.mjs 961 3083      # losse films op TMDB-nummer
    node tools/nederland.mjs                               # welke Nederlandse films voorrang krijgen
    python3 tools/posters.py
    python3 tools/kleuren.py
    python3 tools/voorkanten.py
    node tools/reeksen.mjs

Series ophalen of verversen (nieuwe seizoenen). Bestaande series houden hun plek:

    TMDB_TOKEN=... node tools/series.mjs
    python3 tools/seriesposters.py

Daarbovenop staan er altijd 40 Nederlandse series in (`NL` in `series.mjs`). TMDB-stemmen onderschatten die, dus ze hebben een `b`: het aantal stemmen waarmee de app rekent, net als bij Nederlandse films. Zo komen ze bij het swipen tussen de bekende series door in plaats van helemaal achteraan.

Hetzelfde geldt voor oude comedy's en klassiekers. Die staan met de hand in `BEKEND` (met `b`) en `MEER` (zonder). Mist er een bekende serie, zet het TMDB-nummer dan achteraan in een van die twee en geef `series.mjs` een hoger aantal mee dan er nu in staan (792). De rest is aangevuld op aantal stemmen, zonder Latijns-Amerikaanse en Turkse series. De kleine posters staan per 256 series in `s/k0.webp`, `s/k1.webp` enzovoort.

De Letterboxd Top 500 (stand 22 december 2026, via [Sternpaul/letterboxd-lists](https://github.com/Sternpaul/letterboxd-lists)) zit er helemaal in. Bijwerken: geef de `id`'s uit `public/letterboxds-top-500-films.json` aan `toevoegen.mjs`; wat er al in zit, wordt overgeslagen.

Werk daarna altijd de beschrijvingen en beelden bij, want die staan in dezelfde volgorde:

    TMDB_TOKEN=... node tools/info.mjs
    TMDB_TOKEN=... node tools/engels.mjs      # Engelse beschrijvingen, ook na series.mjs
    TMDB_TOKEN=... node tools/beeld.mjs
    TMDB_TOKEN=... python3 tools/stills.py    # na beeld.mjs; de eerste keer ongeveer een kwartier, vereist numpy

Waar je iets kunt kijken verandert steeds. Verversen, ook na het toevoegen van films of series:

    TMDB_TOKEN=... node tools/waar.mjs
    python3 tools/diensten.py      # alleen als je de lijst met diensten in waar.mjs verandert

GitHub doet dat elke maandag zelf (`.github/workflows/waar.yml`), als er bij Settings > Secrets and variables > Actions een geheim `TMDB_TOKEN` staat. Zonder dat geheim slaat hij het over.

Nodig: een recente Node, Python met Pillow en een TMDB-token. Zet het token en je export nooit in de repository.

## Testen

Nodig: Node met Playwright, Python en openssl.

    node tests/mobiel.js
    node tests/engels.js   # mist er een Engelse tekst, of staat er nog Nederlands in beeld
    node tests/balk.js
    node tests/app.js
    node tests/start.js
    node tests/knipper.js   # het filmblik bij het opstarten
    node tests/profiel.js
    node tests/kast.js
    node tests/toetsen.js
    node tests/fouten.js
    node tests/willekeurig.js 40 1   # klikt 40 seconden willekeurig rond, startgetal 1
    node tests/nederlands.js
    node tests/titels.js
    node tests/zoeken.js
    node tests/swipen.js
    node tests/stijl.js
    node tests/stand.js   # licht, donker en systeem per stijl
    node tests/info.js
    node tests/nieuw.js
    node tests/lijst.js
    node tests/vrienden.js
    node tests/samen.js
    PSQL="psql -h … -U postgres" node tests/waar.js   # zonder PSQL alles behalve het account
    node tests/stills.js                    # met nagemaakte beelden
    node tests/jellyfin.js                  # met een nagemaakte Jellyfin
    node tests/overzetten.js
    node tests/verhuizen.js   # van het oude adres naar filmblik.app
    node tests/importeren.js
    PSQL="psql -h … -U postgres" node tests/account.js   # lokale Postgres met accounts.sql, letterboxd.sql, zoeken.sql, wachtwoord.sql, sterren.sql, profielfoto.sql, series.sql, vriendenseries.sql, diensten.sql, tips.sql, vergeten.sql, gebruikersnaam.sql, verzoeken.sql, vriendenvan.sql en naamgeven.sql uit database/
    PSQL="psql -h … -U postgres" node tests/sterren.js   # zonder PSQL alles behalve het account
    PSQL="psql -h … -U postgres" node tests/profielfoto.js   # zonder PSQL alles behalve het account
    PSQL="psql -h … -U postgres" node tests/series.js   # met verzonnen series (tests/nepseries.js); zonder PSQL alles behalve het account
    PSQL="psql -h … -U postgres" node tests/vriendenseries.js   # zonder PSQL alleen vrienden via een link
    PSQL="psql -h … -U postgres" node tests/tips.js   # alleen met PSQL, want tips gaan tussen accounts
    PSQL="psql -h … -U postgres" node tests/vergeten.js   # alleen met PSQL
    PSQL="psql -h … -U postgres" node tests/gebruikersnaam.js   # alleen met PSQL; maakt en verwijdert ook een eigen database met oude accounts
    PSQL="psql -h … -U postgres" node tests/verzoeken.js   # alleen met PSQL
    PSQL="psql -h … -U postgres" node tests/vriendenvan.js   # alleen met PSQL
    node tests/rondleiding.js
    node tests/extensie.js

This product uses the TMDB API but is not endorsed or certified by TMDB.
