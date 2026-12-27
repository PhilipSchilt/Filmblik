// Maakt beeld.json voor de Filmhuis-stijl: per film en serie de poster en een filmbeeld (still) op TMDB, op volgorde van films.json en series.json.
//   TMDB_TOKEN=... node tools/beeld.mjs     Draai dit na toevoegen.mjs, vervangen.mjs of series.mjs.
// De beelden zelf komen rechtstreeks van image.tmdb.org. Lukt dat niet, dan gebruikt de app de posterbladen.
import fs from 'fs';import {Tmdb} from '../gezien-swiper/data.js';
const dir=new URL('.',import.meta.url).pathname+'../gezien-mobiel/',t=new Tmdb(process.env.TMDB_TOKEN||'');
let act=0;t.get=(g=>async function(p,q){while(act>=20)await new Promise(r=>setTimeout(r,20));act++;this.active=0;try{return await g.call(this,p,q)}finally{act--}})(t.get);
const EIGEN={1381027:'/tAUbqTPUqLnPWM3AZy2ZPEKSVr7.jpg'},kort=p=>p?p.slice(1).replace(/\.jpg$/,''):''; // Heel heeft met de hand een andere poster
const haal=async(file,soort)=>{const L=JSON.parse(fs.readFileSync(dir+file)),out=[],q=L.map((_,i)=>i);await Promise.all(Array.from({length:20},async()=>{while(q.length){const i=q.shift(),r=await t.get(`/${soort}/${L[i].id}`);out[i]=[kort(soort==='movie'&&EIGEN[L[i].id]||r.poster_path),kort(r.backdrop_path)]}}));return out};
const f=await haal('films.json','movie'),s=await haal('series.json','tv');
fs.writeFileSync(dir+'beeld.json',JSON.stringify({f,s}).replace(/\],\[/g,'],\n['));
console.log(f.length,'films en',s.length,'series, zonder filmbeeld:',[...f,...s].filter(x=>!x[1]).length);
