// Filmkast: openen via het plaatje onder Instellingen, inzoomen, dvd pakken, omdraaien, openen, terugzetten en sluiten.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],F=JSON.parse(fs.readFileSync(P+'/films.json')),V=[...F].sort((a,b)=>b.v-a.v);
assert.equal(JSON.parse(fs.readFileSync(P+'/kast.json')).length,F.length*12,'draai tools/kleuren.py');
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch(),maat={};
 await Promise.all([['leeg',0,390,760],['weinig',30,390,760],['veel',2500,390,760],['liggend',400,800,390],['rustig',300,1200,800]].map(async([n,k,w,h])=>{
  const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:n==='rustig'?'reduce':'no-preference'}),p=await c.newPage(),e=[];p.setDefaultTimeout(8000);p.on('pageerror',x=>e.push(x.message));
  const d={};V.slice(0,k).forEach((f,i)=>d[f.id]=['seen',i+1]);d[V[3000].id]=['no',1];await p.addInitScript(d=>{localStorage['gezien-v1']=JSON.stringify({d});localStorage['gezien-vraag']=999;localStorage['gezien-mijlpaal']=9},d);
  await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForSelector('.card:not(.back)');if(!k&&await p.locator('#nolb').isVisible())await p.click('#nolb');await p.click('#open');await p.click('#acc');
  if(n==='veel'){const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:4})}
  await p.click('#kastknop');await p.waitForSelector('#kast canvas');const st=()=>p.evaluate(()=>document.querySelector('#kast').state()),rust=()=>p.waitForFunction(()=>!document.querySelector('#kast').state().fly),shot=x=>OUT&&p.screenshot({path:`${OUT}/kast-${n}-${x}.png`});
  await p.waitForTimeout(2500);let s=await st();assert.equal(s.n,k,'alleen geziene films');maat[n]=s.cols*s.rows;await shot(1);
  if(!k){assert.match(await p.textContent('#kast [role=status]'),/nog leeg/);await p.keyboard.press('Escape')}
  else{const f=V[2],waar=()=>p.evaluate(i=>document.querySelector('#kast').where(i),f.id),tik=async()=>{const q=await waar();await p.mouse.click(...q)},wacht=x=>p.waitForFunction(x);
   await tik();await rust();assert((await st()).zoom>1.3,'ingezoomd');await tik();await wacht(()=>document.querySelector('#kast').state().held);assert.equal((await st()).held,f.id);await p.waitForTimeout(1500);await shot(2);
   assert((await p.textContent('#kast [role=status]')).includes(f.t));const k=async t=>{await p.click(`#kast .kb button:text-is("${t}")`);await p.waitForTimeout(700)};
   await k('Omdraaien');assert((await st()).back);await p.waitForFunction(()=>document.querySelector('#kast .tekst p:last-child').textContent.length>30);await shot(3);await k('Openen');s=await st();assert(s.open&&!s.back);await shot(4);await k('Sluiten');assert(!(await st()).open);
   await k('Zet terug');await wacht(()=>!document.querySelector('#kast').state().held);assert.equal(await p.locator('#kast .dv').count(),0);await p.click('#kast .kt button:text-is("Hele kast")');await rust();assert((await st()).zoom<1.01);
   await p.mouse.move(w/2,h/2);await p.mouse.wheel(0,-900);await p.waitForTimeout(150);assert((await st()).zoom>1.5,'scrollen zoomt');await p.mouse.down();await p.mouse.move(w/2-80,h/2-60,{steps:4});await p.mouse.up();await p.waitForTimeout(300);assert.equal((await st()).held,0,'slepen pakt niets');s=await st();console.log(n,s.cols+'x'+s.rows,'traagste beeld',Math.round(s.slow),'ms');
   await p.keyboard.press('Escape');await rust();await p.keyboard.press('Escape')}
  await p.waitForSelector('#kast',{state:'detached'});assert(await p.locator('#account').isVisible(),'terug bij instellingen');await p.click('#aclose');await p.click('#close');await p.click('#acts [data-a=no]');assert.deepEqual(e,[]);await c.close()}));
 assert(maat.veel>2*maat.weinig,'grote verzameling geeft een grotere kast');console.log('kast ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,500),(e.stack.match(/kast\.js:\d+:\d+/)||[])[0]);process.exit(1)})
