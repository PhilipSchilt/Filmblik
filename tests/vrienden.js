// Twee mensen wisselen links uit: aankomen als nieuwkomer, terugsturen, plakken, bijwerken, verwijderen, kapotte links, testmodus.
// Slaat de accountvraag over; die staat in account.js.
const zonderVraag=b=>{const n=b.newContext.bind(b);b.newContext=async o=>{const c=await n(o);await c.addInitScript(()=>{try{localStorage['gezien-vraag']??=999}catch{}});return c};b.newPage=async o=>(await b.newContext(o)).newPage();return b};
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],F=JSON.parse(fs.readFileSync(P+'/films.json'));
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch().then(zonderVraag),U='http://localhost:'+srv.address().port+'/';
 const mk=async(o,claude)=>{const c=await b.newContext({...devices['iPhone 14'],...o}),docs=claude;
  if(claude){await c.exposeFunction('_set',(p,d)=>{docs[p]=d});await c.exposeFunction('_get',p=>docs[p]||null);await c.addInitScript(()=>{window.claude={use:async n=>n==='db'?{doc:p=>({set:d=>_set(p,d),onSnapshot:cb=>{_get(p).then(d=>cb({exists:!!d,data:()=>d,metadata:{fromCache:false}}))}})}:n==='user'?{isOwner:async()=>true,id:async()=>'u'}:null}})}
  await c.addInitScript(()=>{navigator.share=async o=>{window._s=o}});
  const p=await c.newPage();p.errs=[];p.setDefaultTimeout(6000);p.on('pageerror',x=>p.errs.push(x.message));return p};
 const go=async(p,h='')=>{await p.goto(U+h);await p.waitForSelector('.card:not(.back)');await p.waitForTimeout(400)};
 const shot=(p,n)=>OUT&&p.screenshot({path:`${OUT}/${n}.png`});
 const send=async p=>{await p.click('#send:not([disabled])');await p.waitForFunction(()=>window._s);const u=await p.evaluate(()=>{const u=window._s.url;window._s=null;return u});return u};
 // Anna: 1500 films gezien, watchlist met de film die Bram straks ziet
 const anna=await mk(),bram=await mk(),d={};F.slice(1,4800).forEach((f,i)=>d[f.id]=[(i*7919%101)<35?'seen':(i*31%97)<9?'watch':'no',i+1]);const eerste=[...F].sort((a,b)=>b.v-a.v).find(f=>f.t==='Interstellar');d[eerste.id]=['watch',5];
 await anna.addInitScript(d=>{if(!localStorage['gezien-v1'])localStorage['gezien-v1']=JSON.stringify({d})},d);await go(anna);
 await anna.click('#open');await anna.click('#pal');assert(await anna.locator('#send').isDisabled(),'zonder naam geen link');await anna.fill('#myname','Anna & Zoë 😀');const la=await send(anna);console.log('linklengte',la.length);assert(la.length<2500);await shot(anna,'v1');
 // Bram is nieuw en komt binnen via de link
 await go(bram,la.slice(U.length));assert.equal(await bram.textContent('#iname'),'Anna & Zoë 😀');const n=Object.values(d).filter(x=>x[0]==='seen').length;assert((await bram.textContent('#itext')).includes(n+' films'));await shot(bram,'v2');assert(!bram.url().includes('vriend'));
 await bram.click('#iyes');assert(await bram.locator('#welcome').isVisible(),'nieuwkomer krijgt daarna het welkom');await bram.click('#nolb');
 assert((await bram.textContent('.card:not(.back) h2')).startsWith('Interstellar'));await bram.click('.card:not(.back) .more',{force:true});await bram.waitForTimeout(500);const tx=await bram.textContent('.about');assert.match(tx,/VriendenAnna & Zoë 😀wil hem zien/);await bram.evaluate(()=>document.querySelector('#info').scrollTo(0,170));await shot(bram,'v3');
 await bram.click('#acts [data-a=seen]');await bram.waitForTimeout(350);
 // de bits kloppen voor elke film
 const fout=await bram.evaluate(async([s,F])=>{const v=JSON.parse(localStorage['gezien-vrienden']),p=Object.values(v.f)[0];const u=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),b=u(p.s),w=u(p.w);return F.filter((id,i)=>!!(b[i>>3]>>(i&7)&1)!==(s[id]?.[0]==='seen')||!!(w[i>>3]>>(i&7)&1)!==(s[id]?.[0]==='watch')).length},[d,F.map(f=>f.id)]);assert.equal(fout,0);
 // Bram stuurt terug, Anna plakt
 await bram.click('#open');await bram.click('#pal');await bram.fill('#myname','Bram');const lb=await send(bram);
 await anna.fill('#paste','https://voorbeeld.nl');await anna.waitForTimeout(100);assert.match(await anna.textContent('#pmsg'),/geen geldige/);await anna.fill('#paste',lb.slice(0,-9));await anna.waitForTimeout(100);assert(await anna.locator('#invite').isHidden());
 await anna.fill('#paste','Kijk: '+lb);await anna.click('#iyes');assert.match(await anna.textContent('#pals'),/Bram1 film gezien, 0 samen/);await shot(anna,'v4');
 // bijwerken: zelfde persoon, geen dubbele
 await bram.click('#pclose');await bram.click('#close');for(let i=0;i<5;i++){await bram.click('#acts [data-a=seen]');await bram.waitForTimeout(40)}await bram.click('#open');await bram.click('#pal');const lb2=await send(bram);await anna.fill('#paste',lb2);await anna.waitForSelector('#invite:not([hidden])');assert.equal(await anna.textContent('#iyes'),'Bijwerken');await anna.click('#iyes');assert.equal(await anna.locator('#pals li').count(),1);assert.match(await anna.textContent('#pals'),/6 films/);
 await bram.fill('#paste',lb2);await bram.waitForSelector('#invite:not([hidden])');assert.match(await bram.textContent('#iname'),/eigen link/);await bram.click('#iyes');
 // bekende film in de bibliotheek van Anna toont Bram; verwijderen haalt het weg en blijft weg
 await anna.reload();await anna.waitForSelector('.card:not(.back)');await anna.click('#open');await anna.click('#pal');await anna.click('#pals button');assert.match(await anna.textContent('#pals'),/Nog niemand/);await anna.reload();await anna.waitForSelector('.card:not(.back)');await anna.click('#open');await anna.click('#pal');assert.match(await anna.textContent('#pals'),/Nog niemand/);
 // testmodus raakt je vrienden niet
 const voor=await bram.evaluate(()=>localStorage['gezien-vrienden']);await bram.click('#pclose');await bram.click('#lead');await bram.click('[data-test]');await bram.click('#nolb');await bram.click('#open');await bram.click('#pal');assert.match(await bram.textContent('#pals'),/Nog niemand/);await bram.fill('#myname','Test');await bram.click('#pclose');await bram.click('#close');await bram.click('#tstop');assert.equal(await bram.evaluate(()=>localStorage['gezien-vrienden']),voor);await bram.click('#open');await bram.click('#pal');assert.match(await bram.textContent('#pals'),/Anna/);
 // in Claude: online bewaard, link wijst naar de website
 const docs={'swipes/main':{d,w:{},wt:1}},ik=await mk({viewport:{width:360,height:560}},docs);await go(ik);await ik.click('#open');await ik.click('#pal');await ik.fill('#myname','Eigenaar');assert((await send(ik)).startsWith('https://philipschilt.github.io/Tinderboxd/gezien-mobiel/#vriend='));await ik.fill('#paste',lb2);await ik.click('#iyes');await ik.waitForTimeout(200);assert.equal(Object.keys(docs['swipes/vrienden'].f).length,1);await ik.evaluate(()=>localStorage.removeItem('gezien-vrienden'));const id=docs['swipes/vrienden'].id;await go(ik);await ik.click('#open');await ik.click('#pal');await ik.waitForTimeout(200);assert.match(await ik.textContent('#pals'),/Bram/);assert.equal(await ik.inputValue('#myname'),'Eigenaar');assert.equal(docs['swipes/vrienden'].id,id);
 await ik.click('#pclose');await ik.click('#close');await shot(ik,'v5');
 // kapotte link in de adresbalk
 const x=await mk();await go(x,'#vriend=1kapot');await x.waitForSelector('#note:not([hidden])');assert.match(await x.textContent('#note'),/niet compleet/);
 for(const p of [anna,bram,ik,x])assert.deepEqual(p.errs,[]);console.log('vrienden ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,600),e.stack.split('\n').filter(l=>l.includes('vrienden.js')).slice(0,2).join());process.exit(1)})
