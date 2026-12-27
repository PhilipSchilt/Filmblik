// Slaat de accountvraag over; die staat in account.js.
const zonderVraag=b=>{const n=b.newContext.bind(b);b.newContext=async o=>{const c=await n(o);await c.addInitScript(()=>{try{sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1;localStorage['gezien-vraag']??=999}catch{}});return c};b.newPage=async o=>(await b.newContext(o)).newPage();return b};
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');const P=path.join(__dirname,'../gezien-mobiel'),T=fs.mkdtempSync(require('os').tmpdir()+'/gezien-');
const F=JSON.parse(fs.readFileSync(P+'/films.json')),by=new Map(F.map(f=>[f.id,f]));
// Verzonnen Letterboxd-export
const pick=F.filter(f=>f.v>2000&&!f.d.includes('Andrei Tarkovsky')&&![10020,36557,109451,10112].includes(f.id)).filter((f,i)=>i%5===0),own={s:pick.slice(20).map(f=>f.id),w:pick.slice(0,20).map(f=>f.id),n:pick.length-20,t:Date.now()};
const row=f=>`2024-01-01,"${f.t.replace(/"/g,'""')}",${f.y},x`,ZIP=T+'/export.zip';
fs.writeFileSync(T+'/watched.csv','Date,Name,Year,Letterboxd URI\n'+pick.slice(20).map(row).join('\n'));fs.writeFileSync(T+'/watchlist.csv','Date,Name,Year,Letterboxd URI\n'+pick.slice(0,20).map(row).join('\n'));
require('child_process').execSync('python3 -m zipfile -c export.zip watched.csv watchlist.csv',{cwd:T});
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const u=()=>'http://localhost:'+srv.address().port+'/';
(async()=>{const b=await chromium.launch().then(zonderVraag);
 const mk=async(mode,docs)=>{const c=await b.newContext({...devices['iPhone 14'],acceptDownloads:true});const sets=[];
  if(mode!=='site'){await c.exposeFunction('_set',(p,d)=>{sets.push(p);if(mode==='guest')return false;docs[p]=d;return true});await c.exposeFunction('_get',p=>docs[p]||null);
  await c.addInitScript(m=>{window.claude={use:async n=>n==='db'?{doc:p=>({set:async d=>{if(!await _set(p,d))throw {code:'invalid_argument'}},onSnapshot:cb=>{_get(p).then(d=>cb({exists:!!d,data:()=>d,metadata:{fromCache:false}}))}})}:n==='user'?{isOwner:async()=>m==='owner',id:async()=>m==='owner'?'u_1':'u_2'}:n==='downloads'&&m==='owner'?{save:async x=>{window._f=x}}:null}},mode);}
  const p=await c.newPage();p.errs=[];p.sets=sets;p.on('pageerror',e=>p.errs.push(e.message));p.setDefaultTimeout(6000);await p.goto(u());await p.waitForSelector('.card:not(.back)');await p.waitForTimeout(700);return p};
 const ti=p=>p.textContent('.card:not(.back):not(.fly) h2');
 const cur=async p=>{const t=(await ti(p));return F.filter(f=>f.t+' '+f.y===t)};
 const owner=async()=>{const old={};for(const id of [10020,36557,109451])old[id]=['seen',1];old[10112]=['no',2];const docs={'swipes/main':{d:old,w:{bias:-1.9,pop:.7,rec:0,not:-.7,genre:.6,decade:.7,lang:.6,coll:1.2,people:-.6},wt:5},'swipes/letterboxd':own};
  const p=await mk('owner',docs);assert(await p.locator('#welcome').isHidden());const s=new Set([...own.s,...own.w,...Object.keys(old).map(Number)]);
  assert((await cur(p)).some(f=>!s.has(f.id)));await p.screenshot({path:T+'/n1.png'});
  await p.click('#filter');await p.click('#genres >> text=Horror');await p.click('#eras >> text=Jaren 80');await p.screenshot({path:T+'/n2.png',fullPage:false});const c1=await p.textContent('#fgo');await p.click('#fgo');
  for(let i=0;i<12;i++){const f=await cur(p);assert(f.some(x=>x.g.includes(27)&&x.y>=1980&&x.y<1990&&!s.has(x.id)),await ti(p));await p.click('[data-a=no]');await p.waitForTimeout(40)}
  await p.click('#filter');await p.click('#fclear');await p.fill('#dq','tarkov');await p.waitForTimeout(100);await p.click('#dirs button');await p.evaluate(()=>document.querySelector('#picked').scrollIntoView());await p.screenshot({path:T+'/n3.png'});const c2=await p.textContent('#fgo');await p.click('#fgo');assert((await cur(p)).some(x=>x.d.includes('Andrei Tarkovsky')));
  let k=0;while(await p.locator('.empty').count()===0&&k<20){await p.click('[data-a=seen]');await p.waitForTimeout(60);k++}
  assert.match(await p.textContent('.empty'),/dit filter/);await p.click('#open');await p.click('#lead');await p.waitForTimeout(1200);await p.screenshot({path:T+'/n4.png'});await p.click('[data-x=seen]');const csv=await p.evaluate(()=>_f.data);assert(csv.includes('Tarkov')===false&&csv.split('\n').length-2===k+3,csv.split('\n').length+' '+k);
  assert(p.sets.every(x=>x==='swipes/main'));console.log('eigenaar ok',c1,'|',c2,'| fouten',p.errs)};
 const guest=async()=>{const p=await mk('guest',{});assert(await p.locator('#welcome').isVisible());await p.screenshot({path:T+'/n5.png'});
  assert(await p.locator('#welcome input').isHidden()||!(await p.locator('#lbsteps').isVisible()));await p.click('#haslb');
  await p.locator('#welcome input').setInputFiles({name:'x.txt',mimeType:'text/plain',buffer:Buffer.from('hallo')});await p.waitForTimeout(150);assert.match(await p.textContent('#welcome .imsg'),/geen films/);
  await p.locator('#welcome input').setInputFiles(ZIP);await p.waitForTimeout(500);assert(await p.locator('#welcome').isHidden());
  const L=await p.evaluate(()=>JSON.parse(localStorage.getItem('gezien-lb')));const miss=own.s.filter(i=>!L.s.includes(i));assert(miss.length<own.s.length*.02);console.log('gast: export',L.n,'herkend',L.s.length,'van',own.s.length,'wl',L.w.length,'gemist',miss.slice(0,6).map(i=>by.get(i).t+' '+by.get(i).y),'extra',L.s.filter(i=>!own.s.includes(i)).length);
  const seen=[];for(let i=0;i<8;i++){seen.push(await ti(p));await p.click('[data-a=seen]');await p.waitForTimeout(40)}console.log(seen.join(' | '));
  await p.waitForTimeout(1300);assert(p.sets.every(x=>x.startsWith('data/users/u_2/')));assert(await p.locator('#note').isHidden());await p.click('#open');await p.click('#lead');assert.match(await p.textContent('#where'),/alleen in deze browser/);
  await p.reload();await p.waitForSelector('.card:not(.back)');await p.click('#open');await p.click('#lead');assert.match(await p.textContent('[data-x=seen]'),/\(8\)/);console.log('gast ok, fouten',p.errs)};
 const site=async()=>{const p=await mk('site');await p.click('#nolb');await p.click('[data-a=seen]');await p.click('#open');await p.click('#lead');const [d]=await Promise.all([p.waitForEvent('download'),p.click('[data-x=seen]')]);console.log('site ok',d.suggestedFilename(),fs.readFileSync(await d.path(),'utf8').trim().split('\n'),'fouten',p.errs)};
 const r=await Promise.allSettled([owner(),guest(),site()]);r.forEach(x=>x.reason&&console.log('FOUT',x.reason.message.slice(0,500)));
 process.exit(r.some(x=>x.reason)?1:0)})()
