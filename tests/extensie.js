const {chromium}=require('playwright'),{execSync}=require('child_process'),fs=require('fs'),assert=require('assert');
const T=fs.mkdtempSync(require('os').tmpdir()+'/gezien-'), EXT=require('path').join(__dirname,'../gezien-swiper');
execSync('openssl req -x509 -newkey rsa:2048 -nodes -keyout k.pem -out c.pem -days 2 -subj /CN=letterboxd.com',{cwd:T,stdio:'ignore'});
// 1200 films: 20 per pagina; genre 1 = "jouw" genre
const films=[];for(let i=1;i<=1200;i++)films.push({id:i,title:(i%3?'Film, "nr" ':'Reeks ')+i,original_title:'x'+i,release_date:(1980+i%45)+'-01-01',vote_count:Math.round(30000/Math.sqrt(i)),genre_ids:[i%4],original_language:'en',poster_path:'/'+i+'.jpg'});
const seen=films.filter(f=>f.id%4===1&&f.id<300);
const q=s=>'"'+s.replace(/"/g,'""')+'"';
fs.mkdirSync(T+'/z',{recursive:true});
fs.writeFileSync(T+'/z/watched.csv','Date,Name,Year,Letterboxd URI\n'+seen.map(f=>`2024-01-01,${q(f.title)},${f.release_date.slice(0,4)},https://boxd.it/x`).join('\n'));
fs.writeFileSync(T+'/z/watchlist.csv','Date,Name,Year,Letterboxd URI\n2024-01-01,'+q(films[1].title)+',1982,x\n');
execSync('python3 -c "import zipfile;z=zipfile.ZipFile(\'e.zip\',\'w\',zipfile.ZIP_DEFLATED);[z.write(\'z/\'+n,n) for n in (\'watched.csv\',\'watchlist.csv\')]"',{cwd:T});
const zip=fs.readFileSync(T+'/e.zip');
let mode='ok';const posts=[];
const srv=require('https').createServer({key:fs.readFileSync(T+'/k.pem'),cert:fs.readFileSync(T+'/c.pem')},(q,r)=>{let d='';q.on('data',x=>d+=x).on('end',()=>{const p=q.url;const out=(s,b,h={})=>{r.writeHead(s,h);r.end(b)};
 if(q.method!=='GET'){posts.push([q.method,p,d]);return mode==='404'&&p.startsWith('/s/')?out(404,''):out(200,'{"result":true}',{'content-type':'application/json'});}
 if(p==='/data/export/')return out(200,zip);
 const m=p.match(/^\/tmdb\/(\d+)/);if(m)return mode==='403'?out(403,'x'):out(302,'',{location:'/film/f-'+m[1]+'/'});
 const id=(p.match(/f-(\d+)/)||[])[1]||'';
 out(200,`<html><head><meta name="production:identifier" content='{"lid":"L${id}","uid":"film:9${id}"}'></head><body data-tmdb-id="${id}"><script>var person={loggedIn:false};${mode==='out'?'':'person.loggedIn = true;'} supermodelCSRF='tok';</script></body></html>`,{'content-type':'text/html'});});}).listen(8443);
(async()=>{
 const dir=fs.mkdtempSync(T+'/p');
 const ctx=await chromium.launchPersistentContext(dir,{channel:'chromium',headless:true,ignoreHTTPSErrors:true,viewport:{width:1100,height:820},args:['--ignore-certificate-errors','--no-proxy-server','--host-resolver-rules=MAP letterboxd.com 127.0.0.1:8443','--disable-extensions-except='+EXT,'--load-extension='+EXT]});
 ctx.setDefaultTimeout(8000);const cors={'access-control-allow-origin':'*'};
 await ctx.route('https://api.themoviedb.org/**',r=>{const u=new URL(r.request().url()),p=u.pathname;const J=(b,s=200)=>r.fulfill({status:s,json:b,headers:cors});
  if(u.searchParams.get('api_key')!=='good')return J({},401);
  if(p.endsWith('/configuration'))return J({});
  if(p.includes('discover')){if(u.searchParams.get('with_original_language'))return J({results:[]});const g=+u.searchParams.get('page');return J({results:films.slice(g*20-20,g*20)});}
  if(p.includes('search'))return J({results:[]});
  const id=+p.split('/').pop();return J({credits:{crew:[],cast:[]},belongs_to_collection:null,recommendations:{results:films.slice(id,id+3)}});});
 await ctx.route('https://image.tmdb.org/**',r=>{const n=r.request().url().match(/(\d+)\.jpg/)[1];r.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 750"><rect width="500" height="750" fill="hsl(${n*47%360} 45% 35%)"/><circle cx="250" cy="300" r="140" fill="hsl(${n*47%360} 60% 65%)"/></svg>`})});
 let sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
 const id=sw.url().split('/')[2];const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>m.type()==='error'&&errs.push(m.text()));
 await pg.goto(`chrome-extension://${id}/app.html`);
 await pg.screenshot({path:T+'/1.png'});
 await pg.fill('#key','bad');await pg.click('#keyform button');await pg.waitForFunction(()=>/accepteert/.test(msg.textContent));
 await pg.fill('#key','good');await pg.click('#keyform button');const lt=await ctx.newPage();await lt.goto('https://letterboxd.com/');await pg.bringToFront();await pg.click('#import');
 await pg.waitForSelector('#play:not([hidden]) .card img').catch(async e=>{console.log('MSG',await pg.textContent('#msg'),errs,ctx.pages().map(p=>p.url()));await pg.screenshot({path:T+'/err.png'});process.exit(1)});await pg.waitForTimeout(2500);
 const st=()=>pg.evaluate(()=>({t:document.querySelector('#title').textContent,m:meta.textContent,s:sync.textContent,b:!banner.hidden&&banner.textContent}));
 const seenT=new Set(seen.map(f=>f.title));
 console.log('start',await st());await pg.screenshot({path:T+'/2.png'});
 // sleep-gebaar naar rechts
 const b=await pg.locator('.card:not(.back)').boundingBox();const cx=b.x+b.width/2,cy=b.y+b.height/2;
 const first=(await st()).t;assert(!seenT.has(first)&&first!==films[1].title);
 await pg.mouse.move(cx,cy);await pg.mouse.down();await pg.mouse.move(cx+140,cy+10,{steps:8});await pg.screenshot({path:T+'/3.png'});await pg.mouse.up();
 await pg.waitForTimeout(400);const second=(await st()).t;assert.notEqual(first,second);
 await pg.keyboard.press('ArrowUp');await pg.waitForTimeout(350);
 await pg.keyboard.press('ArrowLeft');await pg.waitForTimeout(350);
 const u=(await st()).t;await pg.keyboard.press('ArrowRight');await pg.waitForTimeout(350);await pg.keyboard.press('z');await pg.waitForTimeout(100);assert.equal((await st()).t,u);
 await pg.waitForTimeout(9000);console.log('posts',posts,await st());assert.equal(posts.length,2);
 // verzonden actie terugdraaien: eerst links, dan watchlist
 await pg.keyboard.press('z');await pg.keyboard.press('z');await pg.waitForTimeout(6000);console.log('undo',posts.slice(2));assert.match(posts[2][1],/remove-from-watchlist/);
 mode='404';await pg.keyboard.press('ArrowRight');await pg.waitForTimeout(7000);console.log('fallback',posts.slice(3));assert.match(posts[4][1],/mark-as-watched/);
 mode='out';await pg.keyboard.press('ArrowRight');await pg.waitForTimeout(6500);console.log('uitgelogd',await st());assert((await st()).b);
 await pg.reload();await pg.waitForSelector('#play:not([hidden]) .card');mode='ok';await pg.waitForTimeout(3500);console.log('na herladen',posts.slice(5),await st());assert.equal(posts.length,6);
 mode='403';await pg.keyboard.press('ArrowRight');await pg.waitForTimeout(6500);console.log('403',await st());mode='ok';await pg.click('[data-do=retry]');await pg.waitForTimeout(3000);console.log(await st());
 // aanbeveling: aandeel genre 1 en nooit iets dat al op LB staat
 let g=0,dup=0;const shown=new Set();for(let i=0;i<60;i++){const t=(await st()).t;const f=films.find(x=>x.title===t);if(shown.has(t)||seenT.has(t))dup++;shown.add(t);if(f.id%4===1)g++;await pg.keyboard.press(f.id%4===1?'ArrowRight':'ArrowLeft');await pg.waitForTimeout(60);}
 console.log('genre1 in 60 kaarten',g,'dubbel',dup);assert.equal(dup,0);
 await pg.click('#menu');await pg.waitForTimeout(400);await pg.screenshot({path:T+'/4.png'});await pg.click('#menu');
 await pg.setViewportSize({width:390,height:760});await pg.waitForTimeout(300);await pg.screenshot({path:T+'/5.png'});
 console.log('errors',errs);await ctx.close();process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
