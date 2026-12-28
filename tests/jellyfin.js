// Je eigen Jellyfin als dienst, met een nagemaakte server op een ander adres (dus ook CORS). Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert'),{leid,series}=require('./nepseries.js');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],F=JSON.parse(fs.readFileSync(P+'/films.json')),V=[...F].sort((a,b)=>(b.b||b.v)-(a.b||a.v)),echt=JSON.parse(fs.readFileSync(P+'/waar.json'));
const srv=http.createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
// V0 en serie 0 (TMDB) en serie 1 (alleen IMDb) staan op Jellyfin, na 1000 onbekende films, dus op de tweede bladzijde. Serie 5 heeft hetzelfde nummer als de film Spectre.
const film=(n,k='Tmdb')=>({Type:'Movie',ProviderIds:{[k]:String(n)}}),basis=[...Array.from({length:1000},(_,i)=>film(90000000+i)),{Type:'Movie'},film(V[0].id),{Type:'Series',ProviderIds:{Tmdb:String(series[0].id)}},{Type:'Series',ProviderIds:{Imdb:series[1].i}},{Type:'Series',ProviderIds:{Tmdb:'206647'}}];
const jf={stuk:false,items:basis,geldig:true,log:[]};
const jsrv=http.createServer((q,r)=>{const h={'access-control-allow-origin':'*'};if(q.method==='OPTIONS'){r.writeHead(204,{...h,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'*'});return r.end()}
 let b='';q.on('data',d=>b+=d).on('end',()=>{const u=new URL(q.url,'http://x'),a=q.headers.authorization||'',uit=(s,o)=>{r.writeHead(s,{...h,'content-type':'application/json'});r.end(o===undefined?'':JSON.stringify(o))};jf.log.push([q.method,u.pathname,a,b]);
  if(!u.pathname.startsWith('/film/'))return uit(404);
  if(!/^MediaBrowser Client="Tinderboxd", Device="Browser", DeviceId="[^"]+", Version="1"/.test(a))return uit(400);
  if(u.pathname==='/film/Users/AuthenticateByName'){const o=JSON.parse(b);return o.Username==='kijker'&&o.Pw==='geheim!'?uit(200,{AccessToken:'sleutel1',User:{Id:'u1'}}):uit(401)}
  if(!a.includes('Token="sleutel1"')||!jf.geldig)return uit(401);
  if(u.pathname==='/film/Sessions/Logout')return uit(204);
  if(u.pathname==='/film/Items'&&jf.stuk)return uit(500);
  if(u.pathname==='/film/Items'){assert.equal(u.searchParams.get('userId'),'u1');const s=+u.searchParams.get('startIndex');return uit(200,{Items:jf.items.slice(s,s+ +u.searchParams.get('limit')),TotalRecordCount:jf.items.length})}uit(404)})}).listen(0);
