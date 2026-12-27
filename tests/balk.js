// Balk onderin: Swipen, Series, Vrienden, Mijn films en Instellingen. Bovenin alleen de titel, de ratingmodus en het filter.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');const P=path.join(__dirname,'../gezien-mobiel'),F=JSON.parse(fs.readFileSync(P+'/films.json')),OUT=process.env.BEELD;
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',d={};F.slice(0,90).forEach((f,i)=>d[f.id]=[i%3?'seen':'no',i+1]);
 await Promise.all([['lb',390,760],['',390,760],['lb',320,560],['',320,560],['',360,560],['lb',1200,800],['fh',390,760],['fh',320,560],['fh',820,1100]].map(async([st,w,h])=>{
  const mk=async(films)=>{const p=await b.newPage({viewport:{width:w,height:h}});p.setDefaultTimeout(8000);p.on('pageerror',e=>assert.fail(e.message));await p.route(/supabase\.co/,r=>r.abort());await p.addInitScript(([d,st])=>{sessionStorage['gezien-profiel']=1;sessionStorage['gezien-tour']=1;localStorage['gezien-mijlpaal']=1;localStorage['gezien-stijl']=st;if(d)localStorage['gezien-v1']=JSON.stringify({d})},[films,st]);await p.goto(U);await p.waitForSelector('.card:not(.back)');return p};
  const p=await mk(d),open=()=>p.$$eval('.sheet:not([hidden])',l=>l.map(e=>e.id).join()),aan=()=>p.$$eval('#nav [aria-current]',l=>l.map(e=>e.textContent).join()),wie=async(o,a)=>{assert.equal(await open(),o);assert.equal(await aan(),a)};
  // Ligt de knop in beeld en bovenop?
  const vrij=(q,s)=>q.$$eval(s,l=>l.every(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&e.contains(t)}));
  assert.deepEqual(await p.$$eval('header>*',l=>l.map(e=>e.id||e.textContent)),['Tinderboxd','rmode','filter']);assert.deepEqual(await p.$$eval('#nav button',l=>l.map(e=>e.textContent.trim())),['Swipen','Series','Vrienden','Mijn films','Instellingen']);
  assert(await vrij(p,'#nav button, #acts button:not(:disabled), header button'),`knoppen in beeld ${st} ${w}x${h}`);assert(await p.evaluate(()=>{const a=document.querySelector('#acts').getBoundingClientRect();return[...document.querySelectorAll('#acts button')].every(e=>{const r=e.getBoundingClientRect();return r.left>=a.left-1&&r.right<=a.right+1})&&a.bottom<=document.querySelector('#nav').getBoundingClientRect().top}),`knoppen op de kaart ${st} ${w}x${h}`);
  await wie('','Swipen');
  for(const [k,id,t] of [['pal','friends','Vrienden'],['open','list','Mijn films'],['acc','account','Instellingen']]){await p.click('#'+k);await wie(id,t);assert(await vrij(p,'#nav button'),'balk blijft zichtbaar bij '+id);if(OUT)await p.waitForTimeout(400),await p.screenshot({path:`${OUT}/balk-${id}-${st||'t'}-${w}.png`})}
  await p.click('#aclose');await wie('','Swipen');
  // scherm daaronder: de knop gaat terug naar het begin, nog een keer terug naar het swipen
  await p.click('#open');await p.click('#raten');assert.equal(await aan(),'Mijn films');await p.click('#open');await wie('list','Mijn films');await p.click('#open');await wie('','Swipen');
  await p.click('#acc');await p.click('#lead');assert(await p.isVisible('#xclose'));assert.equal(await aan(),'Instellingen');await p.keyboard.press('Escape');await wie('account','Instellingen');await p.click('#lead');await p.click('#acc');await wie('account','Instellingen');await p.click('#acc');await wie('','Swipen');
  await p.click('#open');await p.click('#raten');await p.click('#pal');await wie('friends','Vrienden');await p.keyboard.press('Escape');await wie('','Swipen');
  // Swipen brengt je overal vandaan in één tik terug
  for(const l of [['pal'],['open'],['open','raten'],['acc','lead'],['acc']]){for(const k of l)await p.click('#'+k);await p.click('#swipe');await wie('','Swipen')}await p.click('.card:not(.back) .more');await p.waitForTimeout(300);await p.click('#swipe');assert(await p.isHidden('#info'));
  // onderaan de lijst valt niets achter de balk
  await p.click('#open');await p.evaluate(()=>{const l=document.querySelector('#list');l.scrollTop=1e6});await p.waitForTimeout(200);assert(await p.evaluate(()=>[...document.querySelectorAll('#grid button')].at(-1).getBoundingClientRect().bottom<=document.querySelector('#nav').getBoundingClientRect().top));
  // inloggen ligt over alles, en Terug gaat naar waar je was
  await p.click('#nosync button');assert(!await vrij(p,'#nav button'));await p.click('#aclose');await wie('list','Mijn films');await p.close();
  // een nieuwe gebruiker kan meteen swipen
  const n=await mk(null);assert.equal(await n.locator('.sheet:not([hidden])').count(),0);assert(await vrij(n,'#nav button'));await n.close()}));
 console.log('balk ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,500),(e.stack.match(/balk\.js:\d+:\d+/)||[])[0]);process.exit(1)})
