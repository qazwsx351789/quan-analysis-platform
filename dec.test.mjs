import {scan,wd} from './lib/december.ts';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const all={};
for(const s of ['2330','2454','2303','2412','3008','2395','2603','3037']){
const r=JSON.parse(fs.readFileSync('public/data/seasonal/'+s+'.json')).rows.filter(x=>x.date.includes('-12-')&&x.date>='2015');
assert.equal(r.length,241);assert(r.every(x=>x.volume>0&&x.open>0));if(all['2330'])assert.deepEqual(r.map(x=>x.date),all['2330'].map(x=>x.date));all[s]=r}
for(const w of [false,true]){
const v=scan(all,2015,2025,w,true);assert.equal(v.length,w?25:465);
for(const row of v)for(const h of row.history)for(const t of h.trades){assert(t.start<t.end);if(w){assert.equal(wd(t.start),row.a);assert.equal(wd(t.end),row.b)}}
for(const {history,...r} of v.slice(0,3))console.log(r,history.map(h=>(100*h.r).toFixed(2)));
const f=scan(all,2015,2021,w,true)[0];console.log('split',f.a,f.b,v.find(x=>x.a===f.a&&x.b===f.b).history.slice(-4).reduce((n,h)=>n+h.r/4,0));
if(!w)console.log('hold',v.find(x=>x.a===1&&x.b===31).mean);
}
