// Vult gezien-mobiel/series.json en seriesinfo.json met de bekendste series van TMDB. Draai daarna seriesposters.py.
//   TMDB_TOKEN=... node tools/series.mjs [aantal bekendste, standaard 256]
// Achter een proxy (cloudsessie) ook NODE_USE_ENV_PROXY=1. Opnieuw draaien ververst seizoenen; bestaande series houden hun plek.
// Er staan 32 posters op een blad, en een Claude-artifact mag maximaal 512 bestanden hebben.
// TMDB-stemmen komen uit de hele wereld, dus Nederlandse series lijken daar onbekend. NL staat er altijd in, en krijgt b: het aantal
// stemmen waarmee de app rekent. Gekozen op stemmen en bezoek bij TMDB, aangevuld met bekendheid in Nederland. Erbij: id achteraan een rij.
import fs from 'fs';
// Flikken Maastricht, Baantjer, Mocro Maffia, Penoza, Gooische Vrouwen, De Luizenmoeder, Flodder, Wie is de Mol?, Goede Tijden Slechte Tijden, Expeditie Robinson
const NL={12000:[26324,14555,83062,36536,14670,76471,22657,14784,11890,8308],
// De Eetclub, Het gouden uur, Máxima, Amsterdam Empire, Ares, Dirty Lines, New Kids, Smeris, Flikken Rotterdam, Oogappels
5500:[325755,212408,241889,249586,86769,105306,68050,62637,64175,85516],
// Divorce, Overspel, Nemesis, Sphinx, Red Light, Toos, Oppassen!!!, SpangaS, Brugklas, Het Huis Anubis
2800:[61604,43757,158902,242953,114641,302837,66630,36062,82708,19716]},B=new Map(Object.entries(NL).flatMap(([b,l])=>l.map(id=>[id,+b])));
// Brugklas: de Nederlandse poster bij TMDB is van Het Middelbaar.
const POSTER={82708:'/klPqN1oITjVub0Yss0Kqnx8NfY3.jpg'};
const dir=new URL('.',import.meta.url).pathname,OUT=dir+'../gezien-mobiel/',CACHE=dir+'.cache/',N=+process.argv[2]||256;
const get=async(p,q={},n=0)=>{const r=await fetch('https://api.themoviedb.org/3'+p+'?'+new URLSearchParams(q),{headers:{Authorization:'Bearer '+process.env.TMDB_TOKEN}});
 if((r.status===429||r.status>=500)&&n<5){await new Promise(k=>setTimeout(k,1000*(n+1)));return get(p,q,n+1)}if(!r.ok)throw Error(`TMDB ${r.status} bij ${p}`);return r.json()};
const all=async(a,fn)=>{const q=[...a.entries()];await Promise.all(Array.from({length:10},async()=>{while(q.length){const [i,v]=q.shift();await fn(v,i)}}))};
const old=fs.existsSync(OUT+'series.json')?JSON.parse(fs.readFileSync(OUT+'series.json')).map(f=>f.id):[];
// Bekendst = meeste stemmen. Geen nieuws, soaps en praatprogramma's. Ruim ophalen, want niet alles is bruikbaar.
const pages=[];await all(Array.from({length:Math.ceil(N/20)+4},(_,i)=>i+1),async p=>{pages[p]=(await get('/discover/tv',{sort_by:'vote_count.desc',without_genres:'10763,10766,10767',include_adult:false,page:p})).results.map(r=>r.id)});
const ids=[...new Set([...old,...pages.flat().filter(Boolean),...B.keys()])],R={};
await all(ids,async id=>{R[id]=await get('/tv/'+id,{language:'nl-NL',append_to_response:'aggregate_credits,external_ids,recommendations,translations'})});
// Van het nieuwste seizoen ook de afleveringen: wat is al uitgezonden (anime nummert soms door over seizoenen heen), en hoe lang duurt een gewone aflevering (de laatste is vaak extra lang).
const L={},today=new Date().toISOString().slice(0,10);
await all(ids.filter(id=>R[id].last_episode_to_air),async id=>{L[id]=(await get(`/tv/${id}/season/${R[id].last_episode_to_air.season_number}`)).episodes.filter(e=>e.air_date&&e.air_date<=today)});
const minutes=r=>{const a=(L[r.id]||[]).map(e=>e.runtime).filter(Boolean).sort((a,b)=>a-b);return a[a.length>>1]||r.episode_run_time[0]||0};
// Alleen wat al is uitgezonden telt. Seizoen 0 zijn extra's.
const aired=r=>{const l=r.last_episode_to_air;return r.seasons.filter(s=>s.season_number>0&&s.episode_count>0&&(!l||s.season_number<=l.season_number)).sort((a,b)=>a.season_number-b.season_number)
 .map(s=>l&&s.season_number===l.season_number?Math.min(L[r.id].length||s.episode_count,s.episode_count):s.episode_count)};
