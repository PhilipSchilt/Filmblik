// Als app op je telefoon: installeren op Android en iPhone, en de terugknop van Android.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');const P=path.join(__dirname,'../gezien-mobiel'),F=JSON.parse(fs.readFileSync(P+'/films.json')),OUT=process.env.BEELD;
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':f.endsWith('png')?'image/png':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',d={};F.slice(0,60).forEach((f,i)=>d[f.id]=['seen',i+1]);
 const mk=async(toestel,voor)=>{const {defaultBrowserType,...o}=devices[toestel],c=await b.newContext(o),p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>assert.fail(e.message));await p.route(/supabase\.co/,r=>r.abort());
  await p.addInitScript(d=>{sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1;localStorage['gezien-mijlpaal']=1;localStorage['gezien-v1']=JSON.stringify({d})},d);if(voor)await p.addInitScript(voor);await p.goto(U);await p.waitForSelector('.card:not(.back)');return p};
 // manifest: Chrome wil een icoon van 192 en van 512 dat echt zo groot is
 const m=JSON.parse(fs.readFileSync(P+'/manifest.json'));assert.equal(m.display,'standalone');for(const i of m.icons){const h=fs.readFileSync(path.join(P,i.src));assert.equal(`${h.readUInt32BE(16)}x${h.readUInt32BE(20)}`,i.sizes)}for(const s of ['192x192','512x512'])assert(m.icons.some(i=>i.sizes===s));assert(m.icons.some(i=>i.purpose==='maskable'));
 // Android: eerst uitleg, met de vraag van Chrome een knop, daarna weg
 const p=await mk('Pixel 7');const cdp=await p.context().newCDPSession(p);assert.deepEqual((await cdp.send('Page.getAppManifest')).errors,[]);
 await p.click('#acc');assert.match(await p.textContent('#apphoe'),/startscherm/);assert(await p.isHidden('#appzet'));
 await p.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.gevraagd=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)});
 await p.locator('#appzet').scrollIntoViewIfNeeded();if(OUT)await p.screenshot({path:OUT+'/app-android.png'});await p.click('#appzet');assert.equal(await p.evaluate(()=>window.gevraagd),1);await p.evaluate(()=>dispatchEvent(new Event('appinstalled')));assert(await p.isHidden('#app'));await p.click('#aclose');await p.close();
 // iPhone: uitleg met de hand, en een waarschuwing over de lege lijst; in de app zelf niets
 const i=await mk('iPhone 14');await i.click('#acc');assert.match(await i.textContent('#apphoe'),/Zet op beginscherm.*lege lijst/);await i.locator('#app').scrollIntoViewIfNeeded();if(OUT)await i.screenshot({path:OUT+'/app-iphone.png'});await i.close();
 const s=await mk('iPhone 14',()=>Object.defineProperty(navigator,'standalone',{value:true}));await s.click('#acc');assert(await s.isHidden('#app'));await s.close();
 const w=await mk('Desktop Chrome');await w.click('#acc');assert(await w.isHidden('#app'));await w.close();
 // Terugknop van Android: hier is dat Escape, die alleen bij de browser aankomt en niet bij de pagina zelf
 const t=await mk('Pixel 7',()=>addEventListener('keydown',e=>{if(e.isTrusted&&e.key==='Escape')e.stopImmediatePropagation()},true));
 const open=()=>t.$$eval('.sheet:not([hidden]),#info:not([hidden]),#lib:not([hidden]),#rate:not([hidden]),#kast',l=>l.map(e=>e.id).join()),terug=async(o)=>{await t.keyboard.press('Escape');await t.waitForTimeout(250);assert.equal(await open(),o)};
 await terug('');await t.click('#acc');await t.click('#lead');assert.match(await open(),/export/);await terug('account');await terug('');
 await t.click('.card:not(.back) .more');await t.waitForTimeout(300);assert.match(await open(),/info/);await terug('');
 await t.click('#open');await t.click('#grid button');assert.match(await open(),/lib/);await terug('list');await t.click('#kastknop');await t.waitForSelector('#kast');await t.waitForTimeout(500);await terug('list');await t.click('#raten');await terug('list');await terug('');
 await t.click('#ser');await t.waitForFunction(()=>!document.querySelector('#sload').textContent);await terug('');await t.click('#filter');await terug('');
 await t.click('#pal');await t.click('#swipe');assert.equal(await open(),'');await t.click('#pal');await terug('');
 console.log('app ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,500),(e.stack.match(/app\.js:\d+:\d+/)||[])[0]);process.exit(1)})
