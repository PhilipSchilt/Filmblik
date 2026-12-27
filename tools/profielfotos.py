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
        ('shrek', 'Shrek', 809, 12, 28, 48), ('kat', 'De Gelaarsde Kat', 315162, 25, 15, 58), ('minion', 'Minion Kevin', 211672, 30, 60, 42), ('sulley', 'Sulley', 585, 45, 42, 46),
        ('mike', 'Mike', 585, 37, 94, 48), ('woody', 'Woody', 862, 2, 56, 42), ('buzz', 'Buzz Lightyear', 862, 40, 21, 35), ('remy', 'Remy', 2062, 35, 17, 38),
        ('stitch', 'Stitch', 11544, 40, 79, 42), ('tandloos', 'Tandloos', 10191, 0, 75, 54), ('po', 'Po', 9502, 20, 38, 44), ('simba', 'Simba', 8587, 23, 3, 52),
        ('sonic', 'Sonic', 454626, 33, 48, 38), ('geest', 'De Geest', 812, 8, 52, 40), ('chihiro', 'Chihiro', 129, 46, 85, 46), ('olaf', 'Olaf', 109445, 35, 27, 33)],
    'Superhelden': [
        ('deadpool', 'Deadpool', 293660, 30, 27, 46), ('spiderman', 'Spider-Man', 315635, 4, 46, 42), ('batman', 'Batman', 414906, 29, 6, 42), ('ironman', 'Iron Man', 1726, 16, 0, 46),
        ('wonderwoman', 'Wonder Woman', 297762, 33, 3, 40), ('blackpanther', 'Black Panther', 284054, 31, 5, 38), ('harley', 'Harley Quinn', 495764, 21, 19, 60), ('incredible', 'Mr. Incredible', 9806, 29, 29, 36)],
    'Griezels': [
        ('pennywise', 'Pennywise', 474350, 42, 38, 50), ('orlok', 'Graaf Orlok', 653, 41, 17, 56), ('kong', 'King Kong', 254, 31, 14, 46), ('stripe', 'Stripe', 927, 33, 4, 42),
        ('emily', 'Emily', 3933, 56, 21, 34), ('beetlejuice', 'Beetlejuice', 4011, 37, 31, 30), ('terminator', 'The Terminator', 218, 27, 6, 54), ('mask', 'The Mask', 854, 43, 43, 55)],
    'Filmhelden': [
        ('harry', 'Harry Potter', 671, 31, 42, 46), ('jack', 'Jack Sparrow', 22, 37, 23, 40), ('neo', 'Neo', 603, 40, 8, 30), ('maximus', 'Maximus', 98, 35, 33, 32),
        ('mia', 'Mia Wallace', 680, 17, 48, 42), ('bruid', 'De Bruid', 24, 56, 6, 34), ('amelie', 'Amélie', 194, 25, 16, 62), ('holly', 'Holly Golightly', 164, 13, 0, 38),
        ('kevin', 'Kevin', 771, 26, 39, 52), ('paddington', 'Paddington', 116149, 20, 41, 62), ('matilda', 'Matilda', 10830, 42, 35, 58), ('furiosa', 'Furiosa', 76341, 30, 71, 42),
        ('blondie', 'Blondie', 429, 27, 0, 42), ('aragorn', 'Aragorn', 122, 21, 29, 48), ('cruella', 'Cruella', 337404, 33, 0, 32), ('bella', 'Bella Baxter', 792307, 33, 35, 40)],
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
