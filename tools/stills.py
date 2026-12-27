# Kiest per film en per seizoen vier filmstills en zet de TMDB-paden in gezien-mobiel/stills/.
#   TMDB_TOKEN=... python3 tools/stills.py     Draai dit na toevoegen.mjs, vervangen.mjs of series.mjs. Vereist: pip install pillow numpy
#   stills/f0.json, f1.json, ...  256 films per bestand, op volgorde van films.json: [[pad, ...], ...]
#   stills/s0.json, s1.json, ...  64 series per bestand, op volgorde van series.json: [[[pad, ...] per seizoen], ...]
# De beelden zelf komen rechtstreeks van image.tmdb.org en staan niet in deze repository.
# Op TMDB staan scènes en posterbeelden door elkaar. Van elk beeld wordt een piepklein plaatje bekeken: effen vlakken en felle kleuren
# wijzen op een poster, en wat te veel op een al gekozen beeld lijkt, valt af. Alles wat is opgehaald blijft in .cache staan.
import json,os,io,time,glob,urllib.request,urllib.error,concurrent.futures as cf
import numpy as np
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT='../gezien-mobiel/';N=4;PF=256;PS=64
F=json.load(open(OUT+'films.json'));S=json.load(open(OUT+'series.json'));B=json.load(open(OUT+'beeld.json'))
os.makedirs('.cache/w92',exist_ok=True);os.makedirs('.cache/stills',exist_ok=True);os.makedirs(OUT+'stills',exist_ok=True)
def fetch(u,h={}):
    for n in range(6):
        try:return urllib.request.urlopen(urllib.request.Request(u,headers=h),timeout=20).read()
        except urllib.error.HTTPError as e:
            if e.code==404:return None
            time.sleep(float(e.headers.get('Retry-After') or n+1))
        except Exception:time.sleep(n+1)
    raise SystemExit('Ophalen lukt niet: '+u.split('?')[0])
def api(u):
    p='.cache/stills/'+u.split('?')[0].replace('/','-')+'.json'
    if os.path.exists(p):return json.load(open(p))
    b=fetch('https://api.themoviedb.org/3/'+u,{'Authorization':'Bearer '+os.environ.get('TMDB_TOKEN','')});r=json.loads(b) if b else {}
    # alleen wat hieronder nodig is
    r=[x['file_path'] for x in r['backdrops'] if x['width']>=1000] if 'backdrops' in r else [x['still_path'] for x in r.get('episodes',[])]
    json.dump(r,open(p,'w'));return r
def look(path):
    """Kenmerken van een beeld: hoe het eruitziet in het klein, de kleuren, en hoe erg het op een poster lijkt."""
    p='.cache/w92'+path
    if not os.path.exists(p):
        b=fetch('https://image.tmdb.org/t/p/w92'+path)
        if not b:return None
        open(p,'wb').write(b)
    try:im=Image.open(p).convert('RGB').resize((92,52))
    except Exception:return None
    a=np.asarray(im,float);g=a.mean(2);flat=((abs(np.diff(g,axis=1))[:-1]<1.2)&(abs(np.diff(g,axis=0))[:,:-1]<1.2)).mean()
    hi=a.max(2);sat=np.where(hi>40,(hi-a.min(2))/np.maximum(hi,1),0);loud=(sat>.72).mean();dark=max(0,38-g.mean())/38;dull=max(0,22-g.std())/22
    t=np.asarray(im.resize((16,9)).convert('L'),float);t=t-t.mean();t/=np.linalg.norm(t)+1e-6
    h=np.histogramdd(a.reshape(-1,3),bins=(4,4,4),range=((0,256),)*3)[0].ravel();h/=h.sum()
    return t,h,flat*1.3+loud*.7+dark+dull*.6
def like(a,b):
    return max((a[0]*b[0]).sum(),(a[0]*b[0][:,::-1]).sum())*.6+np.minimum(a[1],b[1]).sum()*.6
def choose(paths,main=None,late=.01):
    """Vier beelden: weinig poster, veel verschil. main is het beeld dat al bovenaan de informatie staat."""
    c=[(p,look(p),i) for i,p in enumerate(paths)];c=[x for x in c if x[1]];had=[look(main)] if main else [];had=[x for x in had if x];out=[]
    while c and len(out)<N:
        cost=lambda x:x[1][2]+x[2]*late+max([0]+[like(x[1],h) for h in had])*1.1
        b=min(c,key=cost);c.remove(b)
        if any(like(b[1],h)>.8 or np.minimum(b[1][1],h[1]).sum()>.82 for h in had):continue
        had.append(b[1]);out.append(b[0])
    return out
short=lambda l:[p[1:].removesuffix('.jpg') for p in l]
def film(i):
    f=F[i];m=B['f'][i][1];l=[p for p in api(f"movie/{f['id']}/images?include_image_language=null") if p.endswith('.jpg')]
    m=f'/{m}.jpg' if m else None;return short(choose([p for p in l if p!=m][:14],m))
def show(i):
    s=S[i];out=[];spare=None
    for k in range(1,len(s['s'])+1):
        # Het laatste derde deel van een seizoen verraadt te veel.
        e=api(f"tv/{s['id']}/season/{k}");e=[p for p in e[:max(4,-(-len(e)*2//3))] if p and p.endswith('.jpg')]
        if len(e)>12:e=[e[j*len(e)//12] for j in range(12)]
        r=choose(e,late=0)
        if k==1 and len(r)<3:r+=choose([p for p in api(f"tv/{s['id']}/images?include_image_language=null")[:14] if p.endswith('.jpg') and p not in r])[:N-len(r)]
        out.append(short(r))
    return out
def run(fn,n):
    out=[];t=time.time()
    with cf.ThreadPoolExecutor(40) as ex: # het tempo hangt af van TMDB: reken op een kwartier
        for i,r in enumerate(ex.map(fn,range(n))):
            out.append(r)
            if i%500==499:print(fn.__name__,i+1,round(time.time()-t),'s',flush=True)
    return out
def write(k,l,per):
    for p in glob.glob(f'{OUT}stills/{k}*.json'):os.remove(p)
    for j in range(0,len(l),per):open(f'{OUT}stills/{k}{j//per}.json','w').write('[\n'+',\n'.join(json.dumps(x,separators=(',',':')) for x in l[j:j+per])+'\n]')
if __name__=='__main__':
    f=run(film,len(F));write('f',f,PF);s=run(show,len(S));write('s',s,PS)
    print(len(f),'films, zonder stills:',sum(not x for x in f),'minder dan drie:',sum(len(x)<3 for x in f));q=[x for y in s for x in y];print(len(q),'seizoenen, zonder stills:',sum(not x for x in q),'minder dan drie:',sum(len(x)<3 for x in q))
