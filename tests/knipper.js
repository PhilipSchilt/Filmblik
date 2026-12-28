// Opstarten: het filmblik knippert één keer en schuift naar de kop; niet na herladen, niet bij minder beweging, en tikken slaat het over zonder te swipen.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2];
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/';
 const mk=async(o={},stijl='fh')=>{const c=await b.newContext({viewport:{width:390,height:760},...o});await c.route(/supabase\.co|tmdb/,r=>r.abort());await c.addInitScript(k=>{sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1;localStorage['gezien-stijl']??=k},stijl);const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>assert.fail(e.message));return p};
 const weg=p=>p.waitForSelector('#start',{state:'detached'}),kop=p=>p.$eval('body>header .blik',e=>{const r=e.getBoundingClientRect();return[r.x,r.y,r.width]});
 await Promise.all([['fh',390],['lb',360],['',1200]].map(async([k,w])=>{const p=await mk({viewport:{width:w,height:760},deviceScaleFactor:OUT?2:1},k);await p.addInitScript(()=>{const m=window.meet={l:[]};let t0;(function f(){const s=document.querySelector('#start:not([hidden])');if(s){t0??=performance.now();m.ms=performance.now()-t0;m.l.push(+/stroke="#000"/.test(s.querySelector('g').innerHTML));const a=s.querySelector('.blik').getBoundingClientRect();if(s.classList.contains('klaar'))window.laatst=[a.x,a.y,a.width]}if(!t0||s)requestAnimationFrame(f)})()});await p.goto(U);
  // één keer dicht: het deksel laat dan de bovenkant met de ring zien (stroke), daarvoor en daarna niet
  // meten begint al voor de pagina laadt, anders mist een traag toestel het begin
  await weg(p);const r=await p.evaluate(()=>window.meet);
  assert.equal(r.l.join('').replace(/(.)\1+/g,'$1'),'010',k+' knippert één keer: '+r.l.join(''));assert(r.ms<2600,k+' duurt '+r.ms);const l=await p.evaluate(()=>window.laatst),d=await kop(p);for(let i=0;i<3;i++)assert(Math.abs(l[i]-d[i])<2,`${k}: landt op de plek in de kop ${l} ${d}`);
  assert.equal(await p.title(),'Filmblik');if(OUT)await p.screenshot({path:`${OUT}/kop-${k||'ti'}.png`});await p.reload();await p.waitForSelector('.card:not(.back)');assert.equal(await p.$('#start'),null,'niet na herladen')}));
 {const p=await mk({reducedMotion:'reduce'});await p.goto(U);await p.waitForSelector('.card:not(.back)');assert.equal(await p.$('#start'),null)}
 {const p=await mk();await p.goto(U);await p.waitForSelector('.card:not(.back)',{state:'attached'});if(await p.$('#start')){await p.mouse.click(280,690);await weg(p)}assert.deepEqual(await p.evaluate(()=>Object.keys(JSON.parse(localStorage['gezien-v1']||'{}').d||{})),[])}
 {const p=await mk();await p.goto(U);await p.waitForSelector('#start');const t=Date.now();await p.mouse.click(200,300);await weg(p);assert(Date.now()-t<500)}
 if(OUT){const p=await mk({deviceScaleFactor:2});await p.goto(U);for(let i=0;i<9;i++){await p.screenshot({path:`${OUT}/f${i}.png`,clip:{x:0,y:0,width:390,height:460}}).catch(()=>{});await p.waitForTimeout(90)}}
 console.log('ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,500));process.exit(1)})
