import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ticker,requestFor,parseChart,loadUS,usDefaults} from './us-market.mjs';
import {validateBars,backtest,strategies,defaults} from './lib/engine.ts';

const q=requestFor('aapl','2024-01-01','2024-12-31');
function sample(){
 const timestamp=[], open=[], close=[], high=[], low=[], volume=[], adjclose=[];
 for(let t=Date.parse('2020-01-01T14:30Z');t<Date.parse('2025-01-02');t+=86400000){
  if([0,6].includes(new Date(t).getUTCDay()))continue;
  const p=100+Math.sin(t/1e9)*5;
  timestamp.push(t/1000);open.push(p);high.push(p+2);low.push(p-1);close.push(p+1);
  volume.push(12345);adjclose.push((p+1)*.5);
 }
 return {chart:{result:[{meta:{symbol:'AAPL',currency:'USD',instrumentType:'EQUITY',
    exchangeTimezoneName:'America/New_York'},timestamp,indicators:{
    quote:[{open,high,low,close,volume}],adjclose:[{adjclose}]}}]}};
}
test('tickers and dates',()=>{
 for(const s of ['A','F','TSM','MSFT','GOOGL','QQQ'])assert.equal(ticker(s),s);
 assert.equal(ticker(' brk.b '),'BRK-B');
 for(const s of ['2330','../NVDA','AAPL?x','MSFT.TW',''])assert.throws(()=>ticker(s));
 assert.equal(+q.until,Date.parse('2025-01-01')/1000);
 assert.throws(()=>requestFor('TSM','2023-02-29','2024-01-01'));
});
test('New York day, adjusted open and untouched volume',()=>{
 const body=sample(), result=body.chart.result[0];
 result.timestamp[0]=Date.parse('2020-01-02T01:00Z')/1000;
 const a=parseChart(body,q,true,validateBars,Date.parse('2024-12-31T22:00Z'));
 const b=parseChart(body,q,false,validateBars);
 assert.equal(a.rows[0].date,'2020-01-01');
 assert.equal(a.rows.at(-1).date,'2024-12-30');
 assert.equal(b.rows.at(-1).date,'2024-12-31');
 for(const k of ['open','high','low','close'])assert.equal(a.rows[0][k],b.rows[0][k]*.5);
 assert.equal(a.rows[0].volume,12345);
});
test('reject other currencies, incomplete adjustments, throttling',()=>{
 const body=sample(), r=body.chart.result[0];
 r.meta.currency='TWD';
 assert.throws(()=>parseChart(body,q,true,validateBars));
 r.meta.currency='USD';r.meta.instrumentType='ETF';
 r.indicators.adjclose[0].adjclose[1]=null;
 assert.throws(()=>parseChart(body,q,true,validateBars));
 assert.ok(parseChart(body,q,false,validateBars).rows.length);
 assert.throws(()=>parseChart({status:429},q,false,validateBars),/過多/);
});
test('isolated Mac request and all 30 strategies',async()=>{
 const bridge={postMessage:async msg=>{assert.deepEqual(msg,q);assert.ok(!('token' in msg));return JSON.stringify(sample())}};
 const {rows}=await loadUS(bridge,'AAPL','2024-01-01','2024-12-31',true,validateBars);
 assert.equal(strategies.length,30);
 for(const {id} of strategies){
  const r=backtest(rows,id,defaults(id),{...usDefaults,allocation:100,start:'2024-01-01',end:'2024-12-31'});
  assert.ok(Number.isFinite(r.final));
  assert.equal(r.totalCosts,0);
 }
});

import {members} from './sp500.mjs';
import {searchMembers,sectors,tickers} from './us-market.mjs';
test('2026-12-23 snapshot and custom list',()=>{
 assert.equal(members.length,503);
 assert.equal(new Set(members.map(row=>row[0])).size,503);
 assert.equal(sectors.length,11);
 assert.equal(Object.keys(tickers).length,512);
 for(const [s,name,sector] of members){
   assert.ok(name&&sector);
   assert.equal(ticker(s),s);
   assert.equal(tickers[s],name);
 }
 for(const s of ['SPY','QQQ','TSM','IONQ','RGTI'])assert.ok(tickers[s]);
 for(const s of ['GOOG','GOOGL','FOX','FOXA','NWS','NWSA','LNG','ROIV'])assert.ok(tickers[s]);
 for(const s of ['ARE','MOS'])assert.equal(tickers[s],undefined);
});
test('search across classes and sectors',()=>{
 assert.equal(searchMembers('alphabet').length,2);
 assert.equal(searchMembers(' brk.b ')[0][0],'BRK-B');
 assert.equal(searchMembers('bf.b')[0][0],'BF-B');
 assert.equal(searchMembers('nvda','資訊科技').length,1);
 assert.equal(searchMembers('nvda','金融').length,0);
 assert.equal(sectors.reduce((n,s)=>n+searchMembers('',s).length,0),503);
});
