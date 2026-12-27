# Maakt ontbrekende posterbladen voor gezien-mobiel. Draai eerst films.mjs, uitbreiden.mjs of toevoegen.mjs. Vereist: pip install pillow
#   b/N.webp  3x6 grote posters, films 0-1997
#   p/N.webp  222-363: 3x3, films 1998-3275; vanaf 444: 3x6, films vanaf 3996
#   p/mN.webp 3x6, films 3276-3995
#   t/N.webp  8x8 kleine posters voor Mijn lijst, alle films op volgorde
import json,os,io,time,urllib.request,concurrent.futures as cf
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT='../gezien-mobiel/'
J=json.load(open('.cache/posters.json'));N=len(J);os.makedirs('.cache/w500',exist_ok=True)
for d in 'bpt':os.makedirs(OUT+d,exist_ok=True)
S=[(f'b/{k}',range(k*18,k*18+18),3,6,460,690,58) for k in range(111)]
S+=[(f'p/{k}',range(k*9,k*9+9),3,3,460,690,58) for k in range(222,364)]
S+=[(f'p/m{k}',range(3276+k*18,3276+k*18+18),3,6,460,690,58) for k in range(40)]
S+=[(f'p/{444+k}',range(3996+k*18,min(N,3996+k*18+18)),3,6,460,690,58) for k in range((N-3996+17)//18)]
S+=[(f't/{k}',range(k*64,min(N,k*64+64)),8,8,150,225,60) for k in range((N+63)//64)]
# De laatste bladen kunnen half gevuld zijn en worden daarom altijd opnieuw gemaakt.
S=[s for s in S if not os.path.exists(OUT+s[0]+'.webp') or (s[0][0]=='t' and len(s[1])<64) or s[0] in (f't/{(N-1)//64}',f'p/{444+(N-3997)//18}')]
def get(i):
    id,img=J[i];p=f'.cache/w500/{id}.jpg'
    for n in range(4):
        if os.path.exists(p):return
        try:
            b=urllib.request.urlopen('https://image.tmdb.org/t/p/w500'+img,timeout=15).read();Image.open(io.BytesIO(b)).load();open(p,'wb').write(b)
        except Exception as e:time.sleep(n+1)
    assert os.path.exists(p),p
def sh(s):
    name,ids,c,r,W,H,q=s;im=Image.new('RGB',(W*c,H*r),'#ddd')
    for k,i in enumerate(ids):
        a=Image.open(f'.cache/w500/{J[i][0]}.jpg');a.draft('RGB',(W,H));im.paste(a.convert('RGB').resize((W,H),Image.LANCZOS),(k%c*W,k//c*H))
    f=OUT+name+'.webp';im.save(f,quality=q,method=4);return os.path.getsize(f)
if __name__=='__main__':
    with cf.ThreadPoolExecutor(24) as x:list(x.map(get,sorted({i for s in S for i in s[1]})))
    with cf.ProcessPoolExecutor() as x:z=list(x.map(sh,S))
    for d in 'bpt':
        y=[a for a,s in zip(z,S) if s[0][0]==d]
        if y:print(d,len(y),'bladen,',round(sum(y)/1048576,1),'MiB')
