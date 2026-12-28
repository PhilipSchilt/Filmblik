// Rondleiding: komt na het startscherm, bij elke opening tot je hem overslaat, en opnieuw via Instellingen. Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],V=JSON.parse(fs.readFileSync(P+'/films.json')).sort((a,b)=>b.v-a.v);
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const lijst={d:Object.fromEntries(V.slice(0,20).map((f,i)=>[f.id,['seen',i+1]]))};
(async()=>{const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',errs=[];
 const tab=async(c,s='.card:not(.back)')=>{const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));await p.goto(U);await p.waitForSelector(s);return p};
 const open=async(init={},o={viewport:{width:390,height:760}},s)=>{const c=await b.newContext(o);await c.route(/supabase\.co/,r=>r.abort());await c.addInitScript(()=>{try{sessionStorage['gezien-start']=1}catch{}});await c.addInitScript(d=>{if(location.protocol==='about:'||localStorage.klaar)return;localStorage.klaar=1;localStorage['gezien-mijlpaal']=9;for(const k in d)localStorage[k]=typeof d[k]==='string'?d[k]:JSON.stringify(d[k])},init);return tab(c,s)};
 const vis=(p,s)=>p.locator(s).isVisible(),aan=p=>p.waitForSelector('#tour:not([hidden])'),uit=async(p,m)=>{await p.waitForTimeout(900);assert(!await vis(p,'#tour'),m)},kop=p=>p.textContent('#th'),keuzes=p=>p.evaluate(()=>Object.keys(JSON.parse(localStorage['gezien-v1']||'{"d":{}}').d).length);
 // De uitleg past in beeld, bedekt niet wat er oplicht, en wat oplicht ligt echt onder het gat.
 const past=async(p,wat)=>{await p.waitForTimeout(100);const f=await p.evaluate(async()=>{await Promise.all(document.querySelector('#tspot').getAnimations().map(a=>a.finished.catch(()=>{})));const r=s=>document.querySelector(s).getBoundingClientRect(),a=r('#tspot'),b=r('#tbox'),o=[];if(b.left<0||b.top<0||b.right>innerWidth||b.bottom>innerHeight)o.push('uitleg buiten beeld');if(a.left<0||a.right>innerWidth||a.width<40||a.height<30)o.push('gat klopt niet');if(!(b.bottom<=a.top||b.top>=a.bottom))o.push('uitleg over het gat '+[a.top,a.bottom,b.top,b.bottom].map(Math.round));const e=document.querySelector('#tbox');if(e.scrollHeight>e.clientHeight+1)o.push('uitleg moet schuiven');return o});assert.equal(f.join(),'',wat+': '+f)};
 const ALLES=['Swipe door de films','Ratingmodus','Vrienden','Videotheek'];
 await Promise.all([
 // nieuwe gebruiker: pas na het startscherm; daarna elke opening opnieuw, tot 'Volgende keer overslaan'
 (async()=>{const p=await open();await p.waitForSelector('#join:not([hidden])');await uit(p,'niet over het startscherm');await p.click('#jno');await aan(p);
  assert.equal(await p.textContent('#tn'),'1 van 4');assert(!await vis(p,'#tprev'));await p.mouse.click(195,300);await p.mouse.click(300,700);assert.equal(await keuzes(p),0,'app eronder reageert niet');
  for(const t of ALLES){assert.equal(await kop(p),t);await p.click('#tnext')}assert(!await vis(p,'#tour')&&!await vis(p,'#list'));
  await p.click('#acts [data-a=seen]');await p.waitForTimeout(400);assert.equal(await keuzes(p),1,'daarna werkt alles');
  await p.reload();await p.waitForSelector('.card:not(.back)');await uit(p,'herladen telt niet');
  const q=await tab(p.context());await q.click('#jno');await aan(q);assert.equal(await q.isChecked('#tskip'),false);await q.click('.tick:has(#tskip)');await q.click('#tend');assert(!await vis(q,'#tour'));
  const r=await tab(p.context());await r.click('#jno');await uit(r,'overgeslagen');
  // opnieuw via Instellingen, en het vinkje weer uit
  await r.click('#acc');await aan(r);assert.equal(await kop(r),'Uitstraling','eigen uitleg komt ook als de rondleiding is overgeslagen');assert(!await vis(r,'#tskip'));await r.click('#tend');assert(await vis(r,'#account'));if(OUT)await r.screenshot({path:OUT+'/r-instellingen.png'});await r.click('#tagain');await aan(r);assert(!await vis(r,'#account'));assert.equal(await kop(r),ALLES[0]);assert.equal(await r.isChecked('#tskip'),true);await r.uncheck('#tskip');await r.click('#tend');
  const s=await tab(p.context());await s.click('#jno');await aan(s)})(),
 // toetsen
 (async()=>{const p=await open({'gezien-v1':lijst},{viewport:{width:1200,height:800}});await p.click('#jno');await aan(p);await p.keyboard.press('ArrowRight');assert.equal(await kop(p),ALLES[1]);await p.keyboard.press('ArrowLeft');assert.equal(await kop(p),ALLES[0]);await p.keyboard.press('Enter');assert.equal(await kop(p),ALLES[1]);assert.equal(await keuzes(p),20);
  for(let i=0;i<12;i++){await p.keyboard.press('Tab');assert(await p.evaluate(()=>document.activeElement===document.body||!!document.activeElement.closest('#tour')),'focus blijft in de rondleiding')}
  await p.keyboard.press('Escape');assert(!await vis(p,'#tour'));await p.keyboard.press('ArrowRight');await p.waitForTimeout(400);assert.equal(await keuzes(p),21)})(),
 // komt er iets tussendoor, dan wacht hij en gaat verder waar hij was
 (async()=>{const p=await open({'gezien-v1':lijst});await p.click('#jno');await aan(p);await p.click('#tnext');await p.evaluate(()=>{document.querySelector('#mile').hidden=false});await p.waitForSelector('#tour',{state:'hidden'});await p.click('#mgo');await aan(p);assert.equal(await kop(p),ALLES[1])})(),
 // alles gehad, met de ratingmodus uit (leeg scherm) en aan (opnieuw langs geziene films)
 ...[[0,'.empty button'],[1,'.redo .card']].map(async([raten,s])=>{const p=await open({'gezien-raten':raten,'gezien-v1':{d:Object.fromEntries(V.map((f,i)=>[f.id,[i<20?'seen':'no',i+1]]))}},undefined,s);await p.click('#jno');await aan(p);assert.equal(await kop(p),ALLES[1]);assert.equal(await p.textContent('#tn'),'1 van 3');await past(p,'alles gehad')}),
 // Vrienden en Instellingen: elk één keer eigen uitleg, bij het eerste bezoek
 ...[['fh',390,760],['lb',390,760],['',320,568],['fh',320,568],['lb',1200,800],['fh',740,360]].map(async([st,w,h])=>{const n=`${st||'tinder'}-${w}`,p=await open({'gezien-v1':lijst,'gezien-stijl':st,'gezien-tour':'1'},{viewport:{width:w,height:h},deviceScaleFactor:OUT?2:1});await p.click('#jno');await uit(p);
  for(const [k,sluit,koppen] of [['#pal','#pclose',['Vrienden toevoegen','Jouw profielfoto','Je vrienden']],['#acc','#aclose',['Uitstraling','Film- en seriekast','Mijn streamingdiensten','Letterboxd en andere sites','Account']]]){await p.click(k);await aan(p);
   for(const [i,t] of koppen.entries()){assert.equal(await kop(p),t);await past(p,n+' '+t);assert(await p.evaluate(()=>{const r=document.querySelector('#tspot').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}),'gat buiten beeld: '+n+' '+t);if(OUT)await p.screenshot({path:`${OUT}/u-${n}-${k.slice(1)}-${i+1}.png`});await p.click('#tnext')}
   assert(!await vis(p,'#tour'));assert(await vis(p,sluit),'scherm blijft open');await p.click(sluit);await p.click(k);await uit(p,'maar één keer');await p.click(sluit)}
  await p.reload();await p.waitForSelector('.card:not(.back)');await p.click('#acc');await uit(p,'ook niet na herladen');
  if(w===390){await p.click('#tagain');await aan(p);assert.equal(await kop(p),ALLES[0]);await p.click('#tend');await p.click('#pal');await aan(p);assert.equal(await kop(p),'Vrienden toevoegen','na opnieuw bekijken weer')}}),
 // met een vriend: ook samen kijken
 (async()=>{const p=await open({'gezien-v1':lijst,'gezien-tour':'1','gezien-vrienden':{id:'aaaaaaaaaaaa',name:'Jij',nt:1,f:{bbbbbbbbbbbb:{n:'Bo',s:'VVVV',w:'',a:1,t:1}}}});await p.click('#jno');await p.click('#pal');await aan(p);for(const t of ['Vrienden toevoegen','Jouw profielfoto','Samen kijken','Je vrienden']){assert.equal(await kop(p),t);await past(p,'vriend '+t);if(OUT)await p.screenshot({path:`${OUT}/v-${t.slice(0,5)}.png`});await p.click('#tnext')}assert(!await vis(p,'#tour'))})(),
 // weg voordat het klaar is: de volgende keer opnieuw; inloggen vanaf een ander scherm geeft geen uitleg
 (async()=>{const p=await open({'gezien-raten':0,'gezien-v1':lijst,'gezien-tour':'1'});await p.click('#jin');await uit(p,'niet bij inloggen');await p.click('#aclose');await p.click('#jno');await p.click('#pal');await aan(p);await p.evaluate(()=>{document.querySelector('#friends').hidden=true});await p.waitForSelector('#tour',{state:'hidden'});await p.click('#acts [data-a=seen]');await p.click('#pal');await aan(p);await p.keyboard.press('Escape');assert(await vis(p,'#friends')&&!await vis(p,'#tour'))})(),
 // elke stap past, in beide stijlen en op elk formaat
 ...[['lb',390,760],['',390,760],['lb',320,568],['',320,568],['lb',834,1194],['lb',1200,800],['',1200,800],['fh',390,760],['fh',320,568],['fh',1200,800]].map(async([st,w,h])=>{const n=`${st||'tinder'}-${w}`,p=await open({'gezien-v1':lijst,'gezien-stijl':st},{viewport:{width:w,height:h},deviceScaleFactor:OUT?2:1});await p.click('#jno');await aan(p);
  for(const [i,t] of ALLES.entries()){assert.equal(await kop(p),t);await past(p,n+' '+t);if(OUT)await p.screenshot({path:`${OUT}/r-${n}-${i+1}.png`});if(i<3)await p.click('#tnext')}
  await p.click('#tprev');assert.equal(await kop(p),ALLES[2])}),
 ]);
 assert.deepEqual(errs,[]);console.log('rondleiding ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,600),(e.stack.match(/rondleiding\.js:\d+:\d+/)||[])[0]);process.exit(1)})
