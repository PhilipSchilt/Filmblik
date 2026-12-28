// Vriendschapsverzoeken en het vinkje van de maker. Alleen met PSQL (tests/pg.sh). Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert'),{execFileSync}=require('child_process');
if(!process.env.PSQL){console.log('zonder PSQL: overgeslagen');process.exit(0)}
const P=path.join(__dirname,'../gezien-mobiel'),DB=path.join(__dirname,'../database'),OUT=process.argv[2],PS=process.env.PSQL.split(' '),X='q'+process.pid;
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const sql=(t,db=[])=>execFileSync(PS[0],[...PS.slice(1),...db,'-qAt','-v','ON_ERROR_STOP=1'],{input:t,maxBuffer:1e8}).toString().trim();
const rpc=(fn,a,db)=>{assert.match(fn,/^tb_\w+$/);const l=Object.entries(a).filter(([,v])=>v!=null).map(([k,v])=>`${k.replace(/\W/g,'')} => '${(typeof v==='object'?JSON.stringify(v):String(v)).replace(/'/g,"''")}'`);return sql(`set role anon; select ${fn}(${l.join(',')});`,db)},J=(...a)=>JSON.parse(rpc(...a));
(async()=>{
 const maak=(n,g)=>{const r=J('tb_join',{name:n,pw:'popcorn1',gn:g+X});return{n,g:g+X,token:r.token,invite:r.invite,id:sql(`select id from app.account where gn='${g+X}'`)}};
 const baas=maak('Philip','philip'),nep=maak('Philip','nep'),anna=maak('Anna','anna'),bram=maak('Bram','bram'),cas=maak('Cas','cas');
 sql(`update app.account set beheer=false; update app.account set beheer=true where id='${baas.id}'`);
 const add=(a,b)=>J('tb_add',{token:a.token,id:b.id}),zeg=(a,b,ja)=>J('tb_answer',{token:a.token,id:b.id,ja}),vz=a=>J('tb_requested',{token:a.token}),vriend=(a,b)=>J('tb_load',{token:a.token}).friends.some(f=>f.id===b.id);
 // ---- database: een verzoek is nog geen vriendschap
 assert.deepEqual(add(anna,bram),{name:'Bram',verzoek:true});assert.deepEqual(add(anna,bram),{name:'Bram',verzoek:true});assert(!vriend(anna,bram)&&!vriend(bram,anna));
 assert.deepEqual(vz(bram).in.map(x=>[x.id,x.gn]),[[anna.id,anna.g]]);assert.deepEqual(vz(anna).uit,[bram.id]);assert.deepEqual(zeg(cas,anna,true),{error:'verzoekweg'},'een ander kan niet voor jou accepteren');assert.deepEqual(zeg(anna,bram,true),{error:'verzoekweg'},'je eigen verzoek accepteer je niet zelf');
 // weigeren: de vrager merkt niets en kan niet opnieuw vragen, maar wie weigerde kan zich bedenken
 assert.deepEqual(zeg(bram,anna,false),{name:'Bram'===''?'':'Anna'});assert.deepEqual(vz(bram).in,[]);assert.deepEqual(vz(anna).uit,[bram.id]);assert.equal(add(anna,bram).verzoek,true);assert.deepEqual(vz(bram).in,[]);assert.equal(zeg(bram,anna,true).error,'verzoekweg');assert.deepEqual(add(bram,anna),{name:'Anna'});assert(vriend(anna,bram)&&vriend(bram,anna));assert.deepEqual(vz(anna).uit,[]);
 // na verwijderen begint het opnieuw met een verzoek
 J('tb_unfriend',{token:bram.token,id:anna.id});assert.equal(add(anna,bram).verzoek,true);assert.deepEqual(zeg(bram,anna,true),{name:'Anna'});assert(vriend(anna,bram));
 // een link werkt nog meteen en ruimt een open verzoek op
 add(cas,anna);J('tb_befriend',{token:cas.token,code:anna.invite});assert(vriend(anna,cas));assert.deepEqual(vz(anna).in,[]);
 // de maker: zonder verzoek vrienden; een naamgenoot niet, en andersom moet je de maker gewoon vragen
 assert.deepEqual(add(baas,cas),{name:'Cas'});assert(vriend(cas,baas));assert.equal(add(nep,cas).verzoek,true);assert.equal(add(anna,baas).verzoek,true);assert.deepEqual([vz(baas).zelf,vz(nep).zelf],[true,false]);assert.deepEqual(vz(nep).baas,[baas.id]);
 for(const [f,a] of [['tb_answer',{id:anna.id,ja:true}],['tb_requested',{}],['tb_add',{id:anna.id}]])assert.equal(J(f,{token:'fout',...a}).error,'session');for(const t of ['select * from app.verzoek','select app.beheerder(null)'])assert.throws(()=>sql('set role anon; '+t));
 sql('delete from app.verzoek');
 // ---- app
 const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',errs=[];
 const mk=async w=>{const c=await b.newContext(devices['iPhone 14']);await c.route('https://*.supabase.co/**',r=>{const o=rpc(r.request().url().split('/rpc/')[1],r.request().postDataJSON());r.fulfill({status:o?200:204,contentType:'application/json',body:o})});await c.addInitScript(w=>{if(location.protocol==='http:'){sessionStorage['gezien-tour']=sessionStorage['gezien-start']=1;localStorage['gezien-uitleg']='{"friends":1,"account":1}';localStorage['gezien-raten']=0;localStorage['gezien-lbvraag']=1;localStorage['gezien-account']??=JSON.stringify(w)}},{token:w.token,name:w.n,f:[]});const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',x=>errs.push(x.message));await p.goto(U);await p.waitForSelector('.card:not(.back)');await p.waitForTimeout(500);return p};
 const shot=(p,n)=>OUT&&p.screenshot({path:`${OUT}/${n}.png`}),wacht=(p,q,re)=>p.waitForFunction(([q,re])=>new RegExp(re).test(document.querySelector(q).textContent),[q,re]);
 // Dora vraagt Bram
 const dora=maak('Dora','dora'),d=await mk(dora);await d.click('#pal');assert.match(await d.textContent('#pwarn'),/Pas als jij ja zegt/);await d.click('#find');await d.waitForSelector('#folk button');assert.match(await d.textContent('#ouitleg'),/verzoek te sturen/);
 assert.equal(await d.locator(`#folk li:has([data-id="${baas.id}"]) .maker`).count(),1);assert.equal(await d.locator(`#folk li:has([data-id="${nep.id}"]) .maker`).count(),0,'geen vinkje voor een naamgenoot');
 await d.fill('#oq','@philip'+X);await shot(d,'v1-vinkje');await d.fill('#oq','@bram'+X);await d.click('#folk button');await wacht(d,'#omsg','verzoek aan Bram is verstuurd');assert.equal(await d.textContent('#folk button'),'Verzoek verstuurd');assert(await d.isDisabled('#folk button'));await shot(d,'v2-verstuurd');
 // Bram ziet een badge en het verzoek, en accepteert
 add(nep,bram);const m=await mk(bram);await m.waitForSelector('#pal[data-tips="2"]');assert.match(await m.getAttribute('#pal','aria-label'),/2 vriendschapsverzoeken/);await m.click('#pal');await m.waitForSelector('#vraagt li');await shot(m,'v3-verzoeken');
 await m.click(`#vraagt [aria-label*="Accepteer het verzoek van Dora"]`);await wacht(m,'#vzmsg','Dora is nu je vriend');await m.waitForFunction(()=>document.querySelectorAll('#vraagt li').length===1);assert.match(await m.textContent('#pals'),/Dora/);await m.click('#vraagt .nee');await wacht(m,'#vzmsg','geweigerd');await m.waitForFunction(()=>!document.querySelector('#vraagt li')&&!document.querySelector('#pal').dataset.tips);assert(!vriend(bram,nep));
 // Dora ziet het vanzelf
 await d.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await wacht(d,'#folk button','Bekijk films');
 // de maker: vinkje bij jezelf, en meteen vrienden
 const p=await mk(baas);await p.click('#pal');await p.waitForSelector('#me .maker');assert.match(await p.textContent('#pwarn'),/Jij bent de maker/);await p.click('#padder');await p.click('#find');await p.fill('#oq','@dora'+X);await p.click('#folk button');await wacht(p,'#omsg','Dora is nu je vriend');await p.click('#oclose');await shot(p,'v4-maker');
 await d.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await d.click('#oclose');await d.waitForSelector('#pals .maker');await d.click('#pals li:has(.maker) button');assert.equal(await d.locator('#btop .maker').count(),1);assert.match(await d.textContent('#bsub'),/Maker van Filmblik/);await shot(d,'v5-pagina');
 assert.deepEqual(errs,[]);console.log('verzoeken ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,600),(e.stack.match(/verzoeken\.js:\d+:\d+/)||[])[0]);process.exit(1)});
