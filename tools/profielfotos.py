#!/usr/bin/env python3
# Snijdt de profielfoto's uit de posters die al in gezien-mobiel/ staan: gezichten.webp (8 naast elkaar) en gezichten.json.
# Nieuwe figuren mogen overal in de lijst; haal een sleutel die iemand kan hebben gekozen nooit weg.
import json, pathlib
from PIL import Image

MAP = pathlib.Path(__file__).resolve().parent.parent / 'gezien-mobiel'
MAAT, NAAST = 192, 8
# groep: [sleutel, naam, TMDB-nummer van de film, links, boven, breedte], in honderdsten van de posterbreedte.
FIGUREN = {
    'Animatie': [
        ('shrek', 'Shrek', 809, 15.1, 34, 40.8), ('kat', 'De Gelaarsde Kat', 315162, 24.4, 17.9, 58), ('minion', 'Minion Kevin', 211672, 29.6, 62.1, 42), ('sulley', 'Sulley', 585, 42.7, 43.4, 46),
        ('mike', 'Mike', 585, 32.7, 93, 48), ('woody', 'Woody', 862, 1.4, 55.8, 39.9), ('buzz', 'Buzz Lightyear', 862, 43.9, 21.7, 31.5), ('remy', 'Remy', 2062, 33.1, 15.5, 38),
        ('stitch', 'Stitch', 11544, 41.1, 76.3, 35.7), ('tandloos', 'Tandloos', 10191, 0, 75.3, 40.5), ('po', 'Po', 9502, 20.7, 40.9, 41.8), ('simba', 'Simba', 8587, 29.2, 3, 52),
        ('sonic', 'Sonic', 454626, 33, 49.9, 38), ('geest', 'De Geest', 812, 7.8, 51.8, 34), ('chihiro', 'Chihiro', 129, 46, 83.6, 41.4), ('olaf', 'Olaf', 109445, 39, 28.7, 33)],
    'Superhelden': [
        ('deadpool', 'Deadpool', 293660, 28.4, 24.7, 46), ('spiderman', 'Spider-Man', 315635, 2.7, 47.3, 37.8), ('batman', 'Batman', 414906, 29, 5.2, 42), ('ironman', 'Iron Man', 1726, 11.4, 0, 46),
        ('wonderwoman', 'Wonder Woman', 297762, 36.2, 5, 36), ('blackpanther', 'Black Panther', 284054, 33.9, 3.3, 32.3), ('harley', 'Harley Quinn', 495764, 18.6, 22, 60), ('incredible', 'Mr. Incredible', 9806, 32.6, 31.9, 32.4)],
    'Griezels': [
        ('pennywise', 'Pennywise', 474350, 37, 35.5, 55), ('orlok', 'Graaf Orlok', 653, 38, 36, 62), ('kong', 'King Kong', 254, 37.2, 11.9, 39.1), ('stripe', 'Stripe', 927, 34.3, 0.6, 42),
        ('emily', 'Emily', 3933, 59.4, 20.3, 27.2), ('beetlejuice', 'Beetlejuice', 4011, 41.5, 31.6, 24), ('terminator', 'The Terminator', 218, 27, 6, 54), ('mask', 'The Mask', 854, 64, 49, 36)],
    'Filmhelden': [
        ('harry', 'Harry Potter', 671, 28.7, 43.4, 46), ('jack', 'Jack Sparrow', 22, 38.4, 20.4, 34), ('neo', 'Neo', 603, 42.5, 8.8, 25.5), ('maximus', 'Maximus', 98, 37.4, 33.8, 30.4),
        ('mia', 'Mia Wallace', 680, 14.9, 48, 42), ('bruid', 'De Bruid', 24, 58.9, 5.8, 28.9), ('amelie', 'Amélie', 194, 23.1, 14.8, 62), ('holly', 'Holly Golightly', 164, 15.5, 1.7, 32.3),
        ('kevin', 'Kevin', 771, 26, 38, 52), ('paddington', 'Paddington', 116149, 18.8, 42.9, 62), ('matilda', 'Matilda', 10830, 51.9, 39.6, 46.4), ('furiosa', 'Furiosa', 76341, 24.5, 73.9, 46.2),
        ('blondie', 'Blondie', 429, 28.1, 0.2, 39.9), ('aragorn', 'Aragorn', 122, 16.4, 28.8, 45.6), ('cruella', 'Cruella', 337404, 32.4, 1.6, 32), ('bella', 'Bella Baxter', 792307, 31.4, 34.2, 40)],
    # Kwam later: achteraan, zodat wie niets koos zijn vaste plaatje houdt (zie VAST in index.html).
    'Favorieten': [
        ('fonda', 'Jurylid 8 (Henry Fonda)', 389, 24, 124.8, 20), ('chigurh', 'Anton Chigurh', 6977, 17, 3, 66), ('dude', 'The Dude', 115, 8, 30, 86), ('renton', 'Renton', 627, 33, 2, 44),
        ('angel', 'Nicholas Angel', 4638, 24.5, 0.5, 33), ('schedel', 'De schedeltoren', 1100988, 24, 15, 46), ('nora', 'Nora', 666277, 66.7, 36.5, 33.3), ('jeff', 'Jeff', 567, 33, 114.5, 30),
        ('indy', 'Indiana Jones', 89, 28, 6, 54), ('vader', 'Darth Vader', 11, 23, 3, 54), ('bob', 'Bob', 1054867, 5, 28, 60), ('tyler', 'Tyler Durden', 550, 54, 60, 46),
        ('tommy', 'Tommy', 769, 71, 17.5, 28), ('billy', 'Billy', 1422, 0.8, 9, 42), ('gandalf', 'Gandalf', 121, 28, 35.5, 29), ('han', 'Han Solo', 1891, 54, 33.7, 24),
        ('andy', 'Andy Dufresne', 278, 26, 13, 37), ('walle', 'WALL·E', 10681, 34.5, 70.5, 25), ('bheem', 'Bheem', 579974, 43.7, 11.7, 33), ('howard', 'Howard', 473033, 33, 83, 38),
        ('rick', 'Rick', 289, 14, 56.5, 42)],
}


