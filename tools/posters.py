# Maakt ontbrekende posterbladen (3x3) in gezien-mobiel/p. Draai eerst films.mjs. Vereist: pip install pillow
import json,os,io,time,urllib.request,concurrent.futures as cf
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT='../gezien-mobiel/p/'
J=json.load(open('.cache/posters.json'));F=[{'id':a} for a,_ in J];I=dict(J);os.makedirs('.cache/w500',exist_ok=True);W,H=460,690
TODO=[s for s in range(len(F)//9) if not os.path.exists(f'{OUT}{s}.webp')]
def get(f):
    p=f'.cache/w500/{f["id"]}.jpg'
    for n in range(4):
        if os.path.exists(p):return
        try:
            b=urllib.request.urlopen('https://image.tmdb.org/t/p/w500'+I[f['id']],timeout=15).read();Image.open(io.BytesIO(b)).load();open(p,'wb').write(b)
        except Exception as e:time.sleep(n+1)
    assert os.path.exists(p),p
with cf.ThreadPoolExecutor(24) as x:list(x.map(get,[F[s*9+k] for s in TODO for k in range(9)]))
def sh(s):
    im=Image.new('RGB',(W*3,H*3))
    for k in range(9):im.paste(Image.open(f'.cache/w500/{F[s*9+k]["id"]}.jpg').convert('RGB').resize((W,H),Image.LANCZOS),(k%3*W,k//3*H))
    im.save(f'{OUT}{s}.webp',quality=58,method=4);return os.path.getsize(f'{OUT}{s}.webp')
with cf.ThreadPoolExecutor(4) as x:z=list(x.map(sh,TODO))
print(len(z),'bladen,',round(sum(z)/1e6,1),'MB')
