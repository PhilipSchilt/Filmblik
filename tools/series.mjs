// Vult gezien-mobiel/series.json en seriesinfo.json met de bekendste series van TMDB. Draai daarna seriesposters.py.
//   TMDB_TOKEN=... node tools/series.mjs [aantal in totaal, standaard 792]
// Achter een proxy (cloudsessie) ook NODE_USE_ENV_PROXY=1. Opnieuw draaien ververst seizoenen; bestaande series houden hun plek.
// Er staan 32 posters op een blad, en een Claude-artifact mag maximaal 512 bestanden hebben.
// TMDB-stemmen komen uit de hele wereld, dus Nederlandse series lijken daar onbekend. NL staat er altijd in, en krijgt b: het aantal
// stemmen waarmee de app rekent. Gekozen op stemmen en bezoek bij TMDB, aangevuld met bekendheid in Nederland. Erbij: id achteraan een rij.
import fs from 'fs';
// Flikken Maastricht, Baantjer, Mocro Maffia, Penoza, Gooische Vrouwen, De Luizenmoeder, Flodder, Wie is de Mol?, Goede Tijden Slechte Tijden, Expeditie Robinson
const NL={12000:[26324,14555,83062,36536,14670,76471,22657,14784,11890,8308],
// Undercover (Vlaams, hier net zo bekend), De Eetclub, Het gouden uur, Máxima, Amsterdam Empire, Ares, Dirty Lines, New Kids, Smeris, Flikken Rotterdam, Oogappels
5500:[86942,325755,212408,241889,249586,86769,105306,68050,62637,64175,85516],
// Divorce, Overspel, Nemesis, Sphinx, Red Light, Toos, Oppassen!!!, SpangaS, Brugklas, Het Huis Anubis
2800:[61604,43757,158902,242953,114641,302837,66630,36062,82708,19716,
// Originals: Ferry, Haantjes, De 12 van Oldenheim, Sleepers, Judas, Mocro Maffia: Komtgoed, De Verraders, LOL, Modern Love Amsterdam, Kees Flodder
196857,253736,71916,214546,85508,117264,117893,218529,214663,305866]},B=new Map(Object.entries(NL).flatMap(([b,l])=>l.map(id=>[id,+b])));
// Ook buiten Nederland kloppen de stemmen niet altijd: oude comedy's en klassiekers staan veel te laag. BEKEND (te beginnen met It's Always Sunny,
// Scrubs, Married... with Children, Frasier, King of Queens) staat er altijd in met b 2500, de eerste acht met 5500, MEER staat er altijd in zonder b.
const BEKEND=[2710,4556,4239,3452,4238,4546,4588,2211,2207,918,141,688,2140,4386,2875,1908,45,34,764,7246,86942,1678,1558,4454,2025,269,2327,873,1428,903,7317,4608,
734,849,2996,380,1795,2187,3772,4324,397,1480,40,
// Nieuwe originals van streamers, die nog weinig stemmen hebben: The Altruists, Harry Potter, Little House on the Prairie, East of Eden, Pride and Prejudice,
// Monster: The Lizzie Borden Story, The Boroughs, The Beast in Me, Neagley
308007,224377,283304,258165,288672,299939,224941,250504,273207];
const MEER=[2382,1414,1436,65495,2942,1423,71694,3322,62649,61662,15621,60585,549,2046,1435,1940,45016,65320,73544,136311,70796,49010,76231,201834,71769,85021,146176,
259909,157744,103540,157065,90282,1406,1417,32692,2426,2673,2947,72,1813,815,61244,43982,41889,2693,76148,3750,36994,31497,21762,4278,42282,62320,
157741,245927,247767,203857,124101,90812,94028,199318,250923,125935,3796,713,42445,61068,64165,66980,790,8624,745,155,2359,4344,17035,15114,2171,2593,
194,4349,4624,13943,709,2604,2418,43082,58957,81358,245703,228305,32368,2973,41956,32962,2742,326,2719,44264,4459,4515,126027,4615,61671,46518,87083,204284,
62816,1432,1422,2122,2131,720,2458,
// Originals van Netflix, Prime Video, Disney+, HBO Max, Apple TV en SkyShowtime
79410,91557,236235,116135,83659,84977,154385,81355,65294,73411,97727,106651,111141,88236,136283,225180,85922,69470,
91275,210232,99581,97173,112314,73467,127865,196454,197588,195670,93785,81357,84647,100698,233629,64254,93811,64439,
88324,286801,225634,96608,278178,259731,116799,221300,220801,215866,216082,225385,156902,210916,95665,129495,83880,248852,
70573,68799,199001,137893,229221,242054,81290,220564,194766,273240,67557,54155,135934,250670,288673,79622,114922,117648,
118642,113985,213306,255661,219760,122530,138501,114479,138502,122226,213375,114471,202879,198178,138505,113036,88989,110695,
90257,122066,114925,93287,124800,90972,90296,116450,122196,95350,83851,70453,82816,90228,81723,1274,135251,95480,
155537,87917,88055,198102,196322,156933,270476,241554,94951,117303,241609,147050,110382,277439,95171,118357,103516,97951,
299167,120998,133748,72710,225891,219971,158300];
BEKEND.forEach((id,i)=>{if(!B.has(id))B.set(id,i<8?5500:2500)});
// Brugklas: de Nederlandse poster bij TMDB is van Het Middelbaar.
const POSTER={82708:'/klPqN1oITjVub0Yss0Kqnx8NfY3.jpg'};
const dir=new URL('.',import.meta.url).pathname,OUT=dir+'../gezien-mobiel/',CACHE=dir+'.cache/',N=+process.argv[2]||792;
const get=async(p,q={},n=0)=>{const r=await fetch('https://api.themoviedb.org/3'+p+'?'+new URLSearchParams(q),{headers:{Authorization:'Bearer '+process.env.TMDB_TOKEN}});
 if((r.status===429||r.status>=500)&&n<5){await new Promise(k=>setTimeout(k,1000*(n+1)));return get(p,q,n+1)}if(!r.ok)throw Error(`TMDB ${r.status} bij ${p}`);return r.json()};
