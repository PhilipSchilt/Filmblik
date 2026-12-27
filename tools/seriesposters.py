# Maakt de posterbladen voor series in gezien-mobiel/s/. Draai eerst series.mjs. Vereist: pip install pillow
#   s/N.webp      4x8 grote posters     s/kN.webp  16x16 kleine posters
import json,os,io,time,urllib.request,concurrent.futures as cf
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT='../gezien-mobiel/s/';J=json.load(open('.cache/seriesposters.json'));N=len(J)
os.makedirs('.cache/tv500',exist_ok=True);os.makedirs(OUT,exist_ok=True)
def get(x):
    id,img=x;p=f'.cache/tv500/{id}{img.replace("/","-")}'
    for n in range(4):
        if os.path.exists(p):break
        try:
            b=urllib.request.urlopen('https://image.tmdb.org/t/p/w500'+img,timeout=15).read();Image.open(io.BytesIO(b)).load();open(p,'wb').write(b)
        except Exception:time.sleep(n+1)
    assert os.path.exists(p),p
    return p
def blad(naam,l,c,r,W,H,q):
    im=Image.new('RGB',(W*c,H*r),'#ddd')
    for k,p in enumerate(l):im.paste(Image.open(p).convert('RGB').resize((W,H),Image.LANCZOS),(k%c*W,k//c*H))
    im.save(OUT+naam+'.webp',quality=q,method=4);print(naam,round(os.path.getsize(OUT+naam+'.webp')/1048576,1),'MiB')
if __name__=='__main__':
    with cf.ThreadPoolExecutor(16) as x:P=list(x.map(get,J))
    for k in range(0,N,32):blad(str(k//32),P[k:k+32],4,8,460,690,58)
    for k in range(0,N,256):l=P[k:k+256];blad(f'k{k//256}',l,16,(len(l)+15)//16,150,225,60)
