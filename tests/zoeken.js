// Zoeken op titel bovenaan het filter: nieuwe film komt bovenop, bekende film opent met je keuze, ook met een actief filter.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2];
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch();
 await Promise.all([['iphone',390,760,''],['klein',320,560,'lb']].map(async([n,w,h,st])=>{const c=await b.newContext({viewport:{width:w,height:h}}),p=await c.newPage(),e=[];p.setDefaultTimeout(8000);p.on('pageerror',x=>e.push(x.message));await p.addInitScript(s=>{localStorage['gezien-stijl']=s;sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1;},st);await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForSelector('.card:not(.back)');
  const top=()=>p.textContent('.card:not(.back):not(.fly) h2'),hits=()=>p.locator('#titles button').allTextContents();
  await p.click('#filter');assert.equal((await hits()).length,0);await p.click('#genres >> text=Horror');
  await p.fill('#tq','amelie');assert.match((await hits())[0],/Am[ée]lie.*2001/);await p.fill('#tq','MATRIX the');assert.match((await hits())[0],/^The Matrix1999$/);await p.fill('#tq','up');assert.match((await hits())[0],/^Up2009$/);if(OUT)await p.screenshot({path:`${OUT}/z1-${n}.png`});
  assert(await p.evaluate(()=>document.querySelector('#fsheet').scrollWidth<=innerWidth));
  await p.fill('#tq','qqzzx');assert.match(await p.textContent('#titles'),/niet in de app/);await p.fill('#tq','the matrix');await p.click('#titles button');assert(await p.locator('#fsheet').isHidden());assert.equal(await top(),'The Matrix 1999');
  await p.click('#acts [data-a=no]');await p.waitForTimeout(400);assert.notEqual(await top(),'The Matrix 1999');
  await p.click('#filter');assert.equal(await p.inputValue('#tq'),'');await p.fill('#tq','the matrix');assert.match((await hits())[0],/1999, niet gezien/);await p.click('#titles button');await p.waitForTimeout(300);await p.click('#lib .chips >> text=Watchlist');await p.keyboard.press('Escape');assert.match((await hits())[0],/1999, watchlist/);assert(await p.locator('#fsheet').isVisible());
  await p.click('#fgo');assert(await p.locator('#fsheet').isHidden());assert.deepEqual(e,[]);console.log(n,'ok')}));process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,500),(e.stack.match(/zoeken\.js:\d+:\d+/)||[])[0]);process.exit(1)})
