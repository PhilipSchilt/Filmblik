# Maakt hout.webp voor de filmkast: notenhout met nerf en poriën, naadloos herhaalbaar (nerf loopt van links naar rechts).
# Vereist: pip install pillow numpy
import os,numpy as np
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/../gezien-mobiel')
W,H=1024,512;R=np.random.default_rng(7);fx=np.fft.fftfreq(W)*W;fy=(np.fft.fftfreq(H)*H)[:,None]
def ruis(a,b,lo=0): # gefilterde ruis: a golven in de lengte, b in de breedte
    f=np.fft.fft2(R.normal(size=(H,W)))*np.exp(-(fx/a)**2-(fy/b)**2)*(np.abs(fy)>=lo);n=np.fft.ifft2(f).real;return n/n.std()
y=np.arange(H)[:,None]/H
ring=9*y+.75*ruis(1.6,2.2)+.10*ruis(5,14);f=ring%1
jaar=np.where(f<.82,(f/.82)**2.2,1-(f-.82)/.18)              # langzaam donkerder, dan een scherpe rand
fijn=(ring*6+.25*ruis(4,40))%1
v=.50-.20*jaar-.05*fijn+.055*ruis(3,5)+.045*ruis(7,150,30)+.03*ruis(20,256,60)
v-=.13*np.clip(ruis(34,330,40)-1.35,0,1.2)*(.4+jaar)         # poriën: korte donkere streepjes
v=np.clip(v,0,1)[...,None]
C=np.array([[34,17,9],[84,47,26],[133,82,47],[184,127,80]],float);p=v*3;i=np.clip(p.astype(int),0,2)[...,0];t=p-i[...,None]
Image.fromarray(np.clip(C[i]*(1-t)+C[i+1]*t,0,255).astype('uint8')).save('hout.webp',quality=82,method=6);print(os.path.getsize('hout.webp')//1024,'KB')
