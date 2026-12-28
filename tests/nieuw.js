// Iemand zonder Letterboxd: welkom, swipen, eenmalige uitleg na 30 films, lijst met uitleg over een account.
// Slaat de accountvraag over; die staat in account.js.
const zonderVraag=b=>{const n=b.newContext.bind(b);b.newContext=async o=>{const c=await n(o);await c.addInitScript(()=>{try{sessionStorage['gezien-start']=sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1,localStorage['gezien-uitleg']='{"friends":1,"account":1}',localStorage['gezien-raten']??=0;}catch{}});return c};b.newPage=async o=>(await b.newContext(o)).newPage();return b};
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2];
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch().then(zonderVraag);
 const run=async(naam,o)=>{const c=await b.newContext(o),p=await c.newPage(),e=[];p.setDefaultTimeout(6000);p.on('pageerror',x=>e.push(x.message));const shot=n=>OUT&&p.screenshot({path:`${OUT}/${n}-${naam}.png`});
  await p.goto('http://localhost:'+srv.address().port);await p.waitForSelector('.card:not(.back)');await p.waitForTimeout(500);assert.equal(await p.locator('.sheet:not([hidden])').count(),0,'meteen swipen');await shot('w1');
  await p.click('#acc');await p.click('#lead');assert(await p.locator('ol .new').isVisible());assert.match(await p.textContent('#lbh'),/al\?/);await p.click('#xclose');await p.click('#aclose');
  for(let i=0;i<30;i++){assert(await p.locator('#mile').isHidden());await p.click('#acts [data-a=seen]');await p.waitForTimeout(30)}
  await p.waitForTimeout(450);assert(await p.locator('#mile').isVisible());assert.match(await p.textContent('#mile h2'),/^30 films/);await shot('w2');
  await p.click('#mlist');assert(await p.locator('#list').isVisible());assert.equal(await p.locator('#grid button').count(),30);await shot('w4');await p.click('#acc');await p.click('#lead');assert.match(await p.textContent('[data-x=seen]'),/\(30\)/);await shot('w3');await p.click('#xclose');await p.click('#aclose');
  await p.click('#acts [data-a=seen]');await p.waitForTimeout(450);assert(await p.locator('#mile').isHidden(),'uitleg komt maar één keer');
  await p.reload();await p.waitForSelector('.card:not(.back)');await p.waitForTimeout(300);assert.deepEqual(e,[]);console.log(naam,'ok')};
 const r=await Promise.allSettled([run('iphone',devices['iPhone 14']),run('klein',{viewport:{width:360,height:560},hasTouch:true,isMobile:true}),run('computer',{viewport:{width:1200,height:800}})]);
 r.forEach(x=>x.reason&&console.log('FOUT',x.reason.message.slice(0,400)));process.exit(r.some(x=>x.reason)?1:0)})()
