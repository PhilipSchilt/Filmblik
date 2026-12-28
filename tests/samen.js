// Samen kijken: wat jij en je vrienden nog willen zien, bij films en series. Vrienden komen hier uit links. Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert'),{leid,series}=require('./nepseries.js');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],F=JSON.parse(fs.readFileSync(P+'/films.json')),V=[...F].sort((a,b)=>(b.b||b.v)-(a.b||a.v));
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const bits=l=>{const b=new Uint8Array(Math.ceil(F.length/8));for(const f of l){const i=F.indexOf(f);b[i>>3]|=1<<(i&7)}return Buffer.from(b).toString('base64url')};
// Ik wil 0-4 zien en heb 5 gezien. Bram wil 0-2, 5, 6 en heeft 3 gezien. Cas wil 0 en 6-79 en heeft 1 gezien.
const ik={d:Object.fromEntries([...V.slice(0,5).map(f=>[f.id,['watch',5]]),[V[5].id,['seen',5]]])};
const vriend=(n,s,w,q)=>({n,t:1,a:1,s:bits(s),w:bits(w),...(q==null?{}:{q})}),W=n=>series[n].id;
const bram=vriend('Bram',[V[3]],[V[0],V[1],V[2],V[5],V[6]],`${W(0)},${W(1)},${W(2)}.1.2`),cas=vriend('Cas',[V[1]],[V[0],...V.slice(6,80)]);
(async()=>{const b=await chromium.launch(),errs=[];
 const mk=async(st,f,o={})=>{const c=await b.newContext({...devices['iPhone 14'],...o});await c.route(/supabase\.co|fonts\.g/,r=>r.abort());await leid(c);
  await c.addInitScript(d=>{sessionStorage['gezien-start']=sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1,localStorage['gezien-uitleg']='{"friends":1,"account":1}',localStorage['gezien-raten']??=0;for(const k in d)localStorage[k]??=typeof d[k]==='string'?d[k]:JSON.stringify(d[k])},{'gezien-v1':ik,'gezien-stijl':st,'gezien-mijlpaal':1,'gezien-series':{[W(0)]:['watch',5,0,0,0,0],[W(3)]:['watch',5,0,0,0,0]},'gezien-vrienden':{id:'aaaaaaaaaaaa',name:'Ik',nt:1,f}});
  const p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForSelector('#stage .card:not(.back)');await p.click('#pal');return p};
 const blok=(p,k)=>p.evaluate(k=>{const h=document.querySelectorAll('#guit h3')[k],g=h.nextElementSibling;return g.matches('.grid')?[...g.children].map(e=>+e.dataset.i):[]},k),nr=(...l)=>l.map(n=>F.indexOf(V[n]));
 const shot=async(p,n)=>{if(OUT){await p.waitForTimeout(700);await p.screenshot({path:`${OUT}/samen-${n}.png`})}};
 await Promise.all([
 // twee vrienden, films en series, in beide stijlen
 ...['lb','','fh'].map(async st=>{const p=await mk(st,{bbbbbbbbbbbb:bram,cccccccccccc:cas},{deviceScaleFactor:OUT?2:1});await p.click('#gopen');assert.match(await p.textContent('#gmsg'),/Kies een of meer/);
  await p.click('#gwie button:has-text("Bram")');assert.equal(await p.getAttribute('#gwie button:has-text("Bram")','aria-pressed'),'true');
  assert.deepEqual(await blok(p,0),nr(0,1,2));assert.deepEqual(await blok(p,1),nr(4,6),'gezien door een van ons valt weg');assert.equal(await p.locator('#guit .grid').nth(1).locator('.badge').nth(1).textContent(),'Bram');await shot(p,'films-twee-'+(st||'tinder'));
  await p.click('#gwie button:has-text("Cas")');assert.deepEqual(await blok(p,0),nr(0));const r=await blok(p,1);assert.deepEqual(r.slice(0,2),nr(2,6),'wie het vaakst gewild is, eerst');assert.equal(r.length,60);assert.match(await p.textContent('#guit h3 >> nth=0'),/allemaal/);await shot(p,'films-drie-'+(st||'tinder'));
  await p.click('#guit >> text=Toon meer');assert.equal((await blok(p,1)).length,76);assert.equal(await p.locator('#guit >> text=Toon meer').count(),0);
  assert(await p.evaluate(()=>document.querySelector('#samen').scrollWidth<=innerWidth));
  // openen, zelf op gezien zetten en terug
  await p.click('#guit .grid >> nth=0 >> button >> nth=0');assert(await p.isVisible('#lib'));await p.click('.about [data-k=seen]');await p.keyboard.press('Escape');assert(await p.isVisible('#samen')&&await p.isHidden('#lib'));assert.deepEqual(await blok(p,0),[]);assert.match(await p.textContent('#guit'),/Nog geen films die op ieders watchlist/);
  // series: van Cas hebben we een oude link
  await p.click('[data-g=series]');await p.waitForFunction(()=>/link van Cas/.test(document.querySelector('#gmsg').textContent));await p.click('#gwie button:has-text("Cas")');await p.waitForFunction(()=>!document.querySelector('#gmsg').textContent&&document.querySelector('#guit h3'));
  assert.deepEqual(await blok(p,0),[0]);assert.deepEqual((await blok(p,1)).sort(),[1,3]);await shot(p,'series-'+(st||'tinder'));
  await p.click('#guit .grid button');assert(await p.isVisible('#sdetail'));await p.click('#sinfo .chips >> text=Niet gezien');await p.keyboard.press('Escape');assert(await p.isVisible('#samen')&&await p.isHidden('#sdetail'));await p.waitForFunction(()=>/Nog geen series/.test(document.querySelector('#guit').textContent));
  await p.keyboard.press('Escape');assert(await p.isHidden('#samen')&&await p.isVisible('#friends'));await p.click('#gopen');await p.click('#pal');assert(await p.isHidden('#samen')&&await p.isVisible('#friends'))}),
 // een vriend: meteen gekozen. Geen vrienden: geen knop
 (async()=>{const p=await mk('lb',{bbbbbbbbbbbb:bram},{viewport:{width:320,height:568}});await shot(p,'knop');await p.click('#gopen');assert.deepEqual(await blok(p,0),nr(0,1,2));const q=await mk('lb',{});assert(await q.isHidden('#gopen'))})(),
 ]);assert.deepEqual(errs,[]);console.log('samen ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,600),(e.stack.match(/samen\.js:\d+:\d+/)||[])[0]);process.exit(1)});
