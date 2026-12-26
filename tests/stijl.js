// Wisselen van uitstraling: werkt direct, blijft na herladen, alle knoppen passen, en teruggaan herstelt alles.
// Slaat de accountvraag over; die staat in account.js.
const zonderVraag=b=>{const n=b.newContext.bind(b);b.newContext=async o=>{const c=await n(o);await c.addInitScript(()=>{try{localStorage['gezien-vraag']??=999}catch{}});return c};b.newPage=async o=>(await b.newContext(o)).newPage();return b};
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2];
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch().then(zonderVraag),U='http://localhost:'+srv.address().port+'/';
 await Promise.all([['iphone',390,760],['klein',360,560],['computer',1200,800]].map(async([n,w,h])=>{
  const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500,deviceScaleFactor:1}),p=await c.newPage(),e=[];p.setDefaultTimeout(8000);p.on('pageerror',x=>e.push(x.message));
  const shot=k=>OUT&&p.screenshot({path:`${OUT}/${k}-${n}.png`}),wide=()=>p.evaluate(()=>[...document.querySelectorAll('header,#acts,#acts button,.sheet:not([hidden]),.sheet:not([hidden]) .top')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.id||x.className||x.tagName));
  const bg=()=>p.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  await p.goto(U);await p.waitForSelector('.card:not(.back)');await p.click('#nolb');for(let i=0;i<4;i++){await p.click('#acts [data-a=seen]');await p.waitForTimeout(350)}
  await p.click('#open');assert.deepEqual(await wide(),[]);await p.click('#acc');await shot('s1');await p.click('[data-look=lb]');assert.equal(await bg(),'rgb(20, 24, 28)');await p.waitForTimeout(500);assert.deepEqual(await wide(),[]);await shot('s2');
  await p.click('#aclose');await p.waitForTimeout(200);assert.deepEqual(await wide(),[]);await shot('s3');await p.click('#close');await p.reload();await p.waitForSelector('.card:not(.back)');await p.waitForTimeout(900);assert.equal(await bg(),'rgb(20, 24, 28)');assert.deepEqual(await wide(),[]);await shot('s4');
  // poster, titel en actieblok liggen onder elkaar, niet over elkaar
  const y=await p.evaluate(()=>{const r=q=>document.querySelector('.card:not(.back)'+q).getBoundingClientRect(),a=document.querySelector('#acts').getBoundingClientRect(),l=[...document.querySelectorAll('.card:not(.back) .txt p')].pop().getBoundingClientRect();return [r('>.pic').bottom,r(' h2').top,l.bottom,a.top,a.bottom,r('').bottom]});for(let i=1;i<y.length;i++)assert(y[i]>=y[i-1]-1,n+' '+y.map(Math.round));
  await p.click('#acts [data-a=watch]');await p.waitForTimeout(400);await shot('s5');await p.waitForTimeout(1100);await p.click('.card:not(.back) .more');await p.waitForTimeout(700);await shot('s6');await p.keyboard.press('Escape');
  await p.click('#filter');await p.waitForTimeout(150);assert.deepEqual(await wide(),[]);await shot('s7');await p.click('#genres button');await p.click('#fgo');assert.deepEqual(await wide(),[]);
  await p.click('#open');await p.click('#acc');await p.click('[data-look=""]');assert.equal(await bg(),'rgb(255, 255, 255)');assert.equal(await p.getAttribute('[name=theme-color]','content'),'#ffffff');await p.reload();await p.waitForSelector('.card:not(.back)');assert.equal(await bg(),'rgb(255, 255, 255)');await p.waitForTimeout(400);await shot('s8');
  assert.deepEqual(e,[]);console.log(n,'ok');await c.close()}));process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,500),(e.stack.match(/stijl\.js:\d+:\d+/)||[])[0]);process.exit(1)})
