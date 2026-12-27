# Maakt gezien-mobiel/diensten.webp: de logo's van de diensten naast elkaar, op volgorde van d in waar.json. Draai eerst waar.mjs.
import io, json, os, urllib.request
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
logos, Z = json.load(open(D + '/.cache/diensten.json')), 92
out = Image.new('RGB', (Z * len(logos), Z), '#456')
for k, p in enumerate(logos):
    if not p: print('geen logo:', k); continue
    im = Image.open(io.BytesIO(urllib.request.urlopen('https://image.tmdb.org/t/p/w92' + p).read())).convert('RGB')
    out.paste(im.resize((Z, Z), Image.LANCZOS), (k * Z, 0))
out.save(D + '/../gezien-mobiel/diensten.webp', quality=88, method=6)
