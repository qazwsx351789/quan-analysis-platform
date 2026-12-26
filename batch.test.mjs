import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pool,runBatch,turnover,fallbackTW,fallbackUS,validateWindow} from './batch.mjs';
import {backtest,defaults} from './lib/engine.ts';
import {snapshot} from './tw-snapshot.mjs';
import {members} from './sp500.mjs';
const tw=snapshot.map(r=>r[0]),us=members.map(r=>r[0]);
test('starred first incl ETF, unique, stable order and hard limit',()=>{
 for(const [domain,list] of [[tw,fallbackTW],[us,fallbackUS]]){
  assert.equal(new Set(list.codes).size,100);
  assert.ok(list.codes.every(id=>domain.includes(id)));
 }
 const picked=pool(['0050','2330','0050','fake'],fallbackTW.codes,tw);
 assert.equal(picked.length,100);
 assert.deepEqual(picked.slice(0,3),[{symbol:'0050',star:true},{symbol:'2330',star:true},{symbol:'3105',star:false}]);
 assert.equal(pool(['SPY','AAPL','TSM'],fallbackUS.codes,us,true).length,100);
 assert.deepEqual(pool(tw.slice(0,130),[],tw).map(x=>x.symbol),tw.slice(0,100));
});
test('rank actual value and US proxy, ignore stale dates and partial feeds',()=>{
 const tradeDate='2026-12-24', codes=tw.slice(0,120);
 const symbols=codes.map((symbol,i)=>({symbol,value:i+1,tradeDate}));
 symbols[119].tradeDate='2020-01-01';
 assert.equal(turnover({symbols,tradeDate},codes,false).codes[0],codes[118]);
 assert.throws(()=>turnover({symbols:[],tradeDate},codes,false));
 const data=us.slice(0,120).map((symbol,i)=>({symbol,volume:'20',lastsale:'$'+(i+1)}));
 assert.equal(turnover(data,us.slice(0,120),true,tradeDate).codes[0],us[119]);
});
const cfg={start:'2024-01-01',end:'2024-12-31',capital:1e6,fee:.1425,tax:.3,minFee:20,slippage:.05,lot:1,allocation:100};
function quotes(symbol,x){
 const rows=[];
 for(let t=Date.parse('2023-01-01');t<=Date.parse(cfg.end);t+=86400000){
  const date=new Date(t);
  if(date.getUTCDay()%6===0)continue;
  const v=100+Math.sin(t/1e9)*5+rows.length*x/1000;
  rows.push({date:date.toISOString().slice(0,10),open:v,high:v+2,low:v-1,close:v+1,volume:1e5});
 }
 return {symbol,rows,adjusted:false};
}
const items=pool(['0050'],fallbackTW.codes,tw);
const opt={items,engine:backtest,id:'sma',params:defaults('sma'),cfg,adjusted:false,stop:{},progress:()=>{},delay:0};
test('100-stock ranking and retained chart equal single-engine series and trades',async()=>{
 const index=new Map(items.map(({symbol},i)=>[symbol,i]));
 const a=await runBatch({...opt,load:async s=>quotes(s,index.get(s))});
 assert.equal(a.ranked.length,100);
 assert.equal(a.failed.length+a.pending.length,0);
 for(const [i,r] of a.ranked.entries()){
  if(i)assert.ok(a.ranked[i-1].result.return>=r.result.return);
  assert.equal(r.result.curve.length,r.benchmark.curve.length);
 }
 const pick=a.ranked[52];
 assert.deepEqual(pick.result,backtest(pick.quotes.rows,'sma',opt.params,cfg));
 assert.deepEqual(pick.benchmark,backtest(pick.quotes.rows,'buyhold',{},cfg));
});
test('failures remain visible and cancellation preserves completed rows',async()=>{
 const a=await runBatch({...opt,items:items.slice(0,4),load:async s=>{
  if(s==='0050')throw Error('missing');
  return quotes(s,0);
 }});
 assert.equal(a.ranked.length,3);assert.equal(a.failed[0].symbol,'0050');
 const stop={};
 const b=await runBatch({...opt,load:async s=>quotes(s,1),stop,progress:()=>stop.cancelled=true});
 assert.equal(b.ranked.length,1);assert.equal(b.pending.length,99);
 const c=await runBatch({...opt,load:async()=>{throw Error('429')}});
 assert.ok(c.halt);assert.equal(c.pending.length+c.failed.length,100);
 assert.throws(()=>validateWindow([],cfg,false));
});
