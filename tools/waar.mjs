// Haalt per film en serie op waar je hem in Nederland kunt kijken, voor gezien-mobiel/waar.json. De gegevens zijn van JustWatch, via TMDB.
//   TMDB_TOKEN=... node tools/waar.mjs     Achter een proxy (cloudsessie) ook NODE_USE_ENV_PROXY=1. Duurt een halve minuut.
// waar.json: t = datum, d = diensten [TMDB-nummer, naam, soort], f en s = per film of serie (op TMDB-nummer) [[diensten], [huren of kopen]], als plekken in d.
// Soort: 1 = abonnement, 2 = gratis, 0 = huren of kopen. De logo's in diensten.webp staan op volgorde van d: verander je D, draai dan ook diensten.py.
// Kanalen binnen Amazon tellen niet mee: daar betaal je apart voor, en de meeste diensten staan er zelf al in.
import fs from 'fs';
const D=[[8,'Netflix',1],[119,'Prime Video',1],[337,'Disney+',1],[1899,'HBO Max',1],[72,'Videoland',1],[1773,'SkyShowtime',1],[472,'NLZIET',1],[360,'NPO Start',2],[1986,'NPO Plus',1],[350,'Apple TV',1],
 [76,'Viaplay',1],[396,'Film1',1],[381,'Canal+',1],[297,'Ziggo TV',1],[563,'KPN',1],[639,'CineMember',1],[11,'MUBI',1],[389,'Sooner',1],[283,'Crunchyroll',1],[35,'Rakuten TV gratis',2],[538,'Plex',2],
 [71,'Pathé Thuis',0],[2,'Apple TV Store',0],[10,'Amazon Video',0],[35,'Rakuten TV',0],[697,'meJane',0],[451,'Picl',0],[2799,'Eye Film Player',0]];
const ZELFDE={175:8,1796:8,2100:119};
const dir=new URL('.',import.meta.url).pathname,OUT=dir+'../gezien-mobiel/',read=f=>JSON.parse(fs.readFileSync(OUT+f));
const get=async(p,n=0)=>{let r;try{r=await fetch('https://api.themoviedb.org/3'+p,{headers:{Authorization:'Bearer '+process.env.TMDB_TOKEN},signal:AbortSignal.timeout(20000)})}catch(e){if(n>=5)throw e}
 if(r?.ok)return r.json();if(r?.status===404)return{};if(n<5&&(!r||r.status===429||r.status>=500)){await new Promise(k=>setTimeout(k,1000*(n+1)));return get(p,n+1)}throw Error(`TMDB ${r.status} bij ${p}`)};
const logo={},plek=(l,huur)=>[...new Set((l||[]).map(p=>{const id=ZELFDE[p.provider_id]||p.provider_id,k=D.findIndex(d=>d[0]===id&&!d[2]===huur);if(k>=0&&id===p.provider_id)logo[k]??=p.logo_path;return k}).filter(k=>k>=0))].sort((a,b)=>a-b);
const haal=async(soort,ids)=>{const o={},q=[...ids];await Promise.all(Array.from({length:20},async()=>{while(q.length){const id=q.shift(),r=(await get(`/${soort}/${id}/watch/providers`)).results?.NL;if(!r)continue;
 // Alleen bij gratis diensten telt 'gratis met reclame'; bij abonnementen alleen het abonnement zelf.
 const kijk=[...new Set([...plek(r.flatrate,false).filter(k=>D[k][2]===1),...plek([...r.free||[],...r.ads||[]],false).filter(k=>D[k][2]===2)])].sort((a,b)=>a-b),huur=plek([...r.rent||[],...r.buy||[]],true);
 if(kijk.length||huur.length)o[id]=huur.length?[kijk,huur]:[kijk]}}));return o};
const f=await haal('movie',read('films.json').map(x=>x.id)),s=await haal('tv',read('series.json').map(x=>x.id));
// Geeft TMDB opeens veel minder, dan is er daar iets mis: laat dan staan wat er was.
const n=o=>Object.values(o).filter(x=>x[0].length).length;
if(fs.existsSync(OUT+'waar.json')){const was=read('waar.json');for(const [k,o] of [['f',f],['s',s]])if(n(o)<.7*n(was[k]))throw Error(`Van ${n(was[k])} naar ${n(o)} (${k}): niet bewaard`)}
const regels=o=>'{\n'+Object.keys(o).sort((a,b)=>a-b).map(k=>`"${k}":${JSON.stringify(o[k])}`).join(',\n')+'\n}';
fs.writeFileSync(OUT+'waar.json',`{"t":"${new Date().toISOString().slice(0,10)}","d":${JSON.stringify(D)},\n"f":${regels(f)},\n"s":${regels(s)}}`);
fs.mkdirSync(dir+'.cache',{recursive:true});fs.writeFileSync(dir+'.cache/diensten.json',JSON.stringify(D.map((_,k)=>logo[k]||null)));
console.log(n(f),'films en',n(s),'series bij een dienst;',D.map((d,k)=>`${d[1]} ${[...Object.values(f),...Object.values(s)].filter(x=>x.flat().includes(k)).length}`).join(', '));
