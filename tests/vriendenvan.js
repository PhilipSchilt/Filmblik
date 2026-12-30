// De vrienden van een vriend bekijken en toevoegen. Nodig: PSQL (zie pg.sh). Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert'),{execFileSync}=require('child_process');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],PS=process.env.PSQL?.split(' '),F=JSON.parse(fs.readFileSync(P+'/films.json'));
if(!PS){console.log('vriendenvan overgeslagen: zonder PSQL valt er niets te testen');process.exit(0)}
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const sql=t=>execFileSync(PS[0],[...PS.slice(1),'-qAt','-v','ON_ERROR_STOP=1'],{input:t}).toString().trim();
const rpc=(fn,a)=>sql(`set role anon; select ${fn}(${Object.entries(a).filter(([,v])=>v!=null).map(([k,v])=>`${k} => '${(typeof v==='object'?JSON.stringify(v):String(v)).replace(/'/g,"''")}'`).join(',')});`);
const J=(fn,a)=>JSON.parse(rpc(fn,a)),X=Date.now().toString(36);
(async()=>{const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',errs=[];let stuk='';
 const maak=n=>({n:n+X,token:J('tb_signup',{name:n+X,pw:'popcorn1'}).token}),anna=maak('Anna'),bram=maak('Bram'),cas=maak('Cas'),dora=maak('Dora'),eva=maak('Eva');
 for(const w of [anna,bram,cas,dora,eva])w.id=sql(`select id from app.account where name='${w.n}'`);
 const vriend=(a,b)=>{J('tb_add',{token:a.token,id:b.id});J('tb_add',{token:b.token,id:a.id})},van=(a,b)=>J('tb_friendsof',{token:a.token,id:b.id}),namen=r=>r.people.map(p=>p.n);
 // Anna - Bram - Cas - Dora, en Bram - Eva
 vriend(anna,bram);vriend(bram,cas);vriend(cas,dora);vriend(bram,eva);J('tb_avatar',{token:cas.token,av:'harry'});
 // ---- database: alleen van je eigen vrienden, zonder jezelf en zonder iets anders dan namen, foto en Letterboxd
 assert.deepEqual(namen(van(anna,bram)),[cas.n,eva.n]);assert.deepEqual(namen(van(bram,anna)),[]);
 assert.deepEqual(van(anna,cas),{error:'friend'});assert.deepEqual(van(anna,anna),{error:'friend'});assert.deepEqual(van({token:'x'},bram),{error:'session'});
 assert.deepEqual(Object.keys(van(anna,bram).people[0]).sort(),['av','gn','id','lbn','n']);
 // ---- app
 const mk=async(w,init={},o={})=>{const c=await b.newContext({...devices['iPhone 14'],deviceScaleFactor:OUT?2:1,...o});
  await c.route(/supabase\.co/,async r=>{const fn=r.request().url().split('/rpc/')[1];if(stuk===fn)return r.abort();const t=rpc(fn,r.request().postDataJSON());r.fulfill({status:t?200:204,contentType:'application/json',body:t})});await c.route(/fonts\.googleapis|image\.tmdb/,r=>r.abort());
  await c.addInitScript(d=>{sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=sessionStorage['gezien-start']=1;localStorage['gezien-uitleg']='{"friends":1,"account":1}';localStorage['gezien-mijlpaal']=localStorage['gezien-lbvraag']=1;for(const k in d)localStorage[k]??=typeof d[k]==='string'?d[k]:JSON.stringify(d[k])},{...(w&&{'gezien-account':{token:w.token,name:w.n,f:[]}}),...init});
  const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));await p.goto(U);await p.waitForSelector('#stage .card:not(.back)');return p};
 const shot=async(p,n)=>{if(OUT){await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/${n}.png`})}};
 const kop=(p,t)=>p.waitForFunction(t=>!document.querySelector('#people').hidden&&document.querySelector('#buddy').hidden&&document.querySelector('#okop').textContent===t,t),bij=(p,w)=>p.waitForFunction(n=>!document.querySelector('#buddy').hidden&&document.querySelector('#btop h2').textContent===n,w.n);
 const rij=p=>p.$$eval('#folk li',l=>l.map(e=>[e.querySelector('div b')?.textContent.trim()||e.textContent,(e.querySelector('button')||e.querySelector('.jij'))?.textContent]));
 const rijen=(p,w)=>p.waitForFunction(w=>JSON.stringify([...document.querySelectorAll('#folk li')].map(e=>[e.querySelector('div b')?.textContent.trim()||e.textContent,(e.querySelector('button')||e.querySelector('.jij'))?.textContent]))===w,JSON.stringify(w)).catch(async()=>assert.deepEqual(await rij(p),w));
 const W='Vriend worden',K='Bekijk films',p=await mk(anna);
 await p.click('#pal');await p.click('#pals button');await bij(p,bram);assert.equal(await p.textContent('#bpals'),'Vrienden van '+bram.n);await shot(p,'1-vriend');
 // ook vanaf Series, en dan terug naar Series
 await p.click('[data-bs=series]');await p.click('#bpals');await kop(p,'Vrienden van '+bram.n);await rijen(p,[[anna.n,'Jij'],[cas.n,W],[eva.n,W]]);assert(await p.isHidden('#oq'));assert.equal(await p.locator('#folk .av[data-k=harry]').count(),1);assert.equal(await p.textContent('#folk li .gn'),'@'+sql(`select gn from app.account where id='${anna.id}'`));await shot(p,'2-vrienden-van');
 await p.keyboard.press('Escape');await bij(p,bram);assert(await p.isVisible('#bseries'));assert(await p.isHidden('#people'));
 // toevoegen, doorklikken naar diens vrienden, en stap voor stap terug
 await p.click('#bpals');await p.click(`#folk [data-id="${cas.id}"]`);await p.waitForFunction(n=>document.querySelector('#omsg').textContent==='Je verzoek aan '+n+' is verstuurd.',cas.n);await rijen(p,[[anna.n,'Jij'],[cas.n,'Verzoek verstuurd'],[eva.n,W]]);assert(await p.isDisabled(`#folk [data-id="${cas.id}"]`));assert.deepEqual(van(anna,cas),{error:'friend'},'een verzoek is nog geen vriendschap');await shot(p,'3-verzoek');
 // Cas zegt ja, en Eva vraagt het intussen zelf aan Anna
 J('tb_add',{token:cas.token,id:anna.id});J('tb_add',{token:eva.token,id:anna.id});await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await rijen(p,[[anna.n,'Jij'],[cas.n,K],[eva.n,'Accepteren']]);assert(await p.isVisible('#people')&&await p.isHidden('#buddy'));
 await p.click(`#folk [data-id="${cas.id}"]`);await bij(p,cas);await p.click('#bpals');await kop(p,'Vrienden van '+cas.n);await rijen(p,[[anna.n,'Jij'],[bram.n,K],[dora.n,W]]);
 await p.click(`#folk [data-id="${bram.id}"]`);await bij(p,bram);await p.click('#bclose');await kop(p,'Vrienden van '+cas.n);
 await p.click('#oclose');await bij(p,cas);await p.click('#bclose');await kop(p,'Vrienden van '+bram.n);await rijen(p,[[anna.n,'Jij'],[cas.n,K],[eva.n,'Accepteren']]);await p.click(`#folk [data-id="${eva.id}"]`);await rijen(p,[[anna.n,'Jij'],[cas.n,K],[eva.n,K]]);assert(await p.isHidden('#ouitleg'));
 await p.click('#oclose');await bij(p,bram);await p.click('#bclose');assert(await p.isHidden('#people')&&await p.isVisible('#pals')&&await p.isHidden('#buddy'));
 // via Vrienden zoeken: terug komt daar weer uit, met iedereen erin
 await p.click('#padder');await p.click('#find');await kop(p,'Vrienden zoeken');await p.fill('#oq',cas.n);await p.click('#folk button');await bij(p,cas);await p.click('#bpals');await kop(p,'Vrienden van '+cas.n);await p.click('#oclose');await bij(p,cas);await p.click('#bclose');await kop(p,'Vrienden zoeken');assert(await p.isVisible('#oq'));assert((await rij(p)).length>=4);assert.equal(await p.locator('#folk .jij').count(),0,'bij iedereen sta je er zelf niet in');await p.click('#oclose');assert(await p.isHidden('#people')&&await p.isVisible('#pals'));
 // geen andere vrienden, geen verbinding, en geen vrienden meer
 const d=await mk(dora);await d.click('#pal');await d.click(`#pals [data-id="${cas.id}"]`);stuk='tb_friendsof';await d.click('#bpals');await d.waitForFunction(()=>/lukt nu niet/.test(document.querySelector('#omsg').textContent));stuk='';await d.click('#oclose');await bij(d,cas);
 J('tb_unfriend',{token:dora.token,id:cas.id});await d.click('#bpals');await d.waitForFunction(()=>/geen vrienden meer/.test(document.querySelector('#omsg').textContent));assert.equal(await d.locator('#folk button').count(),0);
 vriend(dora,eva);J('tb_unfriend',{token:bram.token,id:eva.id});J('tb_unfriend',{token:anna.token,id:eva.id});await d.reload();await d.waitForSelector('#stage .card:not(.back)');await d.waitForFunction(n=>JSON.parse(localStorage['gezien-account']).f.some(p=>p.n===n),eva.n);await d.click('#pal');await d.click('#pals button');await bij(d,eva);await d.click('#bpals');await rijen(d,[[dora.n,'Jij'],[`${eva.n} heeft verder nog geen vrienden.`,null]]);await shot(d,'4-leeg');
 // een vriend via een link heeft geen account, dus daar is geen knop
 const l=await mk(null,{'gezien-vrienden':{id:'ik',name:'Ik',nt:1,f:{abc:{n:'Losse Lena',s:'AAAA',w:'',t:Date.now()}}}});await l.click('#pal');await l.click('#pals button');await l.waitForSelector('#buddy:not([hidden])');assert(await l.isHidden('#bpals'));
 // wie eerst via een link vriend was en nu met een account, staat er één keer; een naamgenoot met een andere lijst blijft staan
 {const los=(n,s)=>({n,s,w:'',t:1,a:1}),q=await mk(cas,{'gezien-vrienden':{id:'ik',name:'Ik',nt:1,f:{oud:los(bram.n+' Jansen',''),ander:los(bram.n,'VVVV'),lena:los('Lena','')}}});await q.click('#pal');await q.waitForSelector(`#pals [data-id="${bram.id}"]`);const ids=await q.$$eval('#pals [data-id]',l=>l.map(e=>e.dataset.id));assert(!ids.includes('oud')&&ids.includes('ander')&&ids.includes('lena'),ids.join());await q.context().close()}
 // ---- past overal
 for(const [st,w,h] of [['lb',320,560],['',320,560],['fh',320,560],['fh',1200,800]]){const q=await mk(anna,{'gezien-stijl':st},{viewport:{width:w,height:h},deviceScaleFactor:1});await q.click('#pal');await q.click(`#pals [data-id="${bram.id}"]`);await q.waitForSelector('#bpals:not([hidden])');await shot(q,`f-${st||'tinder'}-${w}-1`);await q.click('#bpals');await q.waitForSelector('#folk button');await shot(q,`f-${st||'tinder'}-${w}-2`);assert(await q.evaluate(()=>[...document.querySelectorAll('.sheet:not([hidden])')].every(s=>s.scrollWidth<=s.clientWidth+1)),'te breed '+st+w);await q.context().close()}
 assert.deepEqual(errs,[]);console.log('vriendenvan ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,900),(e.stack.match(/vriendenvan\.js:\d+:\d+/g)||[]).join(' '));process.exit(1)});
