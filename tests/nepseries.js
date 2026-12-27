// Verzonnen series voor de tests, zodat die niet afhangen van de echte lijst. leid(c) vangt series.json, seriesinfo.json en de posters af.
const NAMEN=['Noorderlicht','De Vuurtoren','Zeven Bruggen','Kade 9','Stille Getuigen','Het Archief','Winterslaap','De Oversteek','Laatste Trein','Blauwe Maandag','Onder Water','De Buren'];
const series=Array.from({length:40},(_,i)=>({id:900000+i,i:'tt99'+String(i).padStart(5,'0'),t:i<12?NAMEN[i]:'Testserie '+(i+1),o:i===1?'The Lighthouse Keepers':'',y:2000+i%20,e:i%3?0:2005+i%20,v:9000-i*100,g:[[18],[80,18],[35],[10765]][i%4],n:'nl',l:'Nederland',c:['Maker '+i],s:i===2?[6]:i===3?Array(30).fill(22):[10,8,12],m:50,r:[(i+1)%40,(i+7)%40]}));
// Een echte film: de id's van series en films overlappen bij TMDB.
series[5].id=206647;
const info=series.map(f=>[`Dit is de beschrijving van ${f.t}.`,7.5,[['Speler Een','Rol Een'],['Speler Twee','Rol Twee']],0]);
const kleur=(i)=>`hsl(${i*47%360} 45% 38%)`,svg=(c,r,van,n)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${c*200}" height="${r*300}">`+Array.from({length:n},(_,k)=>series[van+k]?`<g transform="translate(${k%c*200} ${Math.floor(k/c)*300})"><rect width="200" height="300" fill="${kleur(van+k)}"/><text x="100" y="160" font-size="22" font-family="sans-serif" fill="#fff" text-anchor="middle">${series[van+k].t}</text></g>`:'').join('')+'</svg>';
const json=(r,o)=>r.fulfill({contentType:'application/json',body:JSON.stringify(o)});
const leid=async(c)=>{await c.route(/\/series\.json/,r=>json(r,series));await c.route(/\/seriesinfo\.json/,r=>json(r,info));await c.route(/\/s\/(\w+)\.webp/,r=>{const k=/\/s\/(\w+)\.webp/.exec(r.request().url())[1];r.fulfill({contentType:'image/svg+xml',body:k==='klein'?svg(16,Math.ceil(series.length/16),0,series.length):svg(4,8,k*32,32)})})};
module.exports={series,info,leid};