def poster(i):
    if i < 1998: blad, per = f'b/{i // 18}', 18
    elif i < 3996: blad, per = f'p/{i // 9}', 9
    else: blad, per = f'p/{444 + (i - 3996) // 18}', 18
    k = (i if i < 3996 else i - 3996) % per
    with Image.open(MAP / (blad + '.webp')) as im:
        b, h = im.width // 3, im.height // (per // 3)
        return im.convert('RGB').crop((k % 3 * b, k // 3 * h, k % 3 * b + b, k // 3 * h + h))


films = json.loads((MAP / 'films.json').read_text())
plek = {f['id']: i for i, f in enumerate(films)}
alle = [x for l in FIGUREN.values() for x in l]
assert len({x[0] for x in alle}) == len(alle), 'dubbele sleutel'
vel = Image.new('RGB', (NAAST * MAAT, -(-len(alle) // NAAST) * MAAT))
for n, (sleutel, naam, film, x, y, b) in enumerate(alle):
    assert film in plek, f'{naam}: film {film} staat niet in films.json'
    p = poster(plek[film]); e = p.width / 100
    assert x + b <= 100 and (y + b) * e <= p.height, f'{naam}: valt buiten de poster'
    vel.paste(p.crop(tuple(round(v * e) for v in (x, y, x + b, y + b))).resize((MAAT, MAAT), Image.LANCZOS), (n % NAAST * MAAT, n // NAAST * MAAT))
vel.save(MAP / 'gezichten.webp', quality=82, method=6)
(MAP / 'gezichten.json').write_text(json.dumps([[g, [[s, n, films[plek[f]]['t']] for s, n, f, *_ in l]] for g, l in FIGUREN.items()], ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(alle), 'profielfoto\'s')
