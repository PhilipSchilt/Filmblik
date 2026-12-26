// Voegt losse films achteraan toe; bestaande films houden hun plek (vriendenlinks hangen daarvan af).
//   TMDB_TOKEN=... node tools/toevoegen.mjs 1163258 961 ...     Draai daarna posters.py, en top.mjs als de top 250 verandert.
// Heeft tools/.cache/posters.json nodig; ontbreekt die, dan worden alle posterpaden opnieuw opgehaald.
import fs from 'fs';import {Tmdb} from '../gezien-swiper/data.js';
// Nederlandstalige films krijgen hun Nederlandse titel als t, met de Engelse als o.
const titel=r=>{const o=r.original_title===r.title?'':r.original_title;return o&&r.original_language==='nl'?{t:o,o:r.title}:{t:r.title,o}};
const dir=new URL('.',import.meta.url).pathname,G=dir+'../gezien-mobiel/',CACHE=dir+'.cache/',read=f=>JSON.parse(fs.readFileSync(f)),save=(f,a)=>fs.writeFileSync(f,'[\n'+a.map(x=>JSON.stringify(x)).join(',\n')+'\n]');
const F=read(G+'films.json'),I=read(G+'info.json'),had=new Set(F.map(f=>f.id)),ids=[...new Set(process.argv.slice(2).map(Number))].filter(i=>!had.has(i)),t=new Tmdb(process.env.TMDB_TOKEN||'');
if(I.length!==F.length)throw Error('info.json loopt niet gelijk met films.json');
let J=fs.existsSync(CACHE+'posters.json')?read(CACHE+'posters.json'):[];
const all=async(a,fn)=>{const q=[...a.entries()];await Promise.all(Array.from({length:12},async()=>{while(q.length)await fn(...q.shift())}))};
if(J.length!==F.length){J=[];await all(F,async(i,f)=>{J[i]=[f.id,(await t.get('/movie/'+f.id)).poster_path]})}
if(J.some(([id],i)=>id!==F[i].id))throw Error('posters.json loopt niet gelijk met films.json');
const R=[];await all(ids,async(i,id)=>{const [en,nl]=await Promise.all([t.get('/movie/'+id,{append_to_response:'credits,recommendations'}),t.get('/movie/'+id,{language:'nl-NL'})]);if(!en.poster_path||!en.release_date)throw Error('geen poster of jaar: '+id);R[i]=[en,nl]});
const ix=new Map([...F.map(f=>f.id),...ids].map((x,i)=>[x,i])),land=new Intl.DisplayNames('nl',{type:'region'}),dirs=r=>r.credits.crew.filter(c=>c.job==='Director'),ppl=r=>[...new Set([...dirs(r),...r.credits.cast.slice(0,5)].map(c=>c.id))];
const pc={};F.forEach(f=>f.p.forEach(x=>pc[x]=2));R.forEach(([r])=>ppl(r).forEach(x=>pc[x]=(pc[x]||0)+1));
const tidy=s=>(s||'').replace(/\s+/g,' ').trim();
for(const [r,nl] of R){
 F.push({id:r.id,...titel(r),y:+r.release_date.slice(0,4),v:r.vote_count,g:r.genres.map(x=>x.id).filter(g=>g!==10770),n:r.original_language,d:[...new Set(dirs(r).map(c=>c.name))].slice(0,3),
  l:(r.origin_country?.length?r.origin_country:r.production_countries.map(c=>c.iso_3166_1)).slice(0,2).map(c=>land.of(c)).join(', '),m:r.runtime,c:r.belongs_to_collection?.id||0,p:ppl(r).filter(x=>pc[x]>1),r:r.recommendations.results.map(x=>ix.get(x.id)).filter(x=>x!=null)});
 const a=tidy(nl.overview),b=tidy(r.overview);
 I.push([a||b,r.vote_count>=10?Math.round(r.vote_average*10)/10:0,r.credits.cast.slice(0,6).map(c=>[c.name,(c.character||'').replace(/\s*\((voice|uncredited)[^)]*\)/gi,'').split(' / ')[0].slice(0,40)]),!a&&b?1:0]);J.push([r.id,r.poster_path])}
// Half gevulde posterbladen die nu verder vullen, moeten opnieuw.
const old=F.length-R.length;if(R.length)for(const f of [`t/${old>>6}`,`p/${444+Math.floor((old-3996)/18)}`])fs.rmSync(G+f+'.webp',{force:true});
save(G+'films.json',F);save(G+'info.json',I);fs.mkdirSync(CACHE,{recursive:true});fs.writeFileSync(CACHE+'posters.json',JSON.stringify(J));
console.log(R.length,'toegevoegd, totaal',F.length);for(const [r] of R)console.log(r.release_date.slice(0,4),r.original_title,'|',r.title,'|',r.vote_count,'|',r.runtime,'|',dirs(r).map(d=>d.name).join());
