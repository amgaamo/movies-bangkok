// Finds a TMDB poster for each film in films.json that has no img, and writes its address there.
// It runs on GitHub (.github/workflows/posters.yml) with the secret TMDB_KEY, which is never printed.
// A film is taken only if its title is the same AND its year or its length agrees. Else it is left without a poster.
import fs from 'fs';
const KEY=(process.env.TMDB_KEY||'').trim();
if(!KEY){console.log('TMDB_KEY is empty');process.exit(1)}
const v4=KEY.length>60; // the long token goes in a header, the short key in the address
async function api(path,q={}){
 const u=new URL('https://api.themoviedb.org/3/'+path);
 for(const k in q)u.searchParams.set(k,q[k]);
 if(!v4)u.searchParams.set('api_key',KEY);
 const r=await fetch(u,{headers:v4?{Authorization:'Bearer '+KEY}:{}});
 if(!r.ok)throw Error('TMDB answered '+r.status+' for '+path);
 return r.json();
}
const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/&/g,'and').replace(/[^\p{L}\p{N}]/gu,'');
// "From the East (D'Est)" is looked up whole, and by each of its 2 names
const names=t=>{const m=/^(.+?)\s*\((.+)\)$/.exec(t);return m?[t,m[1],m[2]]:[t]};
const text=fs.readFileSync('films.json','utf8'),j=JSON.parse(text);
let found=0,left=[];
for(const f of j.films){
 if(f.img||/[\u0E00-\u0E7F]/.test(f.t))continue;
 const want=names(f.t).map(norm),seen=new Map();
 for(const q of names(f.t))for(const extra of f.year?[{year:f.year},{}]:[{}])
  for(const r of (await api('search/movie',{query:q,include_adult:'false',...extra})).results||[])
   if(r.poster_path&&[r.title,r.original_title].some(x=>want.includes(norm(x))))seen.set(r.id,r);
 const ok=[];
 for(const r of [...seen.values()].slice(0,12)){
  const d=await api('movie/'+r.id),y=+String(d.release_date||'').slice(0,4),dy=f.year&&y?Math.abs(y-f.year):null,dm=f.min&&d.runtime?Math.abs(d.runtime-f.min):null;
  if(f.year?dy!==null&&dy<=1:dm!==null&&dm<=4)ok.push({r,d,y,s:(dy??0)*5+(dm??20)});
 }
 ok.sort((a,b)=>a.s-b.s);
 const b=ok[0];
 if(!b){left.push(f.t);continue}
 f.img='https://image.tmdb.org/t/p/w500'+b.r.poster_path;found++;if(!f.year&&b.y)f.year=b.y;
 console.log(`${f.t} (${f.year||'?'}, ${f.min||'?'} min) -> ${b.d.title} (${b.y}, ${b.d.runtime} min) tmdb/${b.r.id}`);
}
if(found){
 const order=['t','th','year','img','min','major','house','doc'];
 const line=f=>JSON.stringify(Object.fromEntries(order.filter(k=>f[k]!==undefined).map(k=>[k,f[k]])));
 fs.writeFileSync('films.json','{"checked":'+JSON.stringify(j.checked)+',\n"films":[\n'+j.films.map(line).join(',\n')+'\n]}\n');
}
console.log('FOUND '+found+', NOT FOUND '+left.length+(left.length?': '+left.join(' | '):''));
