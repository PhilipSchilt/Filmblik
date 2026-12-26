// Merkt de films uit de IMDb Top 250 in films.json met q:1. De volgorde van films.json blijft gelijk.
//   TMDB_TOKEN=... node tools/top.mjs awards.json     Draaien na films.mjs of uitbreiden.mjs.
// awards.json: https://github.com/Eful97/pictorium-awards-database (volgt de lijst wekelijks; top250 = IMDb-nummers op volgorde).
import fs from 'fs';
const FILMS=new URL('../gezien-mobiel/films.json',import.meta.url).pathname,F=JSON.parse(fs.readFileSync(FILMS)),ids=JSON.parse(fs.readFileSync(process.argv[2])).top250;
if(ids?.length!==250||ids.some(x=>!/^tt\d+$/.test(x)))throw Error('geen geldige lijst van 250');
const at=new Map(F.map(f=>[f.id,f])),miss=[],q=ids.map((x,i)=>[x,i]);let n=0;
F.forEach(f=>delete f.q);
await Promise.all(Array.from({length:10},async()=>{while(q.length){const [x,i]=q.shift(),r=await fetch(`https://api.themoviedb.org/3/find/${x}?external_source=imdb_id`,{headers:{Authorization:'Bearer '+process.env.TMDB_TOKEN}});
 if(!r.ok)throw Error('TMDB '+r.status);const m=(await r.json()).movie_results[0],f=m&&at.get(m.id);if(f){f.q=1;n++}else miss.push(`${i+1}. ${m?m.title+' '+m.release_date.slice(0,4)+' ('+m.id+')':x}`)}}));
fs.writeFileSync(FILMS,'[\n'+F.map(f=>JSON.stringify(f)).join(',\n')+'\n]');
console.log(n,'films gemerkt. Niet in de app:',miss.join(', ')||'geen');