const ok=r=>r.poster_path&&r.first_air_date&&r.last_episode_to_air&&aired(r).length;
const keep=[...old,...ids.filter(i=>!old.includes(i)&&ok(R[i]))].slice(0,Math.max(N,old.length));for(const id of B.keys())if(!keep.includes(id)){if(!ok(R[id]))throw Error('onbruikbaar: '+id);keep.push(id)}
const ix=new Map(keep.map((id,i)=>[id,i])),land=new Intl.DisplayNames('nl',{type:'region'});
const en=(r,k)=>r.translations.translations.find(x=>x.iso_639_1==='en')?.data[k]||'';
const out=keep.map(id=>{const r=R[id],eigen=['nl','en'].includes(r.original_language),t=eigen?r.original_name:en(r,'name')||r.name,o=[r.original_name,en(r,'name'),r.name].find(x=>x&&x.toLowerCase()!==t.toLowerCase())||'',over=['Ended','Canceled'].includes(r.status);
 return{id,i:r.external_ids.imdb_id||'',t,o,y:+r.first_air_date.slice(0,4),e:over?+(r.last_air_date||r.first_air_date).slice(0,4):0,v:r.vote_count,...(B.has(id)&&{b:B.get(id)}),g:r.genres.map(g=>g.id),n:r.original_language,l:r.origin_country.slice(0,2).map(c=>land.of(c)).join(', '),
  c:r.created_by.map(c=>c.name).slice(0,2),s:aired(r),m:minutes(r),r:r.recommendations.results.map(x=>ix.get(x.id)).filter(x=>x!=null)}});
const info=keep.map(id=>{const r=R[id],nl=(r.overview||'').trim(),txt=(nl||en(r,'overview')).replace(/\s+/g,' ').trim();
 return[txt,r.vote_count>=10?Math.round(r.vote_average*10)/10:0,r.aggregate_credits.cast.slice(0,6).map(c=>[c.name,(c.roles[0]?.character||'').replace(/\s*\((voice|uncredited)[^)]*\)/gi,'').split(' / ')[0].slice(0,40)]),!nl&&txt?1:0]});
const write=(f,a)=>fs.writeFileSync(OUT+f,'[\n'+a.map(x=>JSON.stringify(x)).join(',\n')+'\n]');
write('series.json',out);write('seriesinfo.json',info);fs.mkdirSync(CACHE,{recursive:true});fs.writeFileSync(CACHE+'seriesposters.json',JSON.stringify(keep.map(id=>[id,POSTER[id]||R[id].poster_path])));
console.log(out.length,'series, zonder IMDb-nummer:',out.filter(f=>!f.i).map(f=>f.t).join(', ')||'geen','| Engelse beschrijving:',info.filter(x=>x[3]).length);console.log('eerste tien:',out.slice(0,10).map(f=>`${f.t} (${f.s.length})`).join(', '));
