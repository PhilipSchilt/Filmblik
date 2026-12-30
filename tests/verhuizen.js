// Van het oude adres naar filmblik.app: lijst mee, account niet, links blijven werken, en niets doen als het nieuwe adres stuk is.
// Met ECHT=http://localhost:poort loopt filmblik.app via een echte webserver in plaats van rechtstreeks van schijf.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),F=JSON.parse(fs.readFileSync(P+'/films.json')),OUD='https://philipschilt.github.io/Filmblik/gezien-mobiel/',NW='https://filmblik.app/',T=Date.now()-1e6;
const TYPE={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png'};
(async()=>{const b=await chromium.launch();let stand='goed';
 const mk=async()=>{const c=await b.newContext(devices['Pixel 7']);
  await c.route('**/*',async r=>{const u=new URL(r.request().url()),nw=u.host==='filmblik.app';
   if(!nw&&u.host!=='philipschilt.github.io')return r.abort();
   if(nw&&stand==='stuk')return r.abort();
   if(nw&&process.env.ECHT){const x=await fetch(process.env.ECHT+u.pathname+u.search,{method:r.request().method(),redirect:'manual'}),h=Object.fromEntries(x.headers);delete h['content-encoding'];delete h['content-length'];return r.fulfill({status:x.status,headers:h,body:Buffer.from(await x.arrayBuffer())})}
   let p=u.pathname.replace(nw?'/':'/Filmblik/gezien-mobiel/','');const f=path.join(P,p||'index.html');
   if(!fs.existsSync(f)||(nw&&stand==='oud'&&p==='verhuis.html'))return r.fulfill({status:404,headers:{'access-control-allow-origin':'*'},body:''});
   r.fulfill({status:200,headers:{'content-type':TYPE[f.split('.').pop()],'access-control-allow-origin':'*'},body:fs.readFileSync(f)})});
  return c};
 const ids=F.slice(0,3000).map(f=>f.id),d=Object.fromEntries(ids.map((id,i)=>[id,[['seen','no','watch'][i%3],T+i]]));
 const vul=async(p,x)=>{const oud=stand;stand='stuk';await p.goto(OUD);await p.waitForSelector('.empty,.card');await p.evaluate(o=>{for(const k in o)localStorage[k]=typeof o[k]==='string'?o[k]:JSON.stringify(o[k])},x);stand=oud};
 const kijk=p=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
 const alles={'gezien-v1':{d,r:{[ids[0]]:[4.5,T,1]},w:{},wt:1},'gezien-series':{1396:['seen',T,2,3,0,0]},'gezien-stijl':'lb','gezien-kast':'avond','gezien-jellyfin':{x:'geheim'}};
 // zonder account
 {const c=await mk(),p=await c.newPage(),e=[];p.on('pageerror',x=>e.push(x.message));await vul(p,alles);
  await p.goto(OUD);await p.waitForURL(NW);await p.waitForSelector('#join:not([hidden])',{timeout:15000});const l=await kijk(p);
  assert.deepEqual(JSON.parse(l['gezien-v1']).d,d);assert.deepEqual(JSON.parse(l['gezien-v1']).r,alles['gezien-v1'].r);assert.deepEqual(JSON.parse(l['gezien-series']),alles['gezien-series']);
  assert.equal(l['gezien-stijl'],'lb');assert.equal(l['gezien-kast'],'avond');assert(!l['gezien-jellyfin']);
  assert(await p.evaluate(()=>document.documentElement.className==='lb'));assert((await p.textContent('#jwhy')).startsWith('Filmblik is verhuisd'));
  // tweede keer: wat hier is weggehaald blijft weg, wat hier staat blijft staan
  await p.evaluate(id=>{const s=JSON.parse(localStorage['gezien-v1']);delete s.d[id];localStorage['gezien-v1']=JSON.stringify(s)},ids[5]);
  await p.goto(OUD);await p.waitForURL(NW);await p.waitForTimeout(500);const n=JSON.parse((await kijk(p))['gezien-v1']).d;assert(!n[ids[5]]);assert.equal(Object.keys(n).length,2999);assert.deepEqual(e,[]);await c.close()}
 // met account, en al iets geswiped op het nieuwe adres
 {const c=await mk(),p=await c.newPage();await p.goto(NW);await p.waitForSelector('.empty,.card');await p.evaluate(id=>{localStorage['gezien-v1']=JSON.stringify({d:{[id]:['watch',9e12]},w:{}})},ids[0]);
  await vul(p,{...alles,'gezien-account':{token:'GEHEIMTOKEN',name:'Jan',gn:'jan',f:[]}});
  const gezien=[];p.on('framenavigated',f=>gezien.push(f.url()));await p.goto(OUD);await p.waitForURL(NW);await p.waitForSelector('#join:not([hidden])',{timeout:15000});const l=await kijk(p);
  assert(!l['gezien-account']&&!JSON.stringify(l).includes('GEHEIM'));const o=JSON.parse(l['gezien-v1']).d;assert.deepEqual(o[ids[0]],['watch',9e12]);assert.equal(Object.keys(o).length,3000);
  assert((await p.textContent('#jwhy')).includes('als @jan'));await p.click('#jin');assert.equal(await p.inputValue('#an'),'jan');
  const code=gezien.find(u=>u.includes('verhuis.html#')).split('#')[1],{inflateRawSync}=require('zlib');assert(!inflateRawSync(Buffer.from(code,'base64url')).includes('GEHEIMTOKEN'));
  // zelfde link zonder het oude adres ervoor: eerst vragen
  const c2=await mk(),q=await c2.newPage();await q.goto(NW+'verhuis.html#'+code);await q.waitForSelector('#nee');await q.click('#nee');await q.waitForURL(NW);assert(!(await kijk(q))['gezien-verhuisd']);await c2.close();await c.close()}
 // vriendenlink op het oude adres
 {const c=await mk(),p=await c.newPage();await p.goto(NW);await p.waitForSelector('.empty,.card');
  const h=require('zlib').deflateRawSync(JSON.stringify([1,'0123456789ab','Piet',1e9,'gA','','',''])).toString('base64url');
  await p.goto(OUD+'#vriend=1'+h);await p.waitForURL(u=>u.host==='filmblik.app'&&!u.pathname.includes('verhuis'));await p.waitForSelector('#invite:not([hidden])');assert.equal(await p.textContent('#iname'),'Piet');await c.close()}
 // Engels: de taal gaat mee, ook uit een link met ?lang=en
 for(const via of ['keuze','link']){const c=await mk(),p=await c.newPage();await vul(p,{...alles,...(via==='keuze'?{'gezien-taal':'en'}:{})});await p.goto(OUD+(via==='link'?'?lang=en':''));await p.waitForURL(u=>u.host==='filmblik.app'&&!u.pathname.includes('verhuis'));await p.waitForSelector('#join:not([hidden])',{timeout:15000});
  assert((await p.textContent('#jwhy')).startsWith('Filmblik has moved'),via);assert.equal(await p.getAttribute('html','lang'),'en');assert.equal(Object.keys(JSON.parse((await kijk(p))['gezien-v1']).d).length,3000);await c.close()}
 // nieuw adres stuk, of nog zonder deze versie: blijven
 for(const s of ['stuk','oud']){if(s==='oud'&&process.env.ECHT)continue;const c=await mk(),p=await c.newPage();await vul(p,alles);stand=s;await p.goto(OUD);await p.waitForSelector('.empty,.card');await p.waitForTimeout(1500);assert.equal(p.url(),OUD,s);stand='goed';await c.close()}
 console.log('verhuizen ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,600),(e.stack.match(/verhuizen\.js:\d+:\d+/)||[])[0]);process.exit(1)});
