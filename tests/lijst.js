// Bibliotheek in Mijn lijst en de testmodus. In de testmodus mag niets van de echte lijst veranderen, ook niet online.
// Slaat de accountvraag over; die staat in account.js.
const zonderVraag=b=>{const n=b.newContext.bind(b);b.newContext=async o=>{const c=await n(o);await c.addInitScript(()=>{try{sessionStorage['gezien-start']=sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1,localStorage['gezien-uitleg']='{"friends":1,"account":1}',localStorage['gezien-raten']??=0;}catch{}});return c};b.newPage=async o=>(await b.newContext(o)).newPage();return b};
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],F=JSON.parse(fs.readFileSync(P+'/films.json'));
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
// Alle films zijn al gehad: 300 op Letterboxd, de rest geswiped.
const L={s:F.slice(0,250).map(f=>f.id),w:F.slice(250,300).map(f=>f.id),n:260,t:5},D={};F.slice(300).forEach((f,i)=>D[f.id]=[i<150?'seen':i<200?'watch':'no',1000+i]);
const S={d:D,w:{bias:-1.4,pop:.8,rec:.7,not:-.7,genre:.7,decade:.7,lang:.6,coll:1.6,people:.3},wt:9};
(async()=>{const b=await chromium.launch().then(zonderVraag);
 const run=async(naam,o)=>{const docs={'swipes/main':structuredClone(S),'swipes/letterboxd':L},sets=[],c=await b.newContext(o);
  await c.exposeFunction('_set',(p,d)=>{sets.push([p,d]);docs[p]=d});await c.exposeFunction('_get',p=>docs[p]);
  await c.addInitScript(()=>{window._cb={};window.claude={use:async n=>n==='db'?{doc:p=>({set:d=>_set(p,d),onSnapshot:cb=>{_cb[p]=cb;_get(p).then(d=>cb({exists:!!d,data:()=>d,metadata:{fromCache:false}}))}})}:n==='user'?{isOwner:async()=>true,id:async()=>'u'}:null}});
  const p=await c.newPage(),e=[];p.setDefaultTimeout(6000);p.on('pageerror',x=>e.push(x.message));p.on('response',r=>r.status()>=400&&e.push(r.url()));const shot=n=>OUT&&p.screenshot({path:`${OUT}/${n}-${naam}.png`}),local=()=>p.evaluate(()=>JSON.stringify([localStorage['gezien-v1'],localStorage['gezien-lb'],localStorage['gezien-filter']]));
  await p.goto('http://localhost:'+srv.address().port);await p.waitForSelector('.empty button');await p.waitForTimeout(300);await shot('l0');
  // bibliotheek
  await p.click('#open');await p.waitForTimeout(700);assert.equal(await p.textContent('[data-t=seen]'),'Gezien 400');assert.equal(await p.textContent('[data-t=watch]'),'Watchlist 100');await shot('l1');assert(await p.evaluate(()=>{const t=document.querySelector('#tabs');return t.scrollWidth<=t.clientWidth}),'tabjes passen');
  const n0=await p.locator('#grid button').count();assert.equal(n0,60);await p.evaluate(()=>document.querySelector('#list').scrollTo(0,99999));await p.waitForTimeout(400);assert(await p.locator('#grid button').count()>n0,'laadt meer bij scrollen');
  const live=await p.evaluate(()=>[...document.querySelectorAll('#grid button')].filter(x=>x.style.backgroundImage).length),all=await p.locator('#grid button').count();assert(live>0&&live<all,'alleen posters in beeld zijn geladen');
  await p.selectOption('#sort','title');const tt=await p.locator('#grid button').first().getAttribute('title');const st=F.filter(f=>L.s.includes(f.id)||D[f.id]?.[0]==='seen').sort((a,b)=>a.t.localeCompare(b.t,'nl',{numeric:true}))[0];assert.equal(tt,`${st.t} (${st.y})`);
  const w=F[305];await p.fill('#lq',w.t);await p.waitForTimeout(150);const cel=p.locator(`#grid [data-i="305"]`);assert(await cel.isVisible());
  await cel.click();await p.waitForTimeout(500);assert(await p.locator('#lib #info').isVisible());assert.equal(await p.textContent('.about h2'),w.t+' '+w.y);await shot('l2');
  await p.click('.about [data-k=watch]');await p.click('#iclose');assert(await p.locator('#lib').isHidden());assert.equal(await p.textContent('[data-t=seen]'),'Gezien 399');assert.equal(await cel.locator('.badge').textContent(),'Watchlist');
  // zoeken gaat door alle films, ook die je nog niet had geswiped; een tabblad haalt de zoekterm weg
  const vrij=F.find(f=>!D[f.id]&&!L.s.includes(f.id)&&!L.w.includes(f.id));if(vrij){await p.fill('#lq',vrij.t);assert(await p.isVisible(`#grid [data-i="${F.indexOf(vrij)}"]`));assert.equal(await p.locator('#tabs [aria-pressed=true]').count(),0)}
  await p.click('[data-t=seen]');assert.equal(await p.inputValue('#lq'),'');
  await p.click('[data-t=no]');assert.match(await p.textContent('[data-t=no]'),/ \d{4}$/);await p.fill('#lq','zzzzqq');assert(await p.locator('#none').isVisible());await p.fill('#lq','');
  // een film van Letterboxd weghalen uit gezien, terugzetten en weer weghalen
  const lb=F[10],knop=p.locator('#grid [data-i="10"]'),tel=async()=>p.textContent('[data-t=seen]');await p.click('[data-t=seen]');await p.fill('#lq',lb.t);await knop.click();assert.match(await p.textContent('.about'),/komt van je Letterboxd/);assert.equal(await p.getAttribute('.about [data-k=seen]','aria-pressed'),'true');await p.waitForTimeout(400);await shot('l7');
  await p.click('.about [data-k=no]');assert.equal(await p.getAttribute('.about [data-k=seen]','aria-pressed'),'false');await p.click('#iclose');assert.equal(await tel(),'Gezien 398');assert.equal(await knop.locator('.badge').textContent(),'Niet gezien');
  await knop.click();await p.click('.about [data-k=seen]');await p.click('#iclose');assert.equal(await tel(),'Gezien 399');await knop.click();await p.click('.about [data-k=no]');await p.click('#iclose');assert.equal(await tel(),'Gezien 398');
  // een nieuwe export met die film erin zet hem niet terug; de andere films wel
  const bestand=path.join(require('os').tmpdir(),`watched-${naam}-${process.pid}.csv`);fs.writeFileSync(bestand,'Date,Name,Year,Letterboxd URI\n'+F.slice(0,250).map(f=>`2026-01-01,"${(f.n==='nl'?f.o:f.t).replace(/"/g,'""')}",${f.y},x`).join('\n'));
  await p.click('#acc');await p.click('#lead');await p.setInputFiles('#export input[type=file]',bestand);await p.waitForTimeout(500);fs.unlinkSync(bestand);const na=await p.evaluate(id=>[JSON.parse(localStorage['gezien-lb']).s.includes(id),JSON.parse(localStorage['gezien-v1']).d[id][0]],lb.id);assert.deepEqual(na,[true,'no'],'eigen keuze blijft na nieuwe export');if(await p.locator('#export').isVisible())await p.click('#xclose');await p.click('#open');await p.fill('#lq',lb.t);assert.equal(await knop.locator('.badge').textContent(),'Niet gezien');await p.fill('#lq','');
  // terug naar het begin
  await p.fill('#lq',lb.t);await knop.click();await p.click('.about [data-k=seen]');await p.click('#iclose');await p.fill('#lq','');
  await p.click('#acc');await p.click('#lead');await p.waitForTimeout(1200);await shot('l3');
  // testmodus
  const voor=await local(),online=JSON.stringify(docs),aantal=sets.length;
  // stoppen kan meteen
  await p.click('[data-test]');await p.click('#tstop');assert(await p.locator('.empty').isVisible());assert.equal(await local(),voor);
  await p.click('.empty .go');assert(await p.isVisible('#testbar'));for(const x of ['#acc','#lead'])await p.click(x);await p.click('#tstop');assert(await p.locator('#export').isHidden());await p.click('#acc');await p.click('#lead');
  await p.click('[data-test]');assert(await p.isHidden('#export')&&await p.isHidden('#account'));assert(await p.locator('#testbar').isVisible());await p.waitForTimeout(400);await shot('l4');
  for(let i=0;i<30;i++){await p.click('#acts [data-a=seen]');await p.waitForTimeout(25)}
  await p.click('#mgo');
  await p.click('#filter');await p.click('#genres >> text=Horror');await p.click('#fgo');
  // intussen komt er vanaf een ander toestel iets binnen
  const nieuw=F[4000];await p.evaluate(([d,id])=>{d.d[id]=['seen',9e12];_cb['swipes/main']({exists:true,data:()=>d,metadata:{fromCache:false}})},[docs['swipes/main'],nieuw.id]);
  await p.click('#open');assert.match(await p.textContent('[data-t=seen]'),/^Gezien 30$/);await p.click('#close');await p.waitForTimeout(1200);
  assert.equal(await local(),voor,'testmodus schrijft niets op het toestel');assert.equal(JSON.stringify(docs),online,'testmodus schrijft niets online');assert.equal(sets.length,aantal);
  await p.click('#tstop');assert(await p.locator('#testbar').isHidden());assert.equal(await p.textContent('#filter'),'Filter');assert(await p.locator('.empty').isVisible());
  await p.click('#open');assert.equal(await p.textContent('[data-t=seen]'),'Gezien 400','wijziging van ander toestel komt alsnog binnen');
  await p.waitForTimeout(1100);const d=docs['swipes/main'].d;assert.equal(Object.keys(d).length,Object.keys(D).length+1);assert.equal(d[w.id][0],'watch');assert.deepEqual(e,[]);console.log(naam,'ok');await c.close()};
 const r=await Promise.allSettled([run('iphone',devices['iPhone 14']),run('klein',{viewport:{width:360,height:560},hasTouch:true,isMobile:true}),run('computer',{viewport:{width:1200,height:800}})]);
 r.forEach(x=>x.reason&&console.log('FOUT',x.reason.message.slice(0,500)));process.exit(r.some(x=>x.reason)?1:0)})()
