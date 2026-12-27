// Filmstills: tussen de informatie van een film en een serie, en op de achterkant en in het boekje van een dvd en een boxset.
// De beelden van TMDB zijn nagemaakt; de echte lijsten in stills/ worden wel gecontroleerd. Zonder TMDB werkt alles gewoon door.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],ECHT=process.argv[3]==='echt';
const lees=f=>JSON.parse(fs.readFileSync(P+'/'+f)),F=lees('films.json'),S=lees('series.json'),V=[...F].sort((a,b)=>b.v-a.v);
const blad=(k,n,per)=>Array.from({length:Math.ceil(n/per)},(_,j)=>lees(`stills/${k}${j}.json`)).flat(),sf=blad('f',F.length,256),ss=blad('s',S.length,64);
assert.equal(sf.length,F.length,'draai tools/stills.py');assert.equal(ss.length,S.length,'draai tools/stills.py');ss.forEach((l,i)=>assert.equal(l.length,S[i].s.length,'seizoenen van '+S[i].t+': draai tools/stills.py'));
for(const l of [...sf,...ss.flat()]){assert(l.length<=4&&new Set(l).size===l.length);assert(l.every(p=>/^[A-Za-z0-9]+$/.test(p)))}
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const beeld=u=>{let h=0;for(const c of u)h=(h*31+c.charCodeAt(0))%360;return `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="439"><rect width="780" height="439" fill="hsl(${h} 50% 45%)"/></svg>`};
(async()=>{const b=await chromium.launch(),film=V.find(f=>sf[F.indexOf(f)].length===4),fi=F.indexOf(film),si=S.findIndex((s,i)=>s.s.length>2&&ss[i][0].length===4&&ss[i][1].length>=3),serie=S[si];
 // een doos pakken: achterkant en boekje
 const paden=(p,s)=>p.$$eval(s,l=>l.map(x=>x.src.split('/').pop().replace('.jpg','')));
 const doos=async(p,id,l,x)=>{const st=()=>p.evaluate(()=>document.querySelector('#kast').state());await p.waitForFunction(()=>{const s=document.querySelector('#kast')?.state?.();return s&&!s.intro&&!s.fly});
   for(let k=0;k<3&&!(await st()).held;k++){const a=await p.evaluate(i=>document.querySelector('#kast').where(i),id);await p.mouse.click(...a);await p.waitForFunction(()=>!document.querySelector('#kast').state().fly);await p.waitForTimeout(150)}
   await p.waitForFunction(()=>document.querySelector('#kast').state().phase===1);if(l.length)await p.waitForSelector('#kast .beeld.st',{state:'attached'});else await p.waitForTimeout(500);
   assert.deepEqual(await paden(p,'#kast .beeld .scene'),l.slice(0,3));assert.deepEqual(await paden(p,'#kast .boekje .scene'),l.slice(3));if(!l.length)assert.equal(await p.locator('#kast .beeld canvas').count(),1,'zonder stills blijft de poster staan');
   await p.click('#kast .kb button:text-is("Omdraaien")');await p.waitForFunction(()=>document.querySelector('#kast .tekst .info').textContent.length>30);await p.waitForTimeout(900);
   assert(await p.evaluate(()=>{const t=document.querySelector('#kast .tekst'),i=t.querySelector('.info'),v=t.querySelector('.voet');return i.offsetHeight>30&&v.offsetTop+v.offsetHeight<=t.clientHeight+1&&i.offsetTop+i.offsetHeight<=v.offsetTop+1}),'tekst past op de achterkant');if(OUT)await p.screenshot({path:`${OUT}/stills-${x}-achter.png`});
   if(await p.locator('#kast .kb button:text-is("Openen")').isVisible()){await p.click('#kast .kb button:text-is("Openen")');await p.waitForTimeout(1100);if(OUT)await p.screenshot({path:`${OUT}/stills-${x}-open.png`})}
   await p.click('#kast .kb button:text-is("Zet terug")');await p.waitForFunction(()=>!document.querySelector('#kast').state().held)};
 const run=async(naam,stijl,w,h,weg)=>{const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:OUT?2:1}),p=await c.newPage(),e=[],q=[];p.setDefaultTimeout(9000);p.on('pageerror',x=>e.push(x.message));p.on('request',r=>r.url().includes('image.tmdb.org')&&q.push(r.url()));
  if(!ECHT)await c.route(/image\.tmdb\.org/,r=>weg?r.abort():r.fulfill({contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},body:beeld(r.request().url())}));if(weg)await c.route(/\/stills\//,r=>r.fulfill({status:404,body:''}));
  await p.addInitScript(([d,sd,st])=>{localStorage['gezien-v1']=JSON.stringify({d});if(!localStorage['gezien-series'])localStorage['gezien-series']=JSON.stringify(sd);localStorage['gezien-stijl']=st;sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1;localStorage['gezien-mijlpaal']=9},[{[film.id]:['seen',1]},{},stijl]);
  const shot=k=>OUT&&p.screenshot({path:`${OUT}/stills-${naam}-${k}.png`});
  await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForSelector('.card:not(.back)');await p.click('#open');await p.click(`#grid [data-i="${fi}"]`).catch(()=>p.click('#grid button'));await p.waitForSelector('#info .about ul');
  if(weg){await p.waitForTimeout(400);assert.equal(await p.locator('#info .scene').count(),0)}
  else{await p.waitForFunction(()=>document.querySelectorAll('#info .scene').length===3);assert.deepEqual(await paden(p,'#info .scene'),sf[fi].slice(0,3));
   assert(await p.$$eval('#info .scene',l=>l.every(x=>x.offsetWidth>200&&Math.abs(x.offsetWidth/x.offsetHeight-16/9)<.02)),'verhouding klopt');assert(await p.evaluate(()=>{const n=document.querySelector('#info');return n.scrollWidth<=n.clientWidth}));
   await p.waitForTimeout(ECHT?1500:100);await p.$eval('#info .scene',x=>x.scrollIntoView({block:'center'}));await p.waitForTimeout(300);await shot('info')}
  await p.click('#iclose').catch(()=>p.keyboard.press('Escape'));
  await p.click('#kastknop');await doos(p,film.id,weg?[]:sf[fi],naam+'-dvd');await p.click('#kast .kt button:text-is("Terug")');
  assert.deepEqual(e,[]);const zwaar=q.filter(u=>/w780/.test(u)).length;await c.close();console.log(naam,'ok',q.length,'beelden, waarvan',zwaar,'groot')};
 // series: informatie met alleen seizoen 1, boxset met de stills van dat seizoen, en niets bij een seizoen dat je nog moet zien
 const reeks=async()=>{const c=await b.newContext({viewport:{width:390,height:760},deviceScaleFactor:OUT?2:1}),p=await c.newPage(),e=[];p.setDefaultTimeout(9000);p.on('pageerror',x=>e.push(x.message));if(!ECHT)await c.route(/image\.tmdb\.org/,r=>r.fulfill({contentType:'image/svg+xml',body:beeld(r.request().url())}));
  await p.addInitScript(sd=>{localStorage['gezien-series']=JSON.stringify(sd);sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1},{[serie.id]:['seen',1,1,serie.s[0],0,0]});
  await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForSelector('.card:not(.back)');await p.click('#ser');await p.click('[data-st=mine]');await p.click(`#smine [data-i="${si}"]`);await p.waitForFunction(()=>document.querySelectorAll('#sinfo .scene').length===3);
  assert.deepEqual(await paden(p,'#sinfo .scene'),ss[si][0].slice(0,3),'alleen seizoen 1');await p.waitForTimeout(ECHT?1500:100);await p.$eval('#sinfo .scene',x=>x.scrollIntoView({block:'center'}));await p.waitForTimeout(300);if(OUT)await p.screenshot({path:OUT+'/stills-serie-info.png'});
  await p.click('#sdclose');await p.click('#skastknop');await doos(p,si*100+1,ss[si][0],'serie-box');await doos(p,si*100+2,[],'serie-slot');assert.deepEqual(e,[]);await c.close();console.log('serie ok')};
 const R=await Promise.allSettled([run('iphone','lb',390,760),run('klein','',360,560),run('computer','fh',1200,800),run('zonder','lb',390,760,true),reeks()]);R.forEach(x=>x.reason&&console.log('FOUT',x.reason.message.slice(0,500),(x.reason.stack.match(/stills\.js:\d+:\d+/)||[])[0]));process.exit(R.some(x=>x.reason)?1:0)})().catch(e=>{console.log('FOUT',e.message.slice(0,500));process.exit(1)});
