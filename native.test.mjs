import {strategies,signals,defaults} from './lib/engine.ts';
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
let count=0;
assert.equal(strategies.map(s=>s.id).join(','),'sma,ema,triple,macd,rsi,rsi2,stoch,will,cci,bbmean,bbbreak,donchian,turtle,momentum,roc,adx,aroon,ichimoku,keltner,chandelier,supertrend,obv,mfi,cmf,vwma,volbreak,channel,zscore,dual,stochrsi');
for(const sym of ['2330','2454','flat']){
 const bars=sym==='flat'?Array(260).fill({high:1,low:1,close:1,volume:0}):JSON.parse(fs.readFileSync('public/data/seasonal/'+sym+'.json')).rows;
 for(const [i,s] of strategies.entries()){
  for(const p of [defaults(s.id),Object.fromEntries(s.params.map(x=>[x.key,x.min])),Object.fromEntries(s.params.map(x=>[x.key,x.max]))]){
   const {n=20,m=60,l=9,k=2,a=0,b=70}=p;
   const input=new Float64Array([i,n,m,l,k,a,b,...bars.flatMap(x=>[x.close,x.high,x.low,x.volume])]);
   const res=spawnSync(bin,[],{input:Buffer.from(input.buffer)});
   assert.equal(res.status,0);
   const got=res.stdout.toString(),ref=signals(bars,s.id,p);
   assert.equal(got.length,ref.length);
   const j=ref.findIndex((x,t)=>Number(got[t])!==Number(x));
   assert.equal(j,-1,sym+' '+s.id+' '+JSON.stringify(p)+' row '+j);
   count+=ref.length;
  }
 }
}
console.log('PASS: '+count+' signal comparisons');
