// Writes popular.json: well-known series that have not ended. The fame comes from TMDB (how many people rated it),
// the id and the state from TVmaze, which series.html uses. It runs on GitHub once a week. TMDB_KEY is never printed.
import fs from 'fs';
const KEY=(process.env.TMDB_KEY||'').trim();if(!KEY){console.log('TMDB_KEY is empty');process.exit(1)}
const v4=KEY.length>60,wait=ms=>new Promise(r=>setTimeout(r,ms));
async function tmdb(path,q={}){
 const u=new URL('https://api.themoviedb.org/3/'+path);for(const k in q)u.searchParams.set(k,q[k]);
 if(!v4)u.searchParams.set('api_key',KEY);
 const r=await fetch(u,{headers:v4?{Authorization:'Bearer '+KEY}:{}});if(!r.ok)throw Error('TMDB answered '+r.status+' for '+path);return r.json();
}
async function maze(path){
 for(let i=0;;i++){await wait(550);const r=await fetch('https://api.tvmaze.com/'+path);if(r.ok)return r.json();if(r.status===404)return null;if(i>3)throw Error('TVmaze answered '+r.status);await wait(5000)}
}
// with_status 0 is "returning series". No news, talk, soap, reality or children's programmes
const base={sort_by:'vote_count.desc',with_status:'0',without_genres:'10762,10763,10764,10766,10767',include_adult:'false',language:'en-US'};
const GROUPS=[['Popular',{with_original_language:'en'},64],['Korean',{with_original_language:'ko'},20],['Anime and Japanese',{with_original_language:'ja'},24],['Thai',{with_original_language:'th'},12],['Other languages',{with_original_language:'es|fr|de|it|da|sv|no|zh|tr|pl'},16]];
const seen=new Set(),out=[];
for(const [name,q,n] of GROUPS){
 const shows=[];let gone=0;
 for(let page=1;page<=8&&shows.length<n;page++){
  const r=await tmdb('discover/tv',{...base,...q,page});
  for(const s of r.results||[]){
   if(shows.length>=n)break;
   const x=await tmdb('tv/'+s.id+'/external_ids');
   let m=x.tvdb_id?await maze('lookup/shows?thetvdb='+x.tvdb_id):null;if(!m&&x.imdb_id)m=await maze('lookup/shows?imdb='+x.imdb_id);
   if(!m||seen.has(m.id))continue;seen.add(m.id);
   if(m.status==='Ended'){gone++;continue}
   shows.push({id:m.id,name:m.name,img:m.image?.medium||'',year:(m.premiered||'').slice(0,4),net:(m.network||m.webChannel)?.name||''});
  }
  if(page>=(r.total_pages||1))break;
 }
 out.push({name,shows});console.log(`${name} (${shows.length}, left out as ended: ${gone}): ${shows.map(s=>s.name+' '+s.year).join(' | ')}`);
}
if(out[0].shows.length<20){console.log('Too few found: the old list stays');process.exit(1)}
fs.writeFileSync('popular.json','{"at":"'+new Date().toISOString().slice(0,10)+'","groups":[\n'+out.filter(g=>g.shows.length).map(g=>JSON.stringify(g)).join(',\n')+'\n]}\n');
