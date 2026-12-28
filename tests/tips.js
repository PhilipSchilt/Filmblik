// Films en series tippen aan vrienden, met twee accounts. Nodig: PSQL (zie pg.sh). Met een map als argument ook plaatjes.
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert'),{execFileSync}=require('child_process'),{series,leid}=require('./nepseries.js');
const P=path.join(__dirname,'../gezien-mobiel'),OUT=process.argv[2],PS=process.env.PSQL?.split(' '),F=JSON.parse(fs.readFileSync(P+'/films.json'));
if(!PS){console.log('tips overgeslagen: zonder PSQL valt er niets te testen');process.exit(0)}
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
const sql=t=>execFileSync(PS[0],[...PS.slice(1),'-qAt','-v','ON_ERROR_STOP=1'],{input:t}).toString().trim();
const rpc=(fn,a)=>sql(`set role anon; select ${fn}(${Object.entries(a).filter(([,v])=>v!=null).map(([k,v])=>`${k} => '${(typeof v==='object'?JSON.stringify(v):String(v)).replace(/'/g,"''")}'`).join(',')});`);
const J=(fn,a)=>JSON.parse(rpc(fn,a)),X=process.env.ACHTER||Date.now().toString(36);
(async()=>{const b=await chromium.launch(),U='http://localhost:'+srv.address().port+'/',errs=[];let stuk='';
 const maak=n=>{const t=J('tb_signup',{name:n+X,pw:'popcorn1'}).token;return{n:n+X,token:t}},anna=maak('Anna'),bram=maak('Bram'),cas=maak('Cas');
 {const l=J('tb_people',{token:anna.token}).people;bram.id=l.find(x=>x.n===bram.n).id;cas.id=l.find(x=>x.n===cas.n).id;anna.id=J('tb_people',{token:bram.token}).people.find(x=>x.n===anna.n).id}
 J('tb_add',{token:anna.token,id:bram.id});
 // ---- database: alleen vrienden, geen rommel, terugnemen, en weg als je geen vrienden meer bent
 const tip=(van,naar,soort,item,aan)=>J('tb_tip',{token:van.token,naar:naar.id,soort,item,aan}),lijst=w=>J('tb_tips',{token:w.token});
 assert.deepEqual(tip(anna,cas,'f',680),{error:'friend'});assert.deepEqual(tip({token:'x'},bram,'f',680),{error:'session'});assert.deepEqual(J('tb_tips',{token:'x'}),{error:'session'});
 for(const [s,i] of [['x',5],['f',0],['f',-3],['s',1999999999]])assert.deepEqual(tip(anna,bram,s,i),{error:'data'});
 assert.throws(()=>sql('set role anon; select * from app.tip'));
 assert(tip(anna,bram,'f',680).ok&&tip(anna,bram,'f',680).ok&&tip(anna,bram,'s',680).ok);assert.deepEqual(lijst(bram).in.map(x=>x.slice(0,3)).sort(),[[anna.id,'f',680],[anna.id,'s',680]]);assert.deepEqual(lijst(anna).in,[]);assert.equal(lijst(anna).uit.length,2);assert.deepEqual(lijst(cas),{in:[],uit:[]});assert(Math.abs(lijst(bram).in[0][3]-Date.now())<60000);
 assert(tip(bram,anna,'f',680,false).ok);assert.equal(lijst(bram).in.length,2,'een ander kan je tip niet weghalen');
 J('tb_add',{token:cas.token,id:bram.id});tip(cas,bram,'f',13);J('tb_unfriend',{token:bram.token,id:cas.id});J('tb_add',{token:cas.token,id:bram.id});assert.equal(lijst(bram).in.length,2);assert.equal(lijst(cas).uit.length,0);
 sql(`insert into app.attempt (key) select 'tip:${cas.id}' from generate_series(1,120)`);assert.deepEqual(tip(cas,bram,'f',13),{error:'tips'});sql(`delete from app.attempt where key='tip:${cas.id}'`);
 tip(anna,bram,'f',680,false);tip(anna,bram,'s',680,false);assert.equal(lijst(bram).in.length,0);
 // ---- app
 const mk=async(w,init={},o={})=>{const c=await b.newContext({...devices['iPhone 14'],deviceScaleFactor:OUT?2:1,...o});
  await c.route(/supabase\.co/,async r=>{const fn=r.request().url().split('/rpc/')[1];if(stuk===fn)return r.abort();const t=rpc(fn,r.request().postDataJSON());r.fulfill({status:t?200:204,contentType:'application/json',body:t})});await c.route(/fonts\.googleapis|image\.tmdb/,r=>r.abort());await leid(c);
  await c.addInitScript(d=>{sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1,localStorage['gezien-uitleg']='{"friends":1,"account":1}',localStorage['gezien-raten']??=0;localStorage['gezien-mijlpaal']=localStorage['gezien-lbvraag']=1;for(const k in d)localStorage[k]??=typeof d[k]==='string'?d[k]:JSON.stringify(d[k])},{'gezien-account':{token:w.token,name:w.n,f:[]},...init});
  const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));await p.goto(U);await p.waitForSelector('#stage .card:not(.back)');await p.waitForFunction(()=>JSON.parse(localStorage['gezien-account']).tips);return p};
 const shot=async(p,n)=>{if(OUT){await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/${n}.png`})}};
 const pop=[...F].sort((a,b)=>(b.b||b.v)-(a.b||a.v)),film=F.find(f=>f.t==='Paddington 2')||pop[700],nee=pop[40],gezien=pop[3],serie=series[30],snee=series[12];
 J('tb_save',{token:bram.token,d:{[nee.id]:['no',1000],[gezien.id]:['seen',1000]}});
 {const m=new Uint8Array(Math.ceil(F.length/8)),i=F.indexOf(gezien);m[i>>3]|=1<<(i&7);J('tb_save',{token:bram.token,s:Buffer.from(m).toString('base64url')})}J('tb_series',{token:bram.token,r:{[snee.id]:['no',1000,0,0,0,0],[series[1].id]:['watch',1000,0,0,0,0]}});
 const a=await mk(anna);
 const zoekF=async(p,t)=>{if(await p.isHidden('#list'))await p.click('#open');await p.click('[data-v=films]');await p.fill('#lq',t.t);await p.click(`#grid [data-i="${F.indexOf(t)}"]`);await p.waitForSelector('#info .tipknop')},zoekS=async(p,t)=>{if(await p.isHidden('#list'))await p.click('#open');await p.click('[data-v=series]');await p.fill('#sq',t.t);await p.click(`#sgrid [data-i="${series.indexOf(t)}"]`);await p.waitForSelector('#sinfo .tipknop')};
 const geef=async(naar,zegt)=>{const b=a.locator('#tipwie button',{hasText:/^Tip$/});assert.equal(await b.count(),1);await b.click();await a.waitForFunction(t=>document.querySelector('#tipmsg').textContent===t,`${naar.n} krijgt je tip.`)};
 // films en series: zelfde knop, zelfde venster, zelfde afloop
 for(const [soort,open,doos,dicht,items] of [['film',zoekF,'#info','#iclose',[film,nee]],['serie',zoekS,'#sinfo','#sdclose',[serie,snee]]])for(const [k,it] of items.entries()){
  await open(a,it);assert.equal(await a.textContent(doos+' .tipknop'),`Tip deze ${soort} aan een vriend`);await a.click(doos+' .tipknop');assert.match(await a.textContent('#tipwat'),new RegExp(it.t.replace(/[^\w ]/g,'.')+it.y));if(!k)await shot(a,'1-kies-'+soort);
  await geef(bram);assert.equal(await a.textContent('#tipwie button'),'Getipt');assert.equal(await a.getAttribute('#tipwie button','aria-pressed'),'true');if(!k)await shot(a,'2-getipt-'+soort);
  await a.keyboard.press('Escape');assert(await a.isHidden('#tipaan')&&await a.isVisible(doos));assert.equal(await a.textContent(doos+' .tipknop'),'Getipt aan '+bram.n);if(!k)await shot(a,'3-info-'+soort);await a.click(dicht);await a.waitForTimeout(20)}
 assert.equal(lijst(bram).in.length,4);
 // wat je vriend al kent, kun je niet tippen; en een mislukte tip staat er niet
 await zoekF(a,gezien);await a.click('.tipknop:visible');assert.match(await a.textContent('#tipwie'),/Heeft hem al gezien/);assert.equal(await a.locator('#tipwie button').count(),0);await a.click('#tipklaar');await a.click('#iclose');
 await zoekS(a,series[1]);await a.click('.tipknop:visible');assert.match(await a.textContent('#tipwie'),/Wil hem al zien/);await a.click('#tipklaar');await a.click('#sdclose');
 stuk='tb_tip';await zoekF(a,pop[90]);await a.click('.tipknop:visible');await a.click('#tipwie button');await a.waitForFunction(()=>/lukt nu niet/.test(document.querySelector('#tipmsg').textContent));assert.equal(await a.textContent('#tipwie button'),'Tip');stuk='';
 await a.click('#tipwie button');await a.waitForFunction(()=>document.querySelector('#tipwie button').textContent==='Getipt');await a.click('#tipwie button');await a.waitForFunction(()=>document.querySelector('#tipwie button').textContent==='Tip');assert.equal(lijst(bram).in.length,4);await a.click('#tipklaar');
 // ---- Bram: getal bij Vrienden, en de tips komen snel langs, ook wat hij op niet gezien had
 const p=await mk(bram);await p.waitForFunction(()=>document.querySelector('#pal').dataset.tips==='4');assert.match(await p.getAttribute('#pal','aria-label'),/4 nieuwe tips/);await shot(p,'4-getal');
 const langs=async(stage,acts,items)=>{const uit=[];for(let i=0;i<10;i++){const t=await p.textContent(stage+' .card:not(.back):not(.fly) h2'),l=await p.locator(stage+' .card:not(.back):not(.fly) .tipvan').count();if(l){assert.equal(await p.textContent(stage+' .card:not(.back):not(.fly) .tipvan'),'Tip van '+anna.n);uit.push([i,t]);await shot(p,`5-kaart-${stage.slice(1)}-${uit.length}`)}
   if(l&&uit.length===1){await p.click(stage+' .card:not(.back):not(.fly) .more');const d=stage==='#stage'?'#info':'#sinfo';assert.equal(await p.textContent(d+' .vonden .tipvan'),'Tip van '+anna.n);await shot(p,'6-info-'+stage.slice(1));await p.keyboard.press('Escape')}
   await p.click(acts+' [data-a=no]');await p.waitForTimeout(350)}
  assert.equal(uit.length,2,JSON.stringify(uit));assert.deepEqual(uit.map(x=>x[1]),items.map((f,k)=>uit[k][1].startsWith(f.t)?uit[k][1]:'verwacht: '+f.t),JSON.stringify(uit));assert.equal(uit.length,2);assert(uit[0][0]<=2&&uit[1][0]-uit[0][0]===3,JSON.stringify(uit))};
 // de toestelklok loopt achter: een afgehandelde tip mag niet terugkomen
 await p.evaluate(()=>{const n=Date.now;Date.now=()=>n()-36e5});
 await langs('#stage','#acts',[film,nee]);
 // terug zetten brengt de tip weer boven, met naam
 for(let i=0;i<20&&!(await p.locator('#stage .card:not(.back):not(.fly) .tipvan').count());i++){await p.click('#undo');await p.waitForTimeout(60)}assert((await p.textContent('#stage .card:not(.back):not(.fly) h2')).startsWith(nee.t));
 // ---- strip bij Vrienden: films en series door elkaar, nieuwste eerst
 await p.click('#pal');await p.waitForSelector('#tips:not([hidden])');assert.equal(await p.evaluate(()=>document.querySelector('#pal').dataset.tips),undefined);assert.deepEqual(await p.$$eval('#tips button',l=>l.map(e=>e.title)),[snee,serie,nee].map(f=>`${f.t} (${f.y})`));assert.match(await p.getAttribute('#tips button','aria-label'),new RegExp(`serie, tip van ${anna.n}`));await shot(p,'7-vrienden');
 await p.click('#tips .f button');assert(await p.isVisible('#lib .tipvan'));await p.click('#lib .chips [data-k=watch]');await p.keyboard.press('Escape');assert(await p.isVisible('#friends'));await p.waitForFunction(()=>document.querySelectorAll('#tips button').length===2);
 await p.click('#tips .s button');assert(await p.isVisible('#sinfo .tipvan'));await p.keyboard.press('Escape');assert(await p.isVisible('#friends')&&await p.isHidden('#sdetail'));assert.equal(await p.evaluate(()=>document.activeElement.closest('#tips')!==null),true);
 await p.click('#ser');await p.waitForSelector('#sstage .card');await langs('#sstage','#sacts',[serie,snee]);await p.click('#pal');await p.waitForFunction(()=>document.querySelector('#tips').hidden);
 // zelfde stand na herladen, en niets terug
 await p.waitForTimeout(1200);await p.reload();await p.waitForSelector('#stage .card');await p.waitForTimeout(600);assert.equal(await p.evaluate(()=>document.querySelector('#pal').dataset.tips),undefined);
 // Anna ziet dat Bram hem wil zien
 await a.click('#iclose');await a.click('#pal');await a.waitForTimeout(300);await a.reload();await a.waitForSelector('#stage .card');await a.waitForTimeout(500);await zoekF(a,nee);await a.click('.tipknop:visible');assert.match(await a.textContent('#tipwie'),/Getipt, en op de watchlist/);await a.click('#tipklaar');
 // testmodus: geen tips, geen knop
 tip(anna,bram,'f',pop[200].id);const q=await mk(bram,{'gezien-v1':{d:Object.fromEntries(F.map(f=>[f.id,[f===pop[200]?'no':'seen',5]]).slice(0,-1))}});await q.waitForFunction(()=>document.querySelector('#pal').dataset.tips==='1');
 await q.click('#acc');await q.click('#lead');await q.click('[data-test]');assert.equal(await q.evaluate(()=>document.querySelector('#pal').dataset.tips),undefined);await q.click('#stage .card:not(.back) .more');assert.equal(await q.locator('.tipknop').count(),0);await q.keyboard.press('Escape');await q.click('#tstop');assert.equal(await q.evaluate(()=>document.querySelector('#pal').dataset.tips),'1');
 // zonder verbinding met tips werkt de rest, en zonder account is er geen knop
 stuk='tb_tips';const g=await mk(bram,{'gezien-account':{token:J('tb_login',{name:bram.n,pw:'popcorn1'}).token,name:bram.n,f:[],tips:{in:[],uit:[]}}});await g.click('#pal');await g.waitForSelector('#pals button');stuk='';
 // uitloggen laat niets achter
 await g.click('#acc');await g.click('#alogout');await g.waitForFunction(()=>!localStorage['gezien-account']);
 // ---- past overal
 tip(anna,bram,'f',pop[201].id);tip(anna,bram,'s',series[20].id);
 await Promise.all([['lb',320,560],['',320,560],['fh',320,560],['lb',390,760],['',390,760],['fh',834,1194],['',1200,800],['fh',1200,800]].map(async([st,w,h])=>{const n=`${st||'tinder'} ${w}`,p=await mk(bram,{'gezien-stijl':st},{viewport:{width:w,height:h},deviceScaleFactor:1});
  const past=async(wat,q)=>{const l=await p.$$eval(q,l=>l.map(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.width&&r.left>=0&&r.right<=innerWidth+.5&&r.top>=0&&r.bottom<=innerHeight+.5&&(e.contains(t)||t?.matches('.stamp'))?0:e.id||e.textContent||e.ariaLabel}).filter(Boolean));assert.deepEqual(l,[],n+' '+wat+': '+l);assert(await p.evaluate(()=>[...document.querySelectorAll('.sheet:not([hidden])')].every(s=>s.scrollWidth<=s.clientWidth+1)),n+' te breed '+wat)};
  await p.reload();await p.waitForSelector('#stage .card:not(.back) .tipvan');await shot(p,`f-${n}-1`);await past('kaart','#stage .card:not(.back) .tipvan');await p.click('#pal');await p.waitForSelector('#tips button');await shot(p,`f-${n}-2`);await p.click('#tips .s button');await p.waitForTimeout(400);await p.evaluate(()=>document.querySelector('#sinfo .tipknop').scrollIntoView({block:'center'}));await shot(p,`f-${n}-3`);await p.click('#sinfo .tipknop');await past('kiezen','#tipklaar, #tipwie li, #tipwie button');await shot(p,`f-${n}-4`);await p.context().close()}));
 assert.deepEqual(errs,[]);console.log('tips ok');process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,900),(e.stack.match(/tips\.js:\d+:\d+/g)||[]).join(' '));process.exit(1)});
