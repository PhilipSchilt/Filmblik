# Kleuren voor de dvd-ruggen in de filmkast: per film een hoofdkleur en een steunkleur uit de kleine poster.
# Draaien na posters.py. Vereist: pip install pillow
#   kast.json: één tekst, per film 12 tekens (twee hexkleuren), op volgorde van films.json
import json,os,colorsys
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/../gezien-mobiel')
N=len(json.load(open('films.json')));out=[]
lum=lambda c:(.299*c[0]+.587*c[1]+.114*c[2])/255
for k in range((N+63)//64):
    im=Image.open(f't/{k}.webp').convert('RGB')
    for j in range(min(64,N-k*64)):
        x,y=j%8*150,j//8*225
        p=im.crop((x+6,y+6,x+144,y+219)).resize((32,48)).quantize(7);pal=p.getpalette();cs=[(n,tuple(pal[i*3:i*3+3])) for n,i in p.getcolors()]
        def score(t):
            h,s,v=colorsys.rgb_to_hsv(*[c/255 for c in t[1]]);return t[0]*(.3+1.6*s*v)*(.4 if v<.12 or (v>.93 and s<.08) else 1)
        a=max(cs,key=score)[1];b=max(cs,key=lambda t:abs(lum(t[1])-lum(a))*min(1,t[0]/90)+.25*score(t)/1536)[1]
        out.append('%02x%02x%02x%02x%02x%02x'%(a+b))
json.dump(''.join(out),open('kast.json','w'));print(N,'films')
