// Writes info.json: for each film its story, director, the director's best-known films (TMDB) and its awards (Wikidata).
// It runs on GitHub after posters.mjs, with the secret TMDB_KEY, which is never printed. A film that is not surely found is left out.
import fs from 'fs';
const KEY=(process.env.TMDB_KEY||'').trim();if(!KEY){console.log('TMDB_KEY is empty');process.exit(1)}
const v4=KEY.length>60,DAY=864e5,now=Date.now(),today=new Date(now+7*36e5).toISOString().slice(0,10);
async function api(path,q={}){
 const u=new URL('https://api.themoviedb.org/3/'+path);for(const k in q)u.searchParams.set(k,q[k]);
 if(!v4)u.searchParams.set('api_key',KEY);
 for(let i=0;;i++){
  const r=await fetch(u,{headers:v4?{Authorization:'Bearer '+KEY}:{}});
  if(r.ok)return r.json();
  if(r.status!==429||i>3)throw Error('TMDB answered '+r.status+' for '+path);
  await new Promise(x=>setTimeout(x,2000*(i+1)));
 }
}
const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/&/g,'and').replace(/[^\p{L}\p{N}]/gu,'');
const names=t=>{const m=/^(.+?)\s*\((.+)\)$/.exec(t||'');return m?[t,m[1],m[2]]:t?[t]:[]};
const year=d=>+String(d||'').slice(0,4)||0;

