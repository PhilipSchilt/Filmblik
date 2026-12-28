// Gebruikersnamen: voorstel, bezet, twee dezelfde voornamen, inloggen, zoeken, wijzigen, en oude accounts omzetten. Alleen met PSQL (tests/pg.sh). Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert'),{execFileSync}=require('child_process');
if(!process.env.PSQL){console.log('zonder PSQL: overgeslagen');process.exit(0)}
const P=path.join(__dirname,'../gezien-mobiel'),DB=path.join(__dirname,'../database'),OUT=process.argv[2],PS=process.env.PSQL.split(' '),X='q'+process.pid;
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const sql=(t,db=[])=>execFileSync(PS[0],[...PS.slice(1),...db,'-qAt','-v','ON_ERROR_STOP=1'],{input:t,maxBuffer:1e8}).toString().trim();
const rpc=(fn,a,db)=>{assert.match(fn,/^tb_\w+$/);const l=Object.entries(a).filter(([,v])=>v!=null).map(([k,v])=>`${k.replace(/\W/g,'')} => '${(typeof v==='object'?JSON.stringify(v):String(v)).replace(/'/g,"''")}'`);return sql(`set role anon; select ${fn}(${l.join(',')});`,db)},J=(...a)=>JSON.parse(rpc(...a));
(async()=>{
 // Oude accounts: iedereen houdt zijn wachtwoord, vrienden en inlognaam, en krijgt een eigen gebruikersnaam.
 {const N='oud_'+process.pid,db=['-d',N];sql(`create database ${N}`);try{
  sql('create schema extensions; grant usage on schema extensions to anon;',db);
  for(const f of ['accounts','letterboxd','zoeken','wachtwoord','sterren','profielfoto','series','vriendenseries','diensten','tips','vergeten'])sql(fs.readFileSync(`${DB}/${f}.sql`,'utf8'),db);
  const maak=n=>J('tb_signup',{name:n,pw:'popcorn1'},db),namen=['Philip','José','Jose','Jan Peter','jan_peter','😀😀','Een Heel Lange Voornaam','Admin'],t=namen.map(maak);J('tb_befriend',{token:t[0].token,code:t[1].invite},db);
  sql(fs.readFileSync(DB+'/gebruikersnaam.sql','utf8'),db);
  assert.deepEqual(sql('select gn from app.account order by made',db).split('\n'),['philip','jose2','jose','jan_peter2','jan_peter','film','een_heel_lange_voorn','admin2']);
  for(const n of namen)assert(J('tb_login',{name:n,pw:'popcorn1'},db).token,n+' logt in met de oude naam');
  assert.equal(J('tb_login',{name:'jan_peter2',pw:'popcorn1'},db).name,'Jan Peter');assert.equal(J('tb_login',{name:'jan_peter',pw:'popcorn1'},db).name,'jan_peter');
  const l=J('tb_load',{token:t[0].token},db);assert.equal(l.gn,'philip');assert.deepEqual(l.friends.map(f=>[f.n,f.gn]),[['José','jose2']]);
  // de oude inlognaam van een ander is bezet, ook als niemand hem als gebruikersnaam heeft
  assert.equal(J('tb_handle',{gn:'admin'},db).error,'taken');assert.equal(J('tb_signup',{name:'José',pw:'popcorn1'},db).error,'taken');
  assert.equal(J('tb_username',{token:t[3].token,gn:'janp'},db).gn,'janp');assert.notEqual(J('tb_login',{name:'jan peter',pw:'popcorn1'},db).name,'Jan Peter');assert.equal(J('tb_login',{name:'JanP',pw:'popcorn1'},db).name,'Jan Peter');
 // wachtwoord vergeten: met de voornaam van toen of de gebruikersnaam, en de beheerder ziet welk account het is
  assert.equal(J('tb_forgot',{name:'José'},db).ok,true);assert.equal(J('tb_forgot',{name:'@janp'},db).ok,true);assert.equal(J('tb_forgot',{name:'niemand'},db).error,'nobody');sql("update app.account set beheer=true where gn='philip'",db);const r=J('tb_requests',{token:t[0].token},db).r;assert.deepEqual(r.map(x=>x.gn).sort(),['janp','jose2']);assert.equal(J('tb_resetname',{code:J('tb_resetlink',{token:t[0].token,id:r.find(x=>x.gn==='jose2').id},db).code},db).gn,'jose2');
 }finally{sql(`drop database ${N} with (force)`)}}
 // Server: regels en rechten
 for(const g of ['a','met spatie','é','x'.repeat(21),"a'b"])assert.equal(J('tb_handle',{gn:g}).error,'gn');
 for(const g of ['filmblik','@Tinderboxd','beheer'])assert.equal(J('tb_handle',{gn:g}).error,'taken');
 assert.throws(()=>sql("set role anon; select app.vind('x')"));assert.equal(J('tb_username',{token:'fout',gn:'iets'}).error,'session');
 const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',errs=[];
 const mk=async(o=devices['iPhone 14'])=>{const c=await b.newContext(o);await c.route('https://*.supabase.co/**',r=>{const o=rpc(r.request().url().split('/rpc/')[1],r.request().postDataJSON());r.fulfill({status:o?200:204,contentType:'application/json',body:o})});await c.addInitScript(()=>{if(location.protocol==='http:'){sessionStorage['gezien-tour']=sessionStorage['gezien-start']=1;localStorage['gezien-uitleg']='{"friends":1,"account":1}';localStorage['gezien-raten']=0;localStorage['gezien-lbvraag']=1}navigator.share=async o=>{window._s=o}});const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',x=>errs.push(x.message));await p.goto(U);await p.waitForSelector('#join:not([hidden])');return p};
 const shot=(p,n)=>OUT&&p.screenshot({path:`${OUT}/${n}.png`}),wacht=(p,q,re)=>p.waitForFunction(([q,re])=>new RegExp(re).test(document.querySelector(q).textContent),[q,re]);
 // Voorstel bij je voornaam, en de tweede Anna krijgt gewoon een eigen naam
 const a=await mk();await a.fill('#jn','Anna'+X);await wacht(a,'#jgm',`@anna${X} is vrij`);assert.equal(await a.inputValue('#jg'),'anna'+X);await a.fill('#jp','popcorn1');await a.waitForTimeout(300);await shot(a,'1-profiel');await a.click('#jform .main');await a.waitForSelector('#join',{state:'hidden'});
 const c=await mk();await c.fill('#jn','Anna'+X);await wacht(c,'#jgm',`@anna${X}2 is vrij`);
 // zelf typen: bezet, ongeldig, vrij; daarna blijft je eigen keuze staan als je je voornaam verandert
 await c.fill('#jg','anna'+X);await wacht(c,'#jgm',`al bezet\\. @anna${X}2 is nog vrij`);await shot(c,'2-bezet');await c.fill('#jp','popcorn1');await c.click('#jform .main');await wacht(c,'#jmsg','al bezet');
 await c.fill('#jg','film fan');await wacht(c,'#jgm','kleine letters');await c.fill('#jg','@Fan_'+X);await wacht(c,'#jgm',`@fan_${X} is vrij`);await c.fill('#jn','Anna '+X);await c.waitForTimeout(500);assert.equal(await c.inputValue('#jg'),'@Fan_'+X);await c.fill('#jn','Anna'+X);await c.click('#jform .main');await c.waitForSelector('#join',{state:'hidden'});
 assert.equal(sql(`select string_agg(gn||'/'||key,',' order by made) from app.account where name='Anna${X}'`),`anna${X}/anna${X},fan_${X}/fan_${X}`);
 // zonder te wachten op het voorstel kiest de server
 const d=await mk();await d.fill('#jn','Anna'+X);await d.fill('#jp','popcorn1');await d.keyboard.press('Enter');await d.waitForSelector('#join',{state:'hidden'});await d.waitForTimeout(500);assert.equal(await d.evaluate(()=>JSON.parse(localStorage['gezien-account']).gn),`anna${X}2`);
 // zoeken op gebruikersnaam, met en zonder @
 await d.click('#pal');assert.match(await d.textContent('#me'),new RegExp(`@anna${X}2`));await d.click('#find');await d.waitForSelector('#folk button');assert(await d.locator('#folk li').count()>=2);await d.fill('#oq','@fan_'+X);assert.equal(await d.locator('#folk li').count(),1);await d.fill('#oq','FAN_'+X);assert.equal(await d.locator('#folk li').count(),1);await shot(d,'3-zoeken');
 await d.click('#folk button');await wacht(d,'#omsg','is verstuurd');sql(`insert into app.friend select x.id,y.id from app.account x, app.account y where x.id<>y.id and 'anna${X}2' in (x.gn,y.gn) and x.name='Anna${X}' and y.name='Anna${X}'`);await d.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await d.fill('#oq','anna'+X);await wacht(d,'#folk li:first-child','Bekijk films');await d.waitForFunction(()=>[...document.querySelectorAll('#folk button')].every(b=>b.textContent==='Bekijk films'));await d.click('#oclose');
 // twee vrienden met dezelfde voornaam houd je uit elkaar
 assert.match(await d.textContent('#pals'),new RegExp(`Anna${X} @anna${X}`));assert.match(await d.textContent('#pals'),new RegExp(`@fan_${X}`));await shot(d,'4-vrienden');
 if(await d.locator('#addbox').isHidden())await d.click('#padder');await d.click('#send:not([disabled])');assert.match(await d.evaluate(()=>window._s.text),new RegExp(`@anna${X}2`));
 // wijzigen: bezet, dan gelukt; de oude naam komt vrij en de nieuwe logt in
 await a.click('#acc');await a.click('#aout .gnw');await a.fill('#agi','fan_'+X);await a.click('#agn button');await wacht(a,'#agmsg','al bezet');await a.fill('#agi','nieuw_'+X);await a.click('#agn button');await wacht(a,'#guitleg',`Je bent nu @nieuw_${X}`);assert.match(await a.textContent('#ahi'),new RegExp('@nieuw_'+X));assert.match(await a.textContent('#me2'),new RegExp('@nieuw_'+X));await shot(a,'5-wijzigen');await a.click('#gno');assert(await a.isHidden('#gnaam'));
 assert.equal(J('tb_handle',{gn:'anna'+X}).gn,'anna'+X);
 await a.click('#alogout');await a.waitForSelector('#join:not([hidden])');await a.click('#jin');await a.fill('#an','@Nieuw_'+X);await a.fill('#ap','popcorn1');await shot(a,'6-inloggen');await a.click('#ain .main');await a.waitForSelector('#account',{state:'hidden'});assert.equal(await a.evaluate(()=>JSON.parse(localStorage['gezien-account']).gn),'nieuw_'+X);
 // smalle telefoon: niets loopt buiten beeld
 const s=await mk({viewport:{width:320,height:568}});await s.fill('#jn','Bartholomeus van der Berg');assert(await s.evaluate(()=>document.querySelector('#join').scrollWidth<=innerWidth));await s.click('#jin');await s.click('#anew');assert(await s.locator('#join').isVisible()&&await s.locator('#account').isHidden());
 assert.deepEqual(errs,[]);console.log('gebruikersnaam ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,600),(e.stack.match(/gebruikersnaam\.js:\d+:\d+/)||[])[0]);process.exit(1)});
