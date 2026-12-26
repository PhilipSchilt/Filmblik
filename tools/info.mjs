// Haalt per film de beschrijving (Nederlands, anders Engels), slagzin, waardering en cast op voor gezien-mobiel/info.json.
//   TMDB_TOKEN=... node tools/info.mjs     Draai dit na films.mjs of uitbreiden.mjs.
// Zelfde volgorde als films.json: [beschrijving, waardering, [[acteur, rol], ...], beschrijving is Engels (1/0)]
import fs from 'fs';import {Tmdb} from '../gezien-swiper/data.js';
const dir=new URL('.',import.meta.url).pathname+'../gezien-mobiel/',F=JSON.parse(fs.readFileSync(dir+'films.json')),t=new Tmdb(process.env.TMDB_TOKEN||'');
let act=0;t.get=(g=>async function(p,q){while(act>=20)await new Promise(r=>setTimeout(r,20));act++;this.active=0;try{return await g.call(this,p,q)}finally{act--}})(t.get);
const out=[],q=F.map((f,i)=>i);let en=0,no=0;
await Promise.all(Array.from({length:20},async()=>{while(q.length){const i=q.shift(),r=await t.get('/movie/'+F[i].id,{language:'nl-NL',append_to_response:'credits,translations'});
 const alt=r.translations.translations.find(x=>x.iso_639_1==='en')?.data.overview||'',nl=(r.overview||'').trim(),txt=(nl||alt).replace(/\s+/g,' ').trim();
 if(!nl&&alt)en++;if(!txt)no++;
 out[i]=[txt,r.vote_count>=10?Math.round(r.vote_average*10)/10:0,r.credits.cast.slice(0,6).map(c=>[c.name,(c.character||'').replace(/\s*\((voice|uncredited)[^)]*\)/gi,'').split(' / ')[0].slice(0,40)]),!nl&&alt?1:0]}}));
fs.writeFileSync(dir+'info.json','[\n'+out.map(x=>JSON.stringify(x)).join(',\n')+'\n]');
console.log(out.length,'films, Engels:',en,'leeg:',no,'langste',Math.max(...out.map(x=>x[0].length)));
