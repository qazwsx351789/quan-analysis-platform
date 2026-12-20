import assert from 'node:assert/strict'
import fs from 'node:fs'
import {timing,spectrum} from './lib/timing.mjs'
import {batch} from './lib/imports.mjs'
import {header} from './lib/screen.ts'
const financial=Array.from({length:50},(_,i)=>[2000+i,'測試','2025-12-31',40,1,1200,1,2,3,4].join(','))
const file=(name,text)=>({name,text:async()=>text})
assert.equal((await batch([file('test.csv',[header,...financial].join('\n'))],true)).length,50)
const csv='date,open,high,low,close,volume\n2020-01-02,1,2,1,2,500'
assert.equal(Object.keys(await batch([file('2330.csv',csv),file('2317.csv',csv)],false)).length,2)
await assert.rejects(batch([file('2330.csv',csv),file('2330.csv',csv)],false))
const bars=JSON.parse(fs.readFileSync('public/data/seasonal/2330.json')).rows
const config={from:2015,to:2025,start:'01-01',end:'03-31',hold:2}
for(const weekly of [false,true]){
 const r=timing({2330:bars},{...config,weekly}),x=r.out[0],d=r.detail(x)
 assert.equal(r.missing.length,0);assert.equal(x.n,9);assert.equal(d.test.n,2)
 assert(r.out.every(y=>y.win<=x.win))
 if(weekly)assert.equal(r.out.length,25)
 for(const h of d.history)for(const t of h.trades)assert(t.start<t.end&&t.start>=h.y+'-01-01'&&t.end<=h.y+'-03-31')
 console.log(x,d.test)
}
const cross=timing({2330:bars},{...config,start:'11-01',end:'04-30'})
assert(cross.out.length>10000);assert(cross.periods[0].list.at(-1).date.startsWith('2016-04'))
assert.throws(()=>timing({2330:bars},{...config,start:'10-01',end:'04-30'}))
const synthetic=Array.from({length:1000},(_,i)=>({date:String(i),close:Math.exp(0.001*i+0.2*Math.cos(2*Math.PI*i/50))}))
const r=spectrum(synthetic)
assert.equal(r.peaks[0].period,50)
assert(Math.abs(r.bull-25)<=2&&Math.abs(r.bear-25)<=2)
assert.equal(spectrum(synthetic.map((x,i)=>({...x,close:Math.exp(i/1000)}))).peaks.length,0)
console.log('PASS batch, dates, holdout, cross-year, Fourier, reversal')
