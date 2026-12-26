# Eén plaatje met alle hoezen piepklein (36x54, 72 per rij, volgorde van films.json) voor de voorkanten in de filmkast.
# Draaien na posters.py. Vereist: pip install pillow
import json,os
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/../gezien-mobiel')
N=len(json.load(open('films.json')));o=Image.new('RGB',(72*36,(N+71)//72*54))
for k in range((N+63)//64):
    im=Image.open(f't/{k}.webp').convert('RGB')
    for j in range(min(64,N-k*64)):
        i=k*64+j;x,y=j%8*150,j//8*225;o.paste(im.crop((x,y,x+150,y+225)).resize((36,54),Image.LANCZOS),(i%72*36,i//72*54))
o.save('voor.webp',quality=62,method=5);print(N,o.size,os.path.getsize('voor.webp')//1024,'KB')