const all=async(a,fn)=>{const q=[...a.entries()];await Promise.all(Array.from({length:10},async()=>{while(q.length){const [i,v]=q.shift();await fn(v,i)}}))};
const old=fs.existsSync(OUT+'series.json')?JSON.parse(fs.readFileSync(OUT+'series.json')).map(f=>f.id):[];
// De rest: meeste stemmen. Geen nieuws, soaps en praatprogramma's, en geen Latijns-Amerikaanse of Turkse series (veel stemmen, hier nauwelijks bekend). Ruim ophalen, want niet alles is bruikbaar.
const pages=[];await all(Array.from({length:Math.ceil(N/20)+4},(_,i)=>i+1),async p=>{pages[p]=(await get('/discover/tv',{sort_by:'vote_count.desc',without_genres:'10763,10766,10767',include_adult:false,page:p})).results.filter(r=>r.original_language!=='tr'&&(r.original_language!=='es'||r.origin_country.includes('ES'))).map(r=>r.id)});
const ids=[...new Set([...old,...B.keys(),...MEER,...pages.flat().filter(Boolean)])],R={};
await all(ids,async id=>{R[id]=await get('/tv/'+id,{language:'nl-NL',append_to_response:'aggregate_credits,external_ids,recommendations,translations'})});
// Van het nieuwste seizoen ook de afleveringen: wat is al uitgezonden (anime nummert soms door over seizoenen heen), en hoe lang duurt een gewone aflevering (de laatste is vaak extra lang).
const L={},today=new Date().toISOString().slice(0,10);
await all(ids.filter(id=>R[id].last_episode_to_air),async id=>{L[id]=(await get(`/tv/${id}/season/${R[id].last_episode_to_air.season_number}`)).episodes.filter(e=>e.air_date&&e.air_date<=today)});
const minutes=r=>{const a=(L[r.id]||[]).map(e=>e.runtime).filter(Boolean).sort((a,b)=>a-b);return a[a.length>>1]||r.episode_run_time[0]||0};
// Alleen wat al is uitgezonden telt. Seizoen 0 zijn extra's.
const aired=r=>{const l=r.last_episode_to_air;return r.seasons.filter(s=>s.season_number>0&&s.episode_count>0&&(!l||s.season_number<=l.season_number)).sort((a,b)=>a.season_number-b.season_number)
 .map(s=>l&&s.season_number===l.season_number?Math.min(L[r.id].length||s.episode_count,s.episode_count):s.episode_count)};
const ok=r=>r.poster_path&&r.first_air_date&&r.last_episode_to_air&&aired(r).length;
const keep=[...old,...ids.filter(i=>!old.includes(i)&&ok(R[i]))].slice(0,Math.max(N,old.length));for(const id of [...B.keys(),...MEER])if(!keep.includes(id))throw Error('niet opgenomen: '+id);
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
