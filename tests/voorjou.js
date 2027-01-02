// Aanbevolen voor jou: films en series die passen bij wat je hebt gezien, je sterren en je watchlist. Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],lees=n=>JSON.parse(fs.readFileSync(path.join(P,n))),F=lees('films.json'),SER=lees('series.json');
const srv=require('http').createServer((q,r)=>{const u=q.url.split('?')[0],f=path.join(P,u==='/'?'index.html':u);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const film=(t,y)=>{const f=F.find(f=>f.t===t&&(!y||f.y===y));assert(f,t);return f},serie=t=>{const f=SER.find(f=>f.t===t);assert(f,t);return f};
// Fan van horror, met een hekel aan superhelden.
const goed=['The Shining','Hereditary','Midsommar','Get Out','The Thing','Alien'].map(t=>film(t)),slecht=['The Avengers','Iron Man','Thor'].map(t=>film(t)),wil=film('The Exorcist'),nee=film('Psycho',1960);
const v1={d:Object.fromEntries([...goed,...slecht].map(f=>[f.id,['seen',5]]).concat([[wil.id,['watch',5]],[nee.id,['no',5]]])),r:Object.fromEntries([...goed.slice(1).map((f,i)=>[f.id,[5,5,i===0?1:0]]),...slecht.map(f=>[f.id,[1,5,0]])])};
const reeks=['Breaking Bad','The Wire','Fargo','True Detective','Better Call Saul'].map(serie),s1=Object.fromEntries(reeks.map((f,i)=>[f.id,i<4?['seen',5,f.s.length,f.s.at(-1),5,0]:['watch',5,0,0,0,0]]));
(async()=>{const b=await chromium.launch(),errs=[];
 const mk=async(set={},o={})=>{const c=await b.newContext({...devices['iPhone 14'],...o});await c.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
  await c.addInitScript(d=>{sessionStorage['gezien-start']=sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1;localStorage['gezien-uitleg']='{"friends":1,"account":1}';localStorage['gezien-mijlpaal']=1;for(const k in d)localStorage[k]??=typeof d[k]==='string'?d[k]:JSON.stringify(d[k])},{'gezien-v1':v1,'gezien-series':s1,...set});
  const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForSelector('#stage .card:not(.back)');await p.click('#open');return p};
 const klaar=p=>p.waitForFunction(()=>document.querySelector('#vjuit .grid')&&!document.querySelector('#vjmsg').textContent),open=async(p,k='films')=>{if(k==='series')await p.click('[data-v=series]');await p.click('#vj'+k);await klaar(p)};
 const ids=(p,q='#vjuit button[data-i]')=>p.$$eval(q,l=>l.map(e=>+e.dataset.i)),shot=async(p,n)=>{if(OUT){await p.waitForTimeout(700);await p.screenshot({path:`${OUT}/voorjou-${n}.png`})}};
 await Promise.all([
 // films, in alle stijlen
 ...['fh','lb',''].map(async st=>{const p=await mk({'gezien-stijl':st});await shot(p,'knop-'+(st||'tinder'));await open(p);
  const l=await ids(p),top=await ids(p,'#vjuit .grid button'),ken=new Set([...goed,...slecht,wil].map(f=>f.id));
  assert.equal(top.length,12);assert(l.every(i=>!ken.has(F[i].id)),'niets wat je al kent');assert.equal(new Set(l).size,l.length,'niets dubbel');
  assert(top.filter(i=>F[i].g.includes(27)).length>=6,'horrorfan krijgt horror: '+top.map(i=>F[i].t));
  assert((await p.$$eval('#vjuit h3',l=>l.slice(1).map(e=>e.textContent))).every(t=>!slecht.some(f=>t.includes(f.t+' '))),'geen rij bij wat je slecht vond');
  assert((await p.locator('#vjuit .tiprij').count())>=3);assert(await p.evaluate(()=>document.querySelector('#voorjou').scrollWidth<=innerWidth));
  // van een filmreeks het eerste deel dat je nog niet zag
  for(const i of l)if(F[i].c)assert(!F.some(f=>f.c===F[i].c&&f.y<F[i].y&&!([...goed,...slecht].includes(f))),'eerst een eerder deel: '+F[i].t);
  await shot(p,'films-'+(st||'tinder'));
  // op je watchlist zetten: blijft staan met een label; na opnieuw openen is hij weg
  const i=top[1];await p.click(`#vjuit .grid [data-i="${i}"]`);await p.click('.about [data-k=watch]');await p.keyboard.press('Escape');assert(await p.isVisible('#voorjou')&&await p.isHidden('#lib'));await p.waitForSelector(`#vjuit .grid [data-i="${i}"] .badge`);
  assert.deepEqual(await ids(p,'#vjuit .grid button'),top);assert.equal(await p.textContent(`#vjuit .grid [data-i="${i}"] .badge`),'Watchlist');
  await p.click('#vjuit >> text=Toon meer');await p.waitForFunction(()=>document.querySelectorAll('#vjuit .grid button').length===36);
  await p.keyboard.press('Escape');assert(await p.isHidden('#voorjou')&&await p.isVisible('#list'));await open(p);assert(!(await ids(p)).includes(i));
  // wissel naar series, en terug in de Videotheek staat Series dan ook open
  await p.click('[data-vj=series]');await p.waitForFunction(()=>document.querySelector('#vjuit .grid button')?.title&&!document.querySelector('#vjmsg').textContent&&document.querySelector('[data-vj=series]').ariaPressed==='true');
  const sl=await ids(p),sk=new Set(reeks.map(f=>f.id));assert(sl.length>12&&sl.every(i=>SER[i]&&!sk.has(SER[i].id)));await shot(p,'series-'+(st||'tinder'));
  const j=sl[0];await p.click(`#vjuit .grid [data-i="${j}"]`);assert(await p.isVisible('#sdetail'));await p.click('#sinfo .chips >> text=Watchlist');await p.keyboard.press('Escape');assert(await p.isHidden('#sdetail')&&await p.isVisible('#voorjou'));await p.waitForSelector(`#vjuit .grid [data-i="${j}"] .badge`);
  await p.keyboard.press('Escape');assert(await p.isHidden('#voorjou')&&await p.isVisible('#vjseries'));
  await p.click('#vjseries');await klaar(p);await p.click('#swipe');assert(await p.isHidden('#voorjou')&&await p.isHidden('#list'))}),
 // te weinig gekozen: uitleg in plaats van een gok
 (async()=>{const p=await mk({'gezien-v1':{d:{[goed[0].id]:['seen',5]}},'gezien-series':{}},{viewport:{width:320,height:568}});await p.click('#vjfilms');await p.waitForFunction(()=>/minstens 5 films/.test(document.querySelector('#vjmsg').textContent));await p.click('[data-vj=series]');await p.waitForFunction(()=>/minstens 5 series/.test(document.querySelector('#vjmsg').textContent));await shot(p,'leeg')})(),
 // alleen op mijn diensten
 (async()=>{const W=lees('waar.json'),p=await mk({'gezien-diensten':[8],'gezien-alleen':1});await open(p);const l=await ids(p);assert(l.length&&l.every(i=>(W.f[F[i].id]?.[0]||[]).some(k=>W.d[k][0]===8)),'alles staat op Netflix');await p.click('#vjwaar [data-m]');await klaar(p);assert((await ids(p)).some(i=>!l.includes(i)))})(),
 // Engels
 (async()=>{const p=await mk({'gezien-taal':'en'});await open(p);const t=await p.evaluate(()=>[...document.querySelectorAll('#voorjou h2,#voorjou p,#vjuit h3,#voorjou .pill,#voorjou .alt,#vjfilms')].map(e=>e.textContent).join(' | '));assert(/Recommended for you/.test(t)&&/Because/.test(t)&&!/Omdat|Voor jou|Aanbevolen|Terug|Toon meer|watchlist staat/.test(t),t)})(),
 ]);assert.deepEqual(errs,[]);console.log('voorjou ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,700),(e.stack.match(/voorjou\.js:\d+:\d+/)||[])[0]);process.exit(1)});
