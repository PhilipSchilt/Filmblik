// Wachtwoord vergeten: aanvragen, een link van de beheerder en een nieuw wachtwoord. Nodig: PSQL (zie pg.sh). Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert'),{execFileSync}=require('child_process');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],PS=process.env.PSQL?.split(' ');
if(!PS){console.log('vergeten overgeslagen: zonder PSQL valt er niets te testen');process.exit(0)}
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const sql=t=>execFileSync(PS[0],[...PS.slice(1),'-qAt','-v','ON_ERROR_STOP=1'],{input:t}).toString().trim();
const rpc=(fn,a)=>sql(`set role anon; select ${fn}(${Object.entries(a).filter(([,v])=>v!=null).map(([k,v])=>`${k} => '${(typeof v==='object'?JSON.stringify(v):String(v)).replace(/'/g,"''")}'`).join(',')});`);
const J=(fn,a)=>JSON.parse(rpc(fn,a)),X=Date.now().toString(36);
(async()=>{const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',errs=[];
 const maak=n=>{const r=J('tb_signup',{name:n+X,pw:'popcorn1'});return{n:n+X,token:r.token,id:sql(`select id from app.account where name='${n+X}'`)}},baas=maak('Baas'),jo=maak('Jo'),bo=maak('Bo');
 sql(`delete from app.reset; update app.account set beheer=false; update app.account set beheer=true where id='${baas.id}'`);
 // ---- database
 const login=(w,pw)=>J('tb_login',{name:w.n,pw}),link=w=>J('tb_resetlink',{token:baas.token,id:w.id}).code;
 assert.deepEqual(J('tb_forgot',{name:'bestaat niet '+X}),{error:'nobody'});assert.deepEqual(J('tb_forgot',{name:' '+jo.n.toUpperCase()}),{ok:true,wie:baas.n});J('tb_forgot',{name:jo.n});
 assert.deepEqual(J('tb_requests',{token:jo.token}),{beheer:false});assert.deepEqual(J('tb_requests',{token:'x'}),{beheer:false});assert.deepEqual(J('tb_requests',{token:baas.token}).r.filter(x=>x.n.endsWith(X)),[{id:jo.id,n:jo.n,gn:jo.n.toLowerCase(),link:false}]);
 for(const t of [jo.token,'x'])assert.deepEqual([J('tb_resetlink',{token:t,id:jo.id}),J('tb_resetdrop',{token:t,id:jo.id})],[{error:'beheer'},{error:'beheer'}]);
 assert.deepEqual(J('tb_resetlink',{token:baas.token,id:bo.id}),{error:'gone'},'zonder aanvraag geen link');for(const t of ['select * from app.reset','select app.resetter(null)'])assert.throws(()=>sql('set role anon; '+t));
 for(const c of ['','onzin'])assert.deepEqual([J('tb_resetname',{code:c}),J('tb_reset',{code:c,pw:'popcorn2'})],[{error:'reset'},{error:'reset'}]);
 const c1=link(jo),c2=link(jo);assert.deepEqual(J('tb_resetname',{code:c1}),{error:'reset'},'een nieuwe link vervangt de oude');assert.deepEqual(J('tb_resetname',{code:c2}),{name:jo.n,gn:jo.n.toLowerCase()});assert(!sql('select * from app.reset').includes(c2));
 assert.deepEqual(J('tb_reset',{code:c2,pw:'kort'}),{error:'password'});sql(`update app.reset set made=now()-interval '25 hours' where account='${jo.id}'`);assert.deepEqual(J('tb_reset',{code:c2,pw:'popcorn2'}),{error:'reset'});assert(login(jo,'popcorn1').token);
 for(let i=0;i<11;i++)login(jo,'fout11');assert.equal(login(jo,'popcorn1').error,'busy');const c3=link(jo),n=J('tb_reset',{code:c3,pw:'popcorn2'});assert.equal(n.name,jo.n);assert(J('tb_load',{token:n.token}).rev);assert(login(jo,'popcorn2').token,'niet meer geblokkeerd');assert.equal(login(jo,'popcorn1').error,'wrong');assert(login(bo,'popcorn1').token);
 assert.deepEqual(J('tb_reset',{code:c3,pw:'popcorn3'}),{error:'reset'},'werkt maar één keer');assert.equal(J('tb_requests',{token:baas.token}).r.filter(x=>x.id===jo.id).length,0);
 // ---- app
 const mk=async(w,hash='')=>{const c=await b.newContext({...devices['iPhone 14'],...(OUT?{}:{deviceScaleFactor:1})});
  await c.route(/supabase\.co/,async r=>{const t=rpc(r.request().url().split('/rpc/')[1],r.request().postDataJSON());r.fulfill({status:t?200:204,contentType:'application/json',body:t})});await c.route(/fonts\.googleapis|image\.tmdb/,r=>r.abort());
  await c.addInitScript(a=>{navigator.share=async o=>{window._s=o};sessionStorage['gezien-start']=sessionStorage['gezien-tour']=1;localStorage['gezien-uitleg']='{"friends":1,"account":1}';localStorage['gezien-raten']??=0;localStorage['gezien-mijlpaal']=localStorage['gezien-lbvraag']=1;if(a)localStorage['gezien-account']??=JSON.stringify(a)},w&&{token:w.token,name:w.n,f:[]});
  const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));await p.goto(U+hash);await p.waitForSelector('#stage .card:not(.back)');return p};
 const shot=async(p,n)=>{if(OUT){await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/${n}.png`})}},zegt=(p,s,t)=>p.waitForFunction(([s,t])=>document.querySelector(s).textContent.includes(t),[s,t]);
 // aanvragen vanaf het startscherm
 const tel=await mk();await tel.click('#jin');await tel.fill('#an',jo.n);await shot(tel,'inloggen');await tel.click('#vergeet');assert.equal(await tel.inputValue('#vn'),jo.n);await shot(tel,'aanvragen');
 await tel.fill('#vn','Niemand'+X);await tel.click('#vform button');await zegt(tel,'#vmsg','geen account');await tel.fill('#vn',jo.n);await tel.click('#vform button');await zegt(tel,'#vmsg',`van ${baas.n} een link`);await shot(tel,'aangevraagd');await tel.keyboard.press('Escape');assert(await tel.isHidden('#forgot')&&await tel.isVisible('#ain'));
 // de beheerder ziet het en maakt een link; een ander ziet niets
 const gewoon=await mk(bo);await gewoon.waitForTimeout(600);assert.equal(await gewoon.getAttribute('#pal','data-tips'),null);await gewoon.click('#pal');assert(await gewoon.isHidden('#hulp'));
 const p=await mk(baas);await p.waitForSelector('#pal[data-tips="1"]');await p.click('#pal');await zegt(p,'#hulp',`${jo.n} (@${jo.n.toLowerCase()}) vraagt om`);await shot(p,'beheerder');const knop=`#hulp [data-id="${jo.id}"]`;await p.click(knop);await zegt(p,'#hulp','is klaar');await shot(p,'link');await p.click(knop);await p.waitForFunction(()=>window._s);const l=await p.evaluate(()=>window._s);assert(l.text.includes(jo.n));assert.match(l.url,/#nieuw=[0-9a-f]{32}$/);
 const h=l.url.slice(l.url.indexOf('#'));
 // op het toestel van een ander gebeurt er niets
 const ander=await mk(bo,h);await zegt(ander,'#note','Deze link is voor '+jo.n);assert(await ander.isHidden('#reset'));
 // de persoon zelf
 const t2=await mk(null,h);await t2.waitForSelector('#reset:not([hidden])');await t2.waitForTimeout(500);assert(await t2.isHidden('#join'));assert(!t2.url().includes('nieuw='));await t2.fill('#rp','kort');await t2.click('#rform .main');await zegt(t2,'#rmsg','minstens 6');await t2.check('#rs');await t2.fill('#rp','popcorn4');await shot(t2,'nieuw-wachtwoord');await t2.click('#rform .main');await t2.waitForSelector('#reset',{state:'hidden'});await zegt(t2,'#note','ingelogd als '+jo.n);assert(login(jo,'popcorn4').token);assert.equal(login(jo,'popcorn2').error,'wrong');
 const t3=await mk(null,h);await zegt(t3,'#note','werkt niet meer');
 await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.waitForFunction(()=>!document.querySelector('#hulp li')&&!document.querySelector('#pal').dataset.tips);
 // weghalen zonder link
 J('tb_forgot',{name:bo.n});await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.waitForSelector(`#hulp [data-id="${bo.id}"]`);await p.click('#hulp .alt');await p.waitForSelector('#hulp li',{state:'detached'});assert.equal(sql(`select count(*) from app.reset where account='${bo.id}'`),'0');
 assert.deepEqual(errs,[]);console.log('wachtwoord vergeten: goed');process.exit(0)})().catch(e=>{console.log('FOUT',e.stack.slice(0,900));process.exit(1)})
