// Exports van IMDb, MovieMeter, Trakt en andere sites: herkennen, schalen en de juiste film kiezen. Alles verzonnen.
const fs=require('fs'),path=require('path'),assert=require('assert'),zlib=require('zlib');const P=path.join(__dirname,'../gezien-mobiel'),F=JSON.parse(fs.readFileSync(P+'/films.json'));
const film=(t,y)=>{const f=F.find(f=>(f.t===t||f.o===t)&&(!y||f.y===y));assert(f,t);return f};
const B=(name,s,enc)=>({name,bytes:new Uint8Array(Buffer.from(s,enc))});
// Zip met deflate, genoeg voor deze test.
const zip=(o)=>{const parts=[],dir=[];let at=0;for(const [n,s] of Object.entries(o)){const d=zlib.deflateRawSync(Buffer.from(s)),nm=Buffer.from(n),h=Buffer.alloc(30),c=Buffer.alloc(46);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(8,8);h.writeUInt32LE(d.length,18);h.writeUInt16LE(nm.length,26);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(8,10);c.writeUInt32LE(d.length,20);c.writeUInt16LE(nm.length,28);c.writeUInt32LE(at,42);parts.push(h,nm,d);dir.push(c,nm);at+=30+nm.length+d.length}
 const cd=Buffer.concat(dir),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(Object.keys(o).length,8);e.writeUInt16LE(Object.keys(o).length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(at,16);return Buffer.concat([...parts,cd,e])};
module.exports={zip};
const IMDB='Const,Your Rating,Date Rated,Title,Original Title,URL,Title Type,IMDb Rating,Runtime (mins),Year,Genres,Num Votes,Release Date,Directors\n';
const POS='Position,Const,Created,Modified,Description,Title,Original Title,URL,Title Type,IMDb Rating,Runtime (mins),Year,Genres,Num Votes,Release Date,Directors,Your Rating,Date Rated\n';
if(require.main===module)(async()=>{const {lees}=await import('../gezien-mobiel/importeer.js');const L=(...f)=>lees(f,F,{1211932:1381027});
 const par=film('Parasite',2019),black=film('Zwartboek'),matrix=film('The Matrix'),god=film('The Godfather'),spec=film('Spectre',2015);
 // IMDb: titel in het Nederlands, series overslaan, regisseur beslist bij een afwijkend jaar
 let r=await L(B('ratings.csv',IMDB+`tt6751668,9,2024-01-01,Parasiet,Parasite,u,Movie,8.5,132,2019,"Drama, Thriller",1,2019-05-21,Bong Joon Ho\ntt0389557,7,2024-01-01,Zwartboek,Zwartboek,u,Movie,7.7,145,2006,"Drama",1,2006-09-01,Paul Verhoeven\ntt0903747,10,2024-01-01,Spectre,Spectre,u,TV Series,9.5,,2015,"Drama",1,2008-01-20,\ntt1,3,2024-01-01,"Bestaat, niet",Bestaat niet,u,Movie,1,1,1999,,1,,Niemand\ntt2,3,2024-01-01,Spectre,Spectre,u,Movie,1,1,2016,,1,,Iemand Anders\n`));
 assert.equal(r.site,'IMDb');assert.deepEqual([...r.r],[[par.id,9],[black.id,7]]);assert.deepEqual([r.n,r.found,r.missed,r.lb],[4,2,2,null]);
 // Watchlist van IMDb: wat al een cijfer heeft, is gezien
 r=await L(B('b1c2.csv',POS+`1,tt1,2024,2024,,The Matrix,The Matrix,u,Movie,8.7,136,1999,"Action",1,1999-03-31,"Lana Wachowski, Lilly Wachowski",,\n2,tt2,2024,2024,,The Godfather,The Godfather,u,Movie,9.2,175,1972,"Crime",1,1972-03-24,Francis Ford Coppola,10,2024-01-01\n`));
 assert.deepEqual([[...r.w],[...r.s],[...r.r]],[[matrix.id],[god.id],[[god.id,10]]]);
 // MovieMeter: puntkomma, komma in het cijfer, oude codering
 r=await L(B('moviemeter-stemmen.csv','MM-id;IMDb-id;Titel;Jaartal;Stem\n1;tt1;Zwartboek;2006;3,5\n2;tt2;Matrix, The;1999;5\n3;tt3;Le Fabuleux Destin d\u2019Am\u00e9lie Poulain;2001;4\n','latin1'));
 assert.equal(r.site,'MovieMeter');assert.equal(r.r.get(black.id),7);assert.equal(r.r.get(matrix.id),10);
 // MovieLens, Simkl en een onbekende site uit 10
 r=await L(B('movielens-ratings.csv',`movie_id,imdb_id,tmdb_id,rating,average_rating,title\n2571,0133093,${matrix.id},4.5,4.2,"Matrix, The (1999)"\n1,1,,0.5,4,"Godfather, The (1972)"\n`));assert.deepEqual([...r.r],[[matrix.id,9],[god.id,1]]);
 r=await L(B('SimklBackup.csv',`Type,SIMKL_ID,TMDB_ID,Title,Year,Watchlist,Rating\nmovie,1,${matrix.id},The Matrix,1999,completed,4\ntv,2,${god.id},Iets,1999,completed,9\nmovie,3,${spec.id},Spectre,2015,plantowatch,\n`));assert.deepEqual([[...r.r],[...r.w]],[[[matrix.id,4]],[spec.id]]);
 r=await L(B('x.csv','Titel,Jaar,Cijfer\nThe Matrix,1999,8\nThe Godfather,1972,4\n'));assert.deepEqual([...r.r],[[matrix.id,8],[god.id,4]]);
 // Trakt-zip
 const m=(f,x)=>({movie:{title:f.t,year:f.y,ids:{trakt:1,tmdb:f.id}},...x});
 r=await L({name:'trakt.zip',bytes:new Uint8Array(zip({'u/ratings-movies.json':JSON.stringify([m(matrix,{rating:8,type:'movie'})]),'u/ratings-shows.json':JSON.stringify([{rating:2,show:{title:'x'}}]),'u/watched-movies.json':JSON.stringify([m(matrix,{plays:2}),m(god,{plays:1})]),'u/lists-watchlist.json':JSON.stringify([m(spec)]),'u/lists-favorites.json':JSON.stringify([m(god)]),'u/lists-lists.json':'[]'}))});
 assert.deepEqual([r.site,[...r.s].sort(),[...r.w],[...r.r],[...r.f]],['Trakt',[matrix.id,god.id].sort(),[spec.id],[[matrix.id,8]],[god.id]]);
 // Letterboxd: sterren en hartjes, dagboek en verwijderde films tellen niet
 const H='Date,Name,Year,Letterboxd URI',lb=(f)=>`2024-01-01,${f.t},${f.y},x`;
 r=await L({name:'letterboxd.zip',bytes:new Uint8Array(zip({'profile.csv':'Date Joined,Username\n1,jan\n','watched.csv':[H,lb(matrix),lb(god)].join('\n'),'ratings.csv':[H+',Rating',lb(matrix)+',3.5'].join('\n'),'watchlist.csv':[H,lb(spec)].join('\n'),'likes/films.csv':[H,lb(god)].join('\n'),'diary.csv':[H+',Rating',lb(par)+',1'].join('\n'),'deleted/ratings.csv':[H+',Rating',lb(par)+',1'].join('\n')}))});
 assert.deepEqual([r.lb,[...r.r],[...r.f],[...r.s].length],[{s:[matrix.id,god.id],w:[spec.id],n:2},[[matrix.id,7]],[god.id],2]);assert.match(r.profile,/jan/);
 await assert.rejects(L(B('x.txt','hallo')),/geen films/);await assert.rejects(L(B('leeg.csv',IMDB)),/geen films/);
 console.log('importeren ok')})().catch(e=>{console.log('FOUT',e.message.slice(0,900));process.exit(1)});
