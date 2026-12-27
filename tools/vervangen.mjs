// Vervangt een verkeerde film door de juiste, op dezelfde plek in films.json: node tools/vervangen.mjs oud nieuw ["Titel op Letterboxd"] [jaar op Letterboxd]
// Zet het paar daarna in VERHUISD in index.html, dan verhuizen de keuzes mee. Draai posters.py, kleuren.py, voorkanten.py en reeksen.mjs.
import fs from 'fs';import {Tmdb} from '../gezien-swiper/data.js';
const dir=new URL('.',import.meta.url).pathname,G=dir+'../gezien-mobiel/',read=f=>JSON.parse(fs.readFileSync(f)),save=(f,a)=>fs.writeFileSync(f,'[\n'+a.map(x=>JSON.stringify(x)).join(',\n')+'\n]');
const [oud,nieuw]=process.argv.slice(2,4).map(Number),titel=process.argv[4],jaar=+process.argv[5],F=read(G+'films.json'),I=read(G+'info.json'),J=read(dir+'.cache/posters.json'),i=F.findIndex(f=>f.id===oud);
if(i<0||F.some(f=>f.id===nieuw)||J[i][0]!==oud)throw Error('oud niet gevonden, of nieuw staat er al');
const t=new Tmdb(process.env.TMDB_TOKEN||''),[r,nl]=await Promise.all([t.get('/movie/'+nieuw,{append_to_response:'credits,recommendations'}),t.get('/movie/'+nieuw,{language:'nl-NL'})]);
const ix=new Map(F.map((f,k)=>[f.id,k])),land=new Intl.DisplayNames('nl',{type:'region'}),dirs=r.credits.crew.filter(c=>c.job==='Director'),known=new Set(F.flatMap(f=>f.p)),tidy=s=>(s||'').replace(/\s+/g,' ').trim(),a=tidy(nl.overview),b=tidy(r.overview);
F[i]={id:r.id,t:titel||r.title,o:titel&&titel!==r.title?r.title:r.original_title===r.title?'':r.original_title,y:jaar||+r.release_date.slice(0,4),v:r.vote_count,g:r.genres.map(x=>x.id).filter(g=>g!==10770),n:r.original_language,d:[...new Set(dirs.map(c=>c.name))].slice(0,3),
 l:(r.origin_country?.length?r.origin_country:r.production_countries.map(c=>c.iso_3166_1)).slice(0,2).map(c=>land.of(c)).join(', '),m:r.runtime,c:r.belongs_to_collection?.id||0,p:[...new Set([...dirs,...r.credits.cast.slice(0,5)].map(c=>c.id))].filter(x=>known.has(x)),r:r.recommendations.results.map(x=>ix.get(x.id)).filter(x=>x!=null&&x!==i).slice(0,10)};
I[i]=[a||b,r.vote_count>=10?Math.round(r.vote_average*10)/10:0,r.credits.cast.slice(0,6).map(c=>[c.name,(c.character||'').replace(/\s*\((voice|uncredited)[^)]*\)/gi,'').split(' / ')[0].slice(0,40)]),!a&&b?1:0];J[i]=[r.id,r.poster_path];
for(const f of [`t/${i>>6}`,i<1998?`b/${Math.floor(i/18)}`:i<3276?`p/${Math.floor(i/9)}`:i<3996?`p/m${Math.floor((i-3276)/18)}`:`p/${444+Math.floor((i-3996)/18)}`])fs.rmSync(G+f+'.webp',{force:true});
save(G+'films.json',F);save(G+'info.json',I);fs.writeFileSync(dir+'.cache/posters.json',JSON.stringify(J));console.log(i,JSON.stringify(F[i]),JSON.stringify(I[i]).slice(0,300));
