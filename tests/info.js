// Tikken op de kaart: informatie openen, sluiten en swipen. Slepen mag het niet openen.
// Slaat de accountvraag over; die staat in account.js.
const zonderVraag=b=>{const n=b.newContext.bind(b);b.newContext=async o=>{const c=await n(o);await c.addInitScript(()=>{try{sessionStorage['gezien-start']=sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1,localStorage['gezien-uitleg']='{"friends":1,"account":1}',localStorage['gezien-raten']??=0;}catch{}});return c};b.newPage=async o=>(await b.newContext(o)).newPage();return b};
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],F=JSON.parse(fs.readFileSync(P+'/films.json')),I=JSON.parse(fs.readFileSync(P+'/info.json'));
assert.equal(F.length,I.length,'info.json hoort evenveel films te hebben als films.json');
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch().then(zonderVraag);
 const run=async(naam,o,tap)=>{const c=await b.newContext(o),p=await c.newPage(),e=[];p.setDefaultTimeout(6000);p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:'+srv.address().port);await p.waitForSelector('.card:not(.back)');
  const info=p.locator('#info'),title=()=>p.textContent('.card:not(.back):not(.fly) h2'),t=await title(),i=F.findIndex(f=>f.t+' '+f.y===t),box=await p.locator('.card:not(.back)').boundingBox(),x=box.x+box.width/2,y=box.y+box.height*.35;
  const click=()=>tap?p.touchscreen.tap(x,y):p.mouse.click(x,y);
  await click();await p.waitForTimeout(500);assert(await info.isVisible(),naam+': opent bij tikken');assert.equal(await p.textContent('.about h2'),t);await p.waitForFunction(x=>document.querySelector('.about').textContent.includes(x),I[i][0]);if(OUT)await p.screenshot({path:`${OUT}/i-${naam}.png`});
  await info.evaluate(n=>n.scrollTo(0,9999));await p.waitForTimeout(100);if(OUT)await p.screenshot({path:`${OUT}/j-${naam}.png`});const last=await p.locator('.about a[href*=letterboxd]').boundingBox(),acts=await p.locator('#acts .big').first().boundingBox();assert(last.y+last.height<acts.y,naam+': knoppen bedekken de laatste regel');
  await info.evaluate(n=>n.scrollTo(0,0));await p.click('#iclose');assert(await info.isHidden());assert.equal(await title(),t,'sluiten swipet niet');
  // slepen
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+30,y,{steps:4});await p.waitForTimeout(150);await p.mouse.up();await p.waitForTimeout(100);assert(await info.isHidden(),'klein stukje slepen opent niets');assert.equal(await title(),t);
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+200,y,{steps:5});await p.mouse.up();await p.waitForTimeout(400);assert(await info.isHidden());const t2=await title();assert.notEqual(t2,t,'slepen swipet');
  // toetsenbord, dan kiezen vanuit de informatie
  await p.focus('.card:not(.back) .more');await p.keyboard.press('Enter');await p.waitForTimeout(150);assert(await info.isVisible());await p.keyboard.press('Escape');assert(await info.isHidden());
  await click();await p.waitForTimeout(200);await p.click('#acts [data-a=watch]');await p.waitForTimeout(150);assert(await info.isHidden());assert(await p.locator('.saved').isVisible());await p.waitForTimeout(1500);assert.notEqual(await title(),t2);
  const d=await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('gezien-v1')).d).map(x=>x[0]).sort().join());assert.equal(d,'seen,watch');assert.deepEqual(e,[]);console.log(naam,'ok');await c.close()};
 const r=await Promise.allSettled([run('iphone',{...devices['iPhone 14']},true),run('klein',{viewport:{width:360,height:560},hasTouch:true,isMobile:true},true),run('computer',{viewport:{width:1200,height:800}},false)]);
 r.forEach(x=>x.reason&&console.log('FOUT',x.reason.message.slice(0,400)));process.exit(r.some(x=>x.reason)?1:0)})()
