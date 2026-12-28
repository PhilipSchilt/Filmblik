// Wat krijgt een nieuwe gebruiker als eerste? Bekende films, maar afgewisseld: niet steeds dezelfde reeks of superhelden.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const P=process.env.APP||path.join(__dirname,'../gezien-mobiel'),F=JSON.parse(fs.readFileSync(P+'/films.json')),pop=new Map([...F].sort((a,b)=>b.v-a.v).map((f,i)=>[f.id,i+1]));
const HERO=/Avengers|Iron Man|Captain America|Thor\b|Guardians of the Galaxy|Spider-Man|Black Panther|Doctor Strange|Ant-Man|Deadpool|Batman|Dark Knight|Suicide Squad|Wonder Woman|Logan|X-Men|Venom|Superman|Justice League|Man of Steel|Aquaman|Captain Marvel|Black Widow|Eternals|Hulk|Fantastic Four|Shang-Chi/;
const srv=require('http').createServer((q,r)=>{const f=path.join(P,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':f.endsWith('json')?'application/json':'image/webp'});fs.createReadStream(f).pipe(r)}).listen(0);
(async()=>{const b=await chromium.launch();
 // drie soorten mensen: alles gezien, alleen de bekendste 150, en geen superhelden
 await Promise.all([['alles',()=>1],['bekend',f=>pop.get(f.id)<=150],['geen helden',f=>!HERO.test(f.t)&&pop.get(f.id)<=400]].map(async([n,ziet])=>{
  const c=await b.newContext({viewport:{width:390,height:760}}),p=await c.newPage();await p.addInitScript(()=>{sessionStorage['gezien-profiel']=sessionStorage['gezien-tour']=1,localStorage['gezien-uitleg']='{"friends":1,"account":1}',localStorage['gezien-raten']??=0;localStorage['gezien-mijlpaal']=1});await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForSelector('.card:not(.back)');
  const seq=[];for(let i=0;i<60;i++){const t=await p.evaluate(()=>{const h=document.querySelector('.card:not(.back):not(.fly) h2');return [h.firstChild.textContent.trim(),+h.lastChild.textContent]}),f=F.find(f=>f.t===t[0]&&f.y===t[1]);seq.push(f);await p.evaluate(a=>document.querySelector(`#acts [data-a=${a}]`).click(),ziet(f)?'seen':'no')}
  const w=(k)=>Math.max(...seq.map((_,i)=>new Set(seq.slice(i,i+10)).size&&k(seq.slice(i,i+10)))),same=l=>Math.max(...l.map(f=>f.c?l.filter(g=>g.c===f.c).length:1));
  const r={helden20:seq.slice(0,20).filter(f=>HERO.test(f.t)).length,helden60:seq.filter(f=>HERO.test(f.t)).length,reeksPer10:w(same),heldenPer10:w(l=>l.filter(f=>HERO.test(f.t)).length),middenRang20:seq.slice(0,20).map(f=>pop.get(f.id)).sort((a,b)=>a-b)[10],middenRang60:seq.map(f=>pop.get(f.id)).sort((a,b)=>a-b)[30]};
  console.log(n,JSON.stringify(r));if(n==='alles')console.log(seq.slice(0,30).map(f=>f.t).join(' | '));
  const top=seq.slice(0,40).filter(f=>f.q).length,gen=new Set(seq.slice(0,40).flatMap(f=>f.g)).size;console.log(n,'top 250 in eerste 40:',top,'| genres:',gen);
  if(!process.env.APP){assert(top>=20&&gen>=13,n+': te weinig top 250 of genres');assert(r.helden20<=5&&r.heldenPer10<=5,n+': te veel superhelden');assert(r.reeksPer10<=2,n+': te veel van één reeks');assert(r.middenRang20<=60,n+': start te onbekend')}}));
 process.exit(0)})().catch(e=>{console.log('FOUT',e.message.slice(0,400));process.exit(1)})
