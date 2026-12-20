// Run before each commit of films.json: node check.mjs . It prints OK, or what is wrong.
import fs from 'fs';
const j=JSON.parse(fs.readFileSync('films.json','utf8')),bad=[],DAY=/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,C=['major','house','doc'];
const HOST={major:'https://www.majorcineplex.com/movie/',house:'https://www.housesamyan.com/site/Movie/detail/',doc:'https://docclubandfriends.com/'};
const IMG=['https://cdn.majorcineplex.com/uploads/movie/','https://www.housesamyan.com/assets/uploads/movie/','https://image.tmdb.org/t/p/'];
const KEYS=['t','th','year','img','min','major','house','doc'],seen=new Set(),n={major:0,house:0,doc:0};
for(const c of C)if(!DAY.test(j.checked?.[c]))bad.push('checked.'+c);
for(const f of j.films){
 const e=m=>bad.push((f.t||'?')+': '+m);
 if(typeof f.t!=='string'||!f.t.trim()||f.t.length>120)e('t');
 for(const k in f)if(!KEYS.includes(k))e('unknown key '+k);
 const k=String(f.t).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');if(seen.has(k))e('twice');seen.add(k);
 if(f.th!==undefined&&typeof f.th!=='string')e('th');
 if(f.img!==undefined&&!IMG.some(h=>String(f.img).startsWith(h)))e('img host');
 if(f.min!==undefined&&!(Number.isInteger(f.min)&&f.min>0&&f.min<700))e('min');
 if(f.year!==undefined&&!(Number.isInteger(f.year)&&f.year>1890&&f.year<2100))e('year');
 if(!C.some(c=>f[c]))e('no cinema');
 for(const c of C)if(f[c]){n[c]++;if(!String(f[c].url).startsWith(HOST[c]))e(c+' url');
  const d=c==='doc'?f.doc.days:[f[c].day];if(!Array.isArray(d)||!d.length||!d.every(x=>DAY.test(x)))e(c+' day');
  if(c==='doc'&&f.doc.full&&!f.doc.full.every(x=>f.doc.days.includes(x)))e('doc full')}
}
for(const c of C)if(n[c]<3)bad.push('only '+n[c]+' films at '+c);
console.log(bad.length?'WRONG\n'+bad.join('\n'):'OK '+j.films.length+' films, '+JSON.stringify(n)+', '+j.films.filter(f=>f.img).length+' with poster');
process.exit(bad.length?1:0);
