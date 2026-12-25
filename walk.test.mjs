import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import os from 'node:os';
const bin=fs.mkdtempSync(os.tmpdir()+'/quant-')+'/core';
execFileSync('cc',['-O2','-ffp-contract=off','core.c','-x','c','-','-lm','-o',bin],{input:`
#include "core.h"
#include <stdio.h>
int main(void){
 double data[80007];char out[20000];
 int n=fread(data,sizeof(double),80007,stdin);
 int count=ql_run(data,n,out);
 return count>0 && fwrite(out,1,count,stdout)==count ? 0:1;
}`});

import {walk,features} from './lib/walk.mjs'
const decide=x=>execFileSync(bin,[],{input:Buffer.from(new Float64Array(x).buffer)}).toString()
const rows=JSON.parse(fs.readFileSync('public/data/seasonal/2330.json')).rows
const run=(b,end='2025-12-31')=>walk(b,{start:'2015-01-01',end},decide)
assert.equal(decide([31,1,1,1,0,0,0,4,3,2,1,1,2,3,4,2,2,2,2]),'UDR')
const a=await run(rows),cut='2020-10-12'
const short=await run(rows.filter(r=>r.date<=cut))
const altered=await run(rows.map(r=>r.date<=cut?r:{...r,high:100,open:100,close:100,low:100}))
for(const x of [a,altered]){
 for(const [v,w] of [[x.frames,short.frames],[x.strategy.trades,short.strategy.trades],[x.strategy.curve,short.strategy.curve]])
 assert.deepEqual(v.filter(r=>r.date<=cut),w)
}
const {strategy:s,benchmark:b}=a
assert(s.closed>0&&s.trades.every(r=>r.signal<r.date))
assert(a.cycle.closed>0)
for(const mode of 'UDR')assert(a.frames.some(f=>f.mode===mode))
for(const f of a.frames)assert.equal(f.target,f.mode==='R'?f.cycle:f.mode==='U')
for(const t of s.trades)assert.equal(t.buy,a.frames.find(f=>f.date===t.signal).target)
console.log('cycle',a.cycle.ret,a.cycle.dd)
const d=s.trades[0].date
const changed=await run(rows.map(r=>r.date===d?{...r,volume:0,high:r.open,low:r.open,close:r.open}:r),rows[rows.findIndex(r=>r.date===d)+1].date)
assert.deepEqual(changed.strategy.trades[0],s.trades[0])
assert.equal(features(Array.from({length:252},(_,i)=>Math.exp(.1*Math.sin(2*Math.PI*i/21)))).T,21)
assert.equal((await run(rows.map(r=>({...r,open:100,low:100,high:100,close:100})),'2015-03-31')).strategy.closed,0)
console.log(s.curve[0],a.asOf,s.ret,s.dd,s.closed,s.win,s.exposure,b.ret,b.dd)
import {optimize} from './lib/walk.mjs'
const go=(data,to=2025)=>optimize(data,{from:2015,to},decide)
const o=await go(rows)
assert.deepEqual(o.skipped,[2015])
assert(o.folds.every(f=>f.last<f.start))
assert(o.strategy.trades.every(t=>t.signal<t.date))
console.log('OOS',o.folds.length,[o.strategy,o.fixed,o.benchmark].map(v=>[v.ret,v.dd,v.closed]))
const prefix=await go(rows.filter(r=>r.date<='2017-06-30'),2017)
const shock=await go(rows.map(r=>r.date<'2017-01-01'?r:{...r,open:88,close:88,high:88,low:88}),2017)
assert.deepEqual(o.folds.slice(0,2),shock.folds)
assert.deepEqual(prefix.frames,o.frames.slice(0,prefix.frames.length))
for(const k of ['strategy','fixed','benchmark']){
 assert.deepEqual(prefix[k].curve,o[k].curve.slice(0,prefix[k].curve.length))
 assert.deepEqual(shock[k].curve.filter(r=>r.date<'2017'),o[k].curve.filter(r=>r.date<'2017'))
}
console.log('PASS walk-forward selection and prefix invariance')