async function find(f){
 // the poster already came from TMDB: the same picture is the surest sign of the same film
 const pic=/image\.tmdb\.org\/t\/p\/\w+(\/.+)$/.exec(f.img||'')?.[1];
 const en=names(f.t),th=names(f.th),C=new Map();
 for(const q of [...en,...th])for(const language of ['en-US','th-TH'])
  for(const r of (await api('search/movie',{query:q,language,include_adult:'false'})).results||[]){
   const c=C.get(r.id)||{id:r.id,y:year(r.release_date),pop:r.popularity||0,votes:r.vote_count||0,n:new Set(),pics:new Set()};
   c.n.add(norm(r.title)).add(norm(r.original_title));c.pics.add(r.poster_path);C.set(r.id,c);
  }
 const all=[...C.values()];
 const samePic=pic&&all.find(c=>c.pics.has(pic));if(samePic)return samePic;
 const same=all.filter(c=>[...en,...th].some(x=>c.n.has(norm(x)))).map(c=>({...c,both:f.th&&en.some(x=>c.n.has(norm(x)))&&th.some(x=>c.n.has(norm(x)))}));
 const run=[f.major?.day,f.house?.day].filter(Boolean).sort()[0];
 const sure=l=>{l=l.filter(c=>c.both).length===1?l.filter(c=>c.both):l;l.sort((a,b)=>b.pop-a.pop);return l.length===1||l.length>1&&l[0].pop>=4*l[1].pop?l[0]:null};
 if(f.year)return sure(same.filter(c=>c.y&&Math.abs(c.y-f.year)<=1));
 if(!run)return null;
 const fresh=same.filter(c=>c.y&&c.y<=year(run)+1&&c.y>=year(run)-1);
 if(fresh.length)return sure(fresh);
 return sure(same.filter(c=>c.votes>=200)); // an older, well-known film that is shown again
}
// best known: a high rating counts, and more so the more people gave it
const score=m=>(m.vote_count*m.vote_average+500*6)/(m.vote_count+500);
const FORM=2; // raise it to have every film read again
async function read(id){
 const d=await api('movie/'+id,{language:'th-TH',append_to_response:'credits,videos,external_ids',include_video_language:'en,th,null'});
 const e=await api('movie/'+id,{language:'en-US'});
 const o={id,v:FORM,at:today,title:e.title,year:year(e.release_date),min:e.runtime||0,genres:(d.genres||[]).map(g=>g.name).slice(0,3)};
 if(d.overview){o.story=d.overview}else if(e.overview){o.story=e.overview;o.en=1}
 const v=(d.videos?.results||[]).filter(v=>v.site==='YouTube'&&v.type==='Trailer'&&/^[\w-]{6,20}$/.test(v.key));
 const t=v.find(x=>x.official)||v[0];if(t)o.yt=t.key;
 o.by=[];
 for(const p of (d.credits?.crew||[]).filter(c=>c.job==='Director').slice(0,2)){
  const c=await api(`person/${p.id}/movie_credits`,{language:'en-US'}),seen=new Set([id]);
  const films=(c.crew||[]).filter(m=>m.job==='Director'&&m.release_date&&m.release_date<=today&&m.vote_count>=10&&!seen.has(m.id)&&seen.add(m.id)).sort((a,b)=>score(b)-score(a)).filter((m,i,l)=>l.findIndex(x=>x.title===m.title)===i).slice(0,5);
  const name=(await api('person/'+p.id,{language:'en-US'})).name||p.name;
  o.by.push({name,films:films.map(m=>[m.title,year(m.release_date)])});
 }
 return o;
}
// awards that a film won, and those that a person won for that film
async function awards(ids){
 const out={};
 for(let i=0;i<ids.length;i+=40){
  const V=ids.slice(i,i+40).map(x=>`"${x}"`).join(' ');
  const q=`SELECT DISTINCT ?id ?a ?aTh ?aEn ?d ?who WHERE { VALUES ?id {${V}} ?f wdt:P4947 ?id .
   { ?f p:P166 ?s . ?s ps:P166 ?a . } UNION { ?s pq:P1686 ?f . ?s ps:P166 ?a . ?p p:P166 ?s . ?p rdfs:label ?who . FILTER(LANG(?who)="en") }
   OPTIONAL { ?s pq:P585 ?d } OPTIONAL { ?a rdfs:label ?aTh FILTER(LANG(?aTh)="th") } OPTIONAL { ?a rdfs:label ?aEn FILTER(LANG(?aEn)="en") } }`;
  const r=await fetch('https://query.wikidata.org/sparql',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/sparql-results+json','User-Agent':'movies-bangkok/1.0 (https://github.com/amgaamo/movies-bangkok)'},body:new URLSearchParams({query:q})});
  if(!r.ok)throw Error('Wikidata answered '+r.status);
  for(const b of (await r.json()).results.bindings){
   const name=b.aEn?.value||b.aTh?.value;if(!name)continue;
   const m=(out[b.id.value]??=new Map()),k=b.a.value,x=m.get(k)||{n:name,y:year(b.d?.value),who:new Set()};
   if(b.who)x.who.add(b.who.value);x.y||=year(b.d?.value);m.set(k,x);
  }
 }
 const TOP=[/^Palme d'Or/i,/^Academy Award/i,/^Golden (Lion|Bear|Leopard)/i,/Grand Prix|Jury Prize|Silver (Lion|Bear)|Cannes|Un Certain Regard|Venice|Berlin/i,/Golden Globe|BAFTA|César|European Film|Japan Academy|Blue Dragon|Goya/i];
 const rank=n=>{const i=TOP.findIndex(r=>r.test(n));return i<0?9:i};
 for(const id in out)out[id]=[...out[id].values()].sort((a,b)=>rank(a.n)-rank(b.n)||a.n.localeCompare(b.n)).slice(0,20).map(x=>({n:x.n,...(x.y&&{y:x.y}),...(x.who.size&&{who:[...x.who].slice(0,3)})}));
 return out;
}
const films=JSON.parse(fs.readFileSync('films.json','utf8')).films;
let old={};try{old=JSON.parse(fs.readFileSync('info.json','utf8'))}catch{}
const out={},miss=[];
for(const f of films){
 const o=old[f.t];
 if(o?.v===FORM&&now-Date.parse(o.at)<21*DAY){out[f.t]=o;continue}
 try{
  const m=await find(f);if(!m){miss.push(f.t);if(o)out[f.t]=o;continue}
  const r=out[f.t]=await read(m.id);if(o?.won)r.won=o.won;
  console.log(`${f.t} -> ${r.title} (${r.year}) tmdb/${r.id} | ${r.by.map(b=>b.name+': '+b.films.map(x=>x[0]).join(', ')).join(' & ')||'no director'}`);
 }catch(e){console.log('FAILED '+f.t+': '+e.message);if(o)out[f.t]=o}
}
try{
 const won=await awards([...new Set(Object.values(out).map(o=>String(o.id)))]);
 for(const t in out){const w=won[out[t].id];if(w)out[t].won=w;else delete out[t].won;if(w)console.log('AWARDS '+t+': '+w.map(x=>x.n).slice(0,4).join('; ')+(w.length>4?' +'+(w.length-4):''))}
}catch(e){console.log('AWARDS KEPT AS THEY WERE: '+e.message)}
fs.writeFileSync('info.json','{\n'+Object.keys(out).map(t=>JSON.stringify(t)+':'+JSON.stringify(out[t])).join(',\n')+'\n}\n');
console.log(`INFO ${Object.keys(out).length} of ${films.length}, NOT FOUND ${miss.length}: ${miss.join(' | ')}`);
