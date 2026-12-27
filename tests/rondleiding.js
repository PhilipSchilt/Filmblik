// Rondleiding: komt na het startscherm, bij elke opening tot je hem overslaat, en opnieuw via Instellingen. Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],V=JSON.parse(fs.readFileSync(P+'/films.json')).sort((a,b)=>b.v-a.v);
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const lijst={d:Object.fromEntries(V.slice(0,20).map((f,i)=>[f.id,['seen',i+1]]))};
(async()=>{const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',errs=[];
 const tab=async(c,s='.card:not(.back)')=>{const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));await p.goto(U);await p.waitForSelector(s);return p};
 const open=async(init={},o={viewport:{width:390,height:760}},s)=>{const c=await b.newContext(o);await c.route(/supabase\.co/,r=>r.abort());await c.addInitScript(d=>{if(location.protocol==='about:'||localStorage.klaar)return;localStorage.klaar=1;localStorage['gezien-vraag']=999;localStorage['gezien-mijlpaal']=9;for(const k in d)localStorage[k]=typeof d[k]==='string'?d[k]:JSON.stringify(d[k])},init);return tab(c,s)};
 const vis=(p,s)=>p.locator(s).isVisible(),aan=p=>p.waitForSelector('#tour:not([hidden])'),uit=async(p,m)=>{await p.waitForTimeout(900);assert(!await vis(p,'#tour'),m)},kop=p=>p.textContent('#th'),keuzes=p=>p.evaluate(()=>Object.keys(JSON.parse(localStorage['gezien-v1']||'{"d":{}}').d).length);
 // De uitleg past in beeld, bedekt niet wat er oplicht, en wat oplicht ligt echt onder het gat.
 const past=async(p,wat)=>{await p.waitForTimeout(320);const f=await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),a=r('#tspot'),b=r('#tbox'),o=[];if(b.left<0||b.top<0||b.right>innerWidth||b.bottom>innerHeight)o.push('uitleg buiten beeld');if(a.left<0||a.right>innerWidth||a.width<40||a.height<40)o.push('gat klopt niet');if(!(b.bottom<=a.top||b.top>=a.bottom))o.push('uitleg over het gat');const e=document.querySelector('#tbox');if(e.scrollHeight>e.clientHeight+1)o.push('uitleg moet schuiven');return o});assert.deepEqual(f,[],wat)};
 const ALLES=['Swipe door de films','Ratingmodus','Filter','Series','Vrienden','Mijn films','Letterboxd en andere sites','Je filmkast','Sterren geven','Instellingen'],NIEUW=ALLES.filter(x=>x!=='Sterren geven');
 await Promise.all([
 // nieuwe gebruiker: pas na het startscherm en de uitleg; daarna elke opening opnieuw, tot 'Volgende keer overslaan'
 (async()=>{const p=await open();await p.waitForSelector('#join:not([hidden])');await uit(p,'niet over het startscherm');await p.click('#jno');await uit(p,'niet over het welkom');await p.click('#nolb');await aan(p);
  assert.equal(await p.textContent('#tn'),'1 van 9');assert(!await vis(p,'#tprev'));await p.mouse.click(195,300);await p.mouse.click(300,700);assert.equal(await keuzes(p),0,'app eronder reageert niet');
  for(const t of NIEUW){assert.equal(await kop(p),t);await p.click('#tnext')}assert(!await vis(p,'#tour')&&!await vis(p,'#list'));
  await p.click('#acts [data-a=seen]');await p.waitForTimeout(400);assert.equal(await keuzes(p),1,'daarna werkt alles');
  await p.reload();await p.waitForSelector('.card:not(.back)');await uit(p,'herladen telt niet');
  const q=await tab(p.context());await q.click('#jno');await aan(q);assert.equal(await q.isChecked('#tskip'),false);await q.click('.tick:has(#tskip)');await q.click('#tend');assert(!await vis(q,'#tour'));
  const r=await tab(p.context());await r.click('#jno');await uit(r,'overgeslagen');
  // opnieuw via Instellingen, en het vinkje weer uit
  await r.click('#acc');if(OUT)await r.screenshot({path:OUT+'/r-instellingen.png'});await r.click('#tagain');await aan(r);assert(!await vis(r,'#account'));assert.equal(await kop(r),NIEUW[0]);assert.equal(await r.isChecked('#tskip'),true);await r.uncheck('#tskip');await r.click('#tend');
  const s=await tab(p.context());await s.click('#jno');await aan(s)})(),
 // toetsen
 (async()=>{const p=await open({'gezien-v1':lijst},{viewport:{width:1200,height:800}});await p.click('#jno');await aan(p);await p.keyboard.press('ArrowRight');assert.equal(await kop(p),ALLES[1]);await p.keyboard.press('ArrowLeft');assert.equal(await kop(p),ALLES[0]);await p.keyboard.press('Enter');assert.equal(await kop(p),ALLES[1]);assert.equal(await keuzes(p),20);
  for(let i=0;i<12;i++){await p.keyboard.press('Tab');assert(await p.evaluate(()=>document.activeElement===document.body||!!document.activeElement.closest('#tour')),'focus blijft in de rondleiding')}
  await p.keyboard.press('Escape');assert(!await vis(p,'#tour'));await p.keyboard.press('ArrowRight');await p.waitForTimeout(400);assert.equal(await keuzes(p),21)})(),
 // komt er iets tussendoor, dan wacht hij en gaat verder waar hij was
 (async()=>{const p=await open({'gezien-v1':lijst});await p.click('#jno');await aan(p);await p.click('#tnext');await p.evaluate(()=>{document.querySelector('#ask').hidden=false});await p.waitForSelector('#tour',{state:'hidden'});await p.click('#askno');await aan(p);assert.equal(await kop(p),ALLES[1])})(),
 // alles gehad: geen uitleg over swipen, wel de rest
 (async()=>{const p=await open({'gezien-v1':{d:Object.fromEntries(V.map((f,i)=>[f.id,[i<20?'seen':'no',i+1]]))}},undefined,'.empty button');await p.click('#jno');await aan(p);assert.equal(await kop(p),ALLES[1]);assert.equal(await p.textContent('#tn'),'1 van 9');await past(p,'alles gehad')})(),
 // elke stap past, in beide stijlen en op elk formaat
 ...[['lb',390,760],['',390,760],['lb',320,568],['',320,568],['lb',834,1194],['lb',1200,800],['',1200,800]].map(async([st,w,h])=>{const n=`${st||'tinder'}-${w}`,p=await open({'gezien-v1':lijst,'gezien-stijl':st},{viewport:{width:w,height:h},deviceScaleFactor:OUT?2:1});await p.click('#jno');await aan(p);
  for(const [i,t] of ALLES.entries()){assert.equal(await kop(p),t);await past(p,n+' '+t);if(OUT)await p.screenshot({path:`${OUT}/r-${n}-${i+1}.png`});assert.equal(await vis(p,'#list'),i>5&&i<9,'Mijn films open bij '+t);if(i<9)await p.click('#tnext')}
  await p.click('#tprev');assert.equal(await kop(p),ALLES[8]);for(let i=0;i<3;i++)await p.click('#tprev');assert(!await vis(p,'#list'),'terug uit Mijn films')}),
 ]);
 assert.deepEqual(errs,[]);console.log('rondleiding ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,600),(e.stack.match(/rondleiding\.js:\d+:\d+/)||[])[0]);process.exit(1)})
