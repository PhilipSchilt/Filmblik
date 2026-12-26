// Voegt films toe die passen bij een smaak: zelfde regisseurs, aanbevelingen, Nederlands en filmhuis.
//   TMDB_TOKEN=... node tools/uitbreiden.mjs smaak.json [aantal]     Draai daarna posters.py.
// smaak.json: {"seen":[TMDB-nummers],"watch":[TMDB-nummers]}. Bestaande films houden hun plek.
import fs from 'fs';import {Tmdb} from '../gezien-swiper/data.js';
// Nederlandstalige films krijgen hun Nederlandse titel als t, met de Engelse als o.
const titel=r=>{const o=r.original_title===r.title?'':r.original_title;return o&&r.original_language==='nl'?{t:o,o:r.title}:{t:r.title,o}};
const dir=new URL('.',import.meta.url).pathname,CACHE=dir+'.cache/',FILMS=dir+'../gezien-mobiel/films.json';
const {seen,watch}=JSON.parse(fs.readFileSync(process.argv[2])),t=new Tmdb(process.env.TMDB_TOKEN||'');
const OLD=JSON.parse(fs.readFileSync(FILMS)),had=new Set(OLD.map(f=>f.id)),liked=new Set([...seen,...watch]);
const total=3996+Math.ceil((OLD.length+(+process.argv[3]||900)-3996)/18)*18,N=total-OLD.length;
let act=0;t.get=(g=>async function(p,q){while(act>=20)await new Promise(r=>setTimeout(r,20));act++;this.active=0;try{return await g.call(this,p,q)}finally{act--}})(t.get);
const all=async(a,fn)=>{const q=[...a];await Promise.all(Array.from({length:20},async()=>{while(q.length)await fn(q.shift())}))};
const R={},details=ids=>all(ids,async id=>{R[id]=await t.get('/movie/'+id,{append_to_response:'credits,recommendations'})});
const dirs=r=>r.credits.crew.filter(c=>c.job==='Director');
await details(had);
// Punten: hoe vaak aanbevolen bij en gemaakt door de regisseurs van films uit de smaak.
const C=new Map(),today=new Date().toISOString().slice(0,10),cand=(m,k,v)=>{const f=Tmdb.film(m);
 if(had.has(f.id)||!f.img||!f.y||m.release_date>today||m.adult)return;const c=C.get(f.id)||{...f,rec:0,dir:0};if(k==='dir')c.dir=Math.max(c.dir,v);else if(k)c.rec+=v;C.set(f.id,c)};
const D=new Map();for(const id of liked)if(R[id]){for(const m of R[id].recommendations.results)cand(m,'rec',1);for(const d of dirs(R[id]))D.set(d.id,(D.get(d.id)||0)+1)}
await all(D,async([id,n])=>{for(const m of (await t.get(`/person/${id}/movie_credits`)).crew)if(m.job==='Director')cand(m,'dir',n)});
const disc=(p,q)=>all(Array.from({length:p},(_,i)=>i+1),async page=>(await t.get('/discover/movie',{sort_by:'vote_count.desc',include_adult:'false',page,...q})).results.forEach(m=>cand(m)));
await disc(25,{with_original_language:'nl'});
for(const l of['fr','it','de','es','sv','da','ja','ko','zh','cn','ru','pl','fa','no','pt'])await disc(5,{with_original_language:l,'vote_average.gte':7});
await disc(10,{with_genres:'99'});
const base=f=>Math.log(f.v+1),taste=f=>1.1*Math.log1p(f.rec)+1.1*Math.log1p(f.dir)+.45*base(f);
const pick=new Set(),take=(l,s,n)=>{for(const f of l.filter(f=>!pick.has(f.id)).sort((a,b)=>s(b)-s(a)).slice(0,n))pick.add(f.id)};
const V=[...C.values()];
const extra=Math.ceil(N*1.12);
take(V.filter(f=>f.l==='nl'&&f.v>=8),base,Math.round(extra*.18));
take(V.filter(f=>(f.rec||f.dir)&&f.v>=50),taste,Math.round(extra*.6));
take(V.filter(f=>f.g.includes(99)&&f.v>=100),base,Math.round(extra*.05));
take(V.filter(f=>f.l!=='en'&&f.l!=='nl'),base,extra-pick.size);
await details(pick);
// Geen korte films. Wat te veel is, valt af op laagste score (Nederlandse films blijven).
const neu=[...pick].filter(i=>R[i].runtime>=40&&dirs(R[i]).length),drop=neu.length-N;
if(drop<0)throw new Error('Te weinig films gevonden: '+neu.length);
const out0=new Set(neu.sort((a,b)=>taste(C.get(b))-taste(C.get(a))).filter(i=>C.get(i).l!=='nl').slice(-drop||neu.length));
const ids=[...had,...neu.filter(i=>!out0.has(i))];
const ix=new Map(ids.map((x,i)=>[x,i])),pc={},nl=new Intl.DisplayNames('nl',{type:'region'});
const ppl=r=>[...new Set([...dirs(r),...r.credits.cast.slice(0,5)].map(c=>c.id))];
ids.forEach(i=>ppl(R[i]).forEach(x=>pc[x]=(pc[x]||0)+1));
const link=r=>({p:ppl(r).filter(x=>pc[x]>1),r:r.recommendations.results.map(x=>ix.get(x.id)).filter(x=>x!=null)});
const out=[...OLD.map(f=>({...f,...link(R[f.id])})),...ids.slice(OLD.length).map(id=>{const r=R[id];return{id,...titel(r),y:+r.release_date.slice(0,4),v:r.vote_count,g:r.genres.map(x=>x.id).filter(g=>g!==10770),n:r.original_language,
 d:[...new Set(dirs(r).map(c=>c.name))].slice(0,3),l:(r.origin_country?.length?r.origin_country:r.production_countries.map(c=>c.iso_3166_1)).slice(0,2).map(c=>nl.of(c)).join(', '),m:r.runtime,c:r.belongs_to_collection?.id||0,...link(r)}})];
fs.mkdirSync(CACHE,{recursive:true});fs.writeFileSync(FILMS,'[\n'+out.map(f=>JSON.stringify(f)).join(',\n')+'\n]');
fs.writeFileSync(CACHE+'posters.json',JSON.stringify(ids.map(i=>[i,C.get(i)?.img||R[i].poster_path])));
const X=out.slice(OLD.length),n={};X.forEach(f=>n[f.n]=(n[f.n]||0)+1);
console.log('kandidaten',C.size,'nieuw',X.length,'totaal',out.length,n);console.log(X.filter((_,i)=>i%22===0).map(f=>f.t+' '+f.y).join(' | '));
