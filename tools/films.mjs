// Ververst en vergroot gezien-mobiel/films.json met gegevens van TMDB. Draai daarna posters.py.
//   TMDB_TOKEN=... node tools/films.mjs pad/naar/letterboxd-export.zip [maximum]
// Bestaande films houden hun plek: het posterblad van een film volgt uit zijn regelnummer.
import fs from 'fs';import {Tmdb,readExport} from '../gezien-swiper/data.js';import {norm} from '../gezien-swiper/model.js';
// Nederlandstalige films krijgen hun Nederlandse titel als t, met de Engelse als o.
const titel=r=>{const o=r.original_title===r.title?'':r.original_title;return o&&r.original_language==='nl'?{t:o,o:r.title}:{t:r.title,o}};
const dir=new URL('.',import.meta.url).pathname,CACHE=dir+'.cache/',FILMS=dir+'../gezien-mobiel/films.json',MAX=3996+Math.ceil(Math.max(0,(+process.argv[3]||3996)-3996)/18)*18;
const t=new Tmdb(process.env.TMDB_TOKEN||''),{watched,watchlist}=await readExport(new Uint8Array(fs.readFileSync(process.argv[2])));
const F={},add=l=>l.forEach(f=>{if(f.y&&!F[f.id])F[f.id]=f});const all=async(a,fn)=>{const q=[...a];await Promise.all(Array.from({length:20},async()=>{while(q.length)await fn(q.shift()).catch(e=>console.log('fout',e.message))}))};
// iets meer gelijktijdig dan in de app; TMDB staat ~40/s toe
let act=0;t.get=(g=>async function(p,q){while(act>=20)await new Promise(r=>setTimeout(r,20));act++;this.active=0;try{return await g.call(this,p,q)}finally{act--}})(t.get);
const pg=n=>Array.from({length:n},(_,i)=>i+1);
await all(pg(180),async p=>add(await t.discover(p)));await all(pg(8),async p=>add(await t.discover(p,{with_original_language:'nl'})));
const seen=new Set(),wl=new Set();
const link=async(rows,set)=>{const known=new Map();for(const f of Object.values(F))for(const n of[f.t,f.o])if(n){const k=norm(n);known.set(k,[...(known.get(k)||[]),f])}
 let miss=0;await all(rows,async([n,y])=>{let h=(known.get(norm(n))||[]).filter(f=>Math.abs(f.y-y)<=1).sort((a,b)=>Math.abs(a.y-y)-Math.abs(b.y-y)||b.v-a.v)[0];
  if(!h){const r=await t.search(n,y);h=r.find(f=>norm(f.t)===norm(n)||norm(f.o)===norm(n))||r[0];if(h)add([h])}
  if(h)set.add(h.id);else{miss++;console.log('niet gekoppeld:',n,y)}});return miss};
console.log('gemist',await link(watched,seen),await link(watchlist,wl));

const OLD=JSON.parse(fs.readFileSync(FILMS)).map(f=>f.id),top=[];
await all(pg(35),async p=>{const l=await t.discover(p,{sort_by:'vote_average.desc','vote_count.gte':400});add(l);top.push(...l)});
const set=new Set(OLD),push=(l,n)=>{for(const f of l){if(n<=0||set.size>=MAX)break;if(f&&f.img&&f.y&&!set.has(f.id)){set.add(f.id);n--}}};
const V=Object.values(F).sort((a,b)=>b.v-a.v);
push([...seen,...wl].map(i=>F[i]),9999);push(V,700);push(V.filter(f=>f.l==='nl'),60);push(top.sort((a,b)=>b.v-a.v).filter(f=>f.l!=='en'),400);push(V,9999);
const ids=[...set];console.log('films',ids.length,'zonder basis',ids.filter(i=>!F[i]).length);
const R={},nl=new Intl.DisplayNames('nl',{type:'region'});
await all(ids,async id=>{const r=await t.get('/movie/'+id,{append_to_response:'credits,recommendations'});R[id]=r});
const ix=new Map(ids.map((x,i)=>[x,i])),pc={};
const ppl=r=>[...new Set([...r.credits.crew.filter(c=>c.job==='Director'),...r.credits.cast.slice(0,5)].map(c=>c.id))];
ids.forEach(i=>ppl(R[i]).forEach(x=>pc[x]=(pc[x]||0)+1));
const out=ids.map(id=>{const r=R[id];return{id,...titel(r),y:+(r.release_date||'').slice(0,4),v:r.vote_count,g:r.genres.map(x=>x.id),n:r.original_language,
 d:[...new Set(r.credits.crew.filter(c=>c.job==='Director').map(c=>c.name))].slice(0,3),l:(r.origin_country?.length?r.origin_country:r.production_countries.map(c=>c.iso_3166_1)).slice(0,2).map(c=>nl.of(c)).join(', '),m:r.runtime||0,
 c:r.belongs_to_collection?.id||0,p:ppl(r).filter(x=>pc[x]>1),r:r.recommendations.results.map(x=>ix.get(x.id)).filter(x=>x!=null)}});
out.forEach(f=>f.g=f.g.filter(g=>g!==10770)); // geen 'tv-film'
fs.mkdirSync(CACHE,{recursive:true});
fs.writeFileSync(FILMS,'[\n'+out.map(f=>JSON.stringify(f)).join(',\n')+'\n]');
fs.writeFileSync(CACHE+'posters.json',JSON.stringify(ids.map(i=>[i,F[i]?.img||R[i].poster_path])));