const nep={t:'2026-12-27',d:echt.d,f:{[V[1].id]:[[0]]},s:{}},ik={d:Object.fromEntries(V.slice(0,3).map((f,i)=>[f.id,['watch',9-i]]))};
(async()=>{const b=await chromium.launch(),errs=[],adres='http://localhost:'+jsrv.address().port+'/film';
 const mk=async(st,w,init={})=>{const c=await b.newContext({...devices['iPhone 14'],deviceScaleFactor:OUT?2:1,viewport:{width:w,height:760}});await c.route(/supabase\.co|fonts\.g/,r=>r.abort());await leid(c);await c.route(/\/waar\.json/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify(nep)}));
  await c.addInitScript(d=>{sessionStorage['gezien-start']=sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1,localStorage['gezien-uitleg']='{"friends":1,"account":1}',localStorage['gezien-raten']??=0;for(const k in d)localStorage[k]??=typeof d[k]==='string'?d[k]:JSON.stringify(d[k])},{'gezien-v1':ik,'gezien-stijl':st,'gezien-mijlpaal':1,'gezien-series':{[series[0].id]:['watch',5,0,0,0,0],[series[1].id]:['watch',4,0,0,0,0],[series[2].id]:['watch',3,0,0,0,0]},...init});
  const p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForSelector('#stage .card:not(.back)');return p};
 const ids=(p,q)=>p.evaluate(q=>[...document.querySelectorAll(q+' [data-i]')].map(e=>+e.dataset.i),q),shot=async(p,n)=>{if(OUT){await p.waitForTimeout(400);await p.screenshot({path:`${OUT}/jellyfin-${n}.png`})}},lees=p=>p.evaluate(()=>JSON.parse(localStorage['gezien-jellyfin']||'null'));
 const vul=async(p,u,n,w)=>{await p.fill('#jf-url',u);await p.fill('#jf-n',n);await p.fill('#jf-p',w);await p.click('#jf-form button')},msg=(p,t)=>p.waitForFunction(t=>document.querySelector('#jf-msg').textContent.includes(t),t);
 for(const [st,w] of [['lb',390],['',320],['fh',360]]){jf.items=basis;jf.geldig=true;jf.log=[];const p=await mk(st,w);
  await p.click('#acc');await p.waitForSelector('#awaar [data-d]');assert.equal(await p.locator('#awaar [data-d=jf]').count(),0);await p.locator('#jf-form').scrollIntoViewIfNeeded();await shot(p,'koppelen-'+w);
  // niets leesbaars in localStorage, en de sleutel is niet uit te lezen
  const dicht=async p=>{const t=await p.evaluate(()=>JSON.stringify(localStorage));for(const x of ['geheim!','sleutel1','kijker','u1\\"','localhost:'+jsrv.address().port])assert(!t.includes(x),x);assert.equal(await p.evaluate(()=>new Promise(k=>{indexedDB.open('tinderboxd').onsuccess=e=>{e.target.result.transaction('sleutel').objectStore('sleutel').get('jf').onsuccess=v=>{e.target.result.close();k(v.target.result.extractable)}}})),false)};
  // fouten: niets bewaard
  await vul(p,'niet een adres','kijker','x');await msg(p,'adres klopt niet');await vul(p,adres,'kijker','fout');await msg(p,'naam of wachtwoord');await vul(p,'http://localhost:1','kijker','x');await msg(p,'niet te bereiken');await vul(p,adres.replace('/film','/anders'),'kijker','x');await msg(p,'fout (404)');assert.equal(await lees(p),null);
  const uitgelogd=()=>jf.log.filter(l=>l[1]==='/film/Sessions/Logout').length;
  await vul(p,'http://jellyfin.voorbeeld','kijker','x');await msg(p,'onbeveiligd');jf.stuk=true;await vul(p,adres,'kijker','geheim!');await msg(p,'fout (500)');jf.stuk=false;assert.equal(uitgelogd(),1,'mislukt ophalen laat geen toegang achter');assert.equal(await lees(p),null);
  // koppelen, ook met het adres uit de adresbalk
  await vul(p,adres+'/web/index.html#!/home','kijker','geheim!');await msg(p,'bijgewerkt');assert.match(await p.textContent('#jf-stand'),/1 film uit Filmblik staat/);await p.waitForFunction(()=>/Ook 3 series/.test(document.querySelector('#jf-stand').textContent));
  assert.equal(await p.getAttribute('#awaar [data-d=jf]','aria-pressed'),'true');await dicht(p);assert.equal(await p.inputValue('#jf-p'),'');
  await p.locator('#awaar').scrollIntoViewIfNeeded();await shot(p,'gekoppeld-'+w);assert(await p.evaluate(()=>{const e=document.querySelector('#account');return e.scrollWidth<=e.clientWidth}));
  // films
  await p.click('#open');await p.click('[data-t=watch]');await p.click('#lwaar [data-m]');assert.deepEqual(await ids(p,'#grid'),[F.indexOf(V[0])]);assert.match(await p.textContent('#lwaar .dnu'),/^Jellyfin/);await p.click('#grid button');await p.waitForSelector('#info .bij .mijn .logo.jf');assert.equal(await p.textContent('#info .bij'),'Jellyfinjouw dienst');await shot(p,'film-'+w);await p.keyboard.press('Escape');
  await p.click('#lwaar [data-m]');await p.click('#grid button >> nth=1');assert.equal(await p.textContent('#info .bij'),'Netflix');await p.keyboard.press('Escape');
  // series, op TMDB en op IMDb
  await p.click('[data-v=series]');await p.click('[data-sp=watch]');await p.click('#swaar [data-m]');assert.deepEqual(await ids(p,'#sgrid'),[0,1]);await p.click('#sgrid button');await p.waitForSelector('#sinfo .bij .mijn .logo.jf');await shot(p,'serie-'+w);await p.keyboard.press('Escape');
  // na herladen nog gekoppeld; een verse lijst wordt niet opnieuw opgehaald, een oude wel
  let n=jf.log.length;await p.reload();await p.waitForTimeout(3600);assert.equal(jf.log.length,n);jf.items=[film(V[2].id)];await p.evaluate(()=>{const j=JSON.parse(localStorage['gezien-jellyfin']);j.t=1;localStorage['gezien-jellyfin']=JSON.stringify(j)});await p.reload();await p.waitForFunction(()=>JSON.parse(localStorage['gezien-jellyfin']).t>1);assert.deepEqual((await lees(p)).f,[V[2].id]);
  // een koppeling van voor de versleuteling wordt alsnog versleuteld en blijft werken
  await p.evaluate(a=>{const j=JSON.parse(localStorage['gezien-jellyfin']);delete j.c;localStorage['gezien-jellyfin']=JSON.stringify({...j,u:a,k:'sleutel1',n:'kijker',g:'u1'})},adres);await p.reload();await p.waitForFunction(()=>JSON.parse(localStorage['gezien-jellyfin']).c);await dicht(p);await p.click('#acc');await p.click('#jf-nu');await msg(p,'bijgewerkt');
  // testmodus kent hem niet
  await p.evaluate(()=>document.querySelector('[data-test]').click());await p.click('#acc');await p.waitForSelector('#awaar [data-d]');assert.equal(await p.locator('#awaar [data-d=jf]').count(),0);assert(!await p.isVisible('#jf-form'));await p.click('#tstop');await p.click('#acc');await p.waitForSelector('#awaar [data-d=jf]');
  // toegang verlopen: lijst blijft, opnieuw inloggen kan
  jf.geldig=false;await p.click('#jf-nu');await msg(p,'verlopen');assert(await p.isVisible('#jf-form'));assert.equal(await p.inputValue('#jf-url'),adres);assert.deepEqual((await lees(p)).f,[V[2].id]);jf.geldig=true;await p.fill('#jf-p','geheim!');await p.click('#jf-form button');await msg(p,'bijgewerkt');assert(!await p.isVisible('#jf-form'));
  // sleutel weg (browser ruimt op): opnieuw inloggen, geen fout
  await p.evaluate(()=>new Promise(k=>{indexedDB.open('tinderboxd').onsuccess=e=>{const d=e.target.result,t=d.transaction('sleutel','readwrite');t.objectStore('sleutel').delete('jf');t.oncomplete=()=>{d.close();k()}}}));await p.click('#jf-nu');await msg(p,'verlopen');await vul(p,adres,'kijker','geheim!');await msg(p,'bijgewerkt');await dicht(p);
  // ontkoppeld in een ander tabblad: verversen zet niets terug
  {const oud=await p.evaluate(()=>{const o=localStorage['gezien-jellyfin'];localStorage.removeItem('gezien-jellyfin');return o});await p.click('#jf-nu');await msg(p,'bijgewerkt');assert.equal(await lees(p),null);await p.evaluate(o=>localStorage['gezien-jellyfin']=o,oud)}
  // ontkoppelen haalt alles weg, ook op de server
  await p.click('#jf-weg');await msg(p,'ontkoppeld');assert.equal(await lees(p),null);assert.equal(await p.locator('#awaar [data-d=jf]').count(),0);assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage['gezien-diensten'])),[]);await p.waitForTimeout(200);assert.equal(uitgelogd(),2);
  // server weg bij ontkoppelen: dat zegt hij erbij
  await vul(p,adres,'kijker','geheim!');await msg(p,'bijgewerkt');await p.context().route('**/film/Sessions/Logout',r=>r.abort());await p.click('#jf-weg');await msg(p,'niet te bereiken');assert.equal(await lees(p),null);
  assert(jf.log.every(l=>l[1].endsWith('AuthenticateByName')||!l[3].includes('geheim')));await p.close()}
 assert.deepEqual(errs,[]);console.log('jellyfin ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,700),(e.stack.match(/jellyfin\.js:\d+:\d+/)||[])[0]);process.exit(1)});
