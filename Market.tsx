import {useState,useEffect} from 'react';
import {codes,labels,due,since,taipei,combine,download,summary} from './market.mjs';
import {validateBars} from './lib/engine';
export const bridge=window.webkit?.messageHandlers?.historical;
export const market={};
const issues={},failedAt={},pending={};
let busy=false,token='',message='讀取本機資料…',version=0,storage='';
const notify=()=>window.dispatchEvent(new Event('market-status'));
function publish(){
 const files=window.snapshots;
 for(const symbol of codes){
  const p=market[symbol]?.Price;
  if(!p?.rows.length)continue;
  files['/data/seasonal/'+symbol+'.json']={symbol,rows:p.rows,source:'FinMind · 至 '+p.rows.at(-1).date,adjusted:false,fetchedAt:new Date(p.checked).toISOString()};
 }
 if(market['2330']?.Price)files['/data/2330.json']=files['/data/seasonal/2330.json'];
 version++;window.dispatchEvent(new Event('market-ready'))
}
export function useMarket(){
 const [v,set]=useState(version);
 useEffect(()=>{const update=()=>set(version);update();window.addEventListener('market-ready',update);return ()=>window.removeEventListener('market-ready',update)},[]);
 return v
}
async function save(symbol){
 try{await bridge.postMessage({op:'cache',symbol,value:JSON.stringify(market[symbol])});delete pending[symbol]}
 catch{pending[symbol]=true}
}
async function sync(force=false){
 if(!bridge||busy)return;
 busy=true;const t=Date.now(),end=taipei(t).slice(0,10);
 let count=0;
 try{
 for(const kind of Object.keys(labels)){
  if(!token&&['MarketValue','PriceAdj'].includes(kind))continue;
  for(const symbol of codes){
   const m=market[symbol],old=m[kind],key=symbol+kind;
   if(!force&&(!due(kind,old,t)||t-(failedAt[key]||0)<3600000))continue;
   message=symbol+' · '+labels[kind];notify();
   try{
    const data=await download(bridge,kind,symbol,since(kind,old,end),end,token);
    const rows=combine(kind,symbol,old?.rows||[],data,end,validateBars);
    m[kind]={checked:t,rows};delete issues[key];delete failedAt[key];count++;
    await save(symbol)
   }catch(e){issues[key]=e.message||'失敗';failedAt[key]=t;if(e.message==='連線失敗'&&!count){for(const k of Object.keys(labels))for(const code of codes)failedAt[code+k]=t;return}}
  }
  if(kind==='Price'&&count)publish();
 }
 if(count)publish();
 }finally{
 busy=false;message=Object.keys(issues).length?'部分未更新':'資料中心';notify()
 }
}
export async function boot(){
 if(!bridge)return;
 for(const symbol of codes){
  try{market[symbol]=JSON.parse(await bridge.postMessage({op:'cache',symbol}))}
  catch{market[symbol]={};storage='無法讀取 SQLite，請檢查磁碟空間。'}
  if(!market[symbol].Price){
   try{
    const p=JSON.parse(localStorage.getItem('quantlab-prices-20260428')||'{}')['/data/seasonal/'+symbol+'.json'];
    if(p?.rows)market[symbol].Price={rows:validateBars(p.rows),checked:Date.parse(p.fetchedAt)||1}
   }catch{}
  }
 }
 publish();void sync();
 setInterval(()=>sync(),300000);
 window.addEventListener('focus',()=>sync());
 window.addEventListener('online',()=>{for(const k in failedAt)delete failedAt[k];void sync()})
}
const number=(n,d=1)=>Number.isFinite(n)?(n/d).toLocaleString('zh-TW',{maximumFractionDigits:2}):'—';
const time=t=>t?taipei(t).slice(0,16).replace('T',' '):'—';
export function Center({tab,select}){
 const [,paint]=useState(0);
 useEffect(()=>{const fn=()=>paint(i=>i+1);window.addEventListener('market-status',fn);return()=>window.removeEventListener('market-status',fn)},[]);
 if(!bridge)return null;
 return <><button aria-pressed={tab==='data'} onClick={()=>select('data')}>{message}</button>
 {tab==='data'&&<div className="studio-pane scan" style={{zIndex:5}}>
 <small>QUANT LAB　 /　 MARKET DATA　 ·　台灣時間</small><h1>資料中心</h1>
 <p>啟動時補抓。開啟期間每日 16:00 後檢查日線與財報，18:00 後檢查法人。斷線保留舊值，失敗後每小時重試。查詢成功不代表當日資料已公告。</p>
 <article><form onSubmit={e=>{e.preventDefault();void sync(true)}}>
 <label>FinMind Token（選填，只留本次）<input type="password" autoComplete="off" defaultValue={token} disabled={busy} onChange={e=>token=e.target.value.trim()}/></label>
 <button type="submit" disabled={busy}>{busy?message:'立即更新全部'}</button></form>
 <p>市值、還原日線需輸入有權限的 Token。還原行情每次重抓全期，避免除權息改寫先前價格。未授權時保留舊值或顯示 —。</p>
 <strong role="alert">{storage}{Object.keys(pending).length?' 部分資料未寫入磁碟，請重新更新。':''}</strong>
 <table><thead><tr>{['股票','最新交易日','收盤','成交股數','市值（億）','月營收（億）','單季 EPS','負債比 %','累計營業現金流（億）'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{codes.map(s=>{
 const m=market[s]||{},p=m.Price?.rows.at(-1),{cap,revenue,eps,debt,assets,ocf}=summary(m);
 return <tr key={s}><td>{s}</td><td>{p?.date||'—'}</td><td>{number(p?.close)}</td><td>{number(p?.volume)}</td><td>{number(cap?.market_value,1e8)}<br/>{cap?.date}</td><td>{number(revenue?.revenue,1e8)}<br/>{revenue&&revenue.revenue_year+'/'+revenue.revenue_month}</td><td>{number(eps?.value)}<br/>{eps?.date}</td><td>{number(debt)}<br/>{assets?.date}</td><td>{number(ocf?.value,1e8)}<br/>{ocf?.date}</td></tr>
 })}</tbody></table></article>
 <article><h2>法人買賣超（股）與公司事件</h2><table><thead><tr>{['股票','日期','外資含外資自營','投信','自營商','最近除權息','最近分割'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{codes.map(s=>{const m=market[s]||{},{net,fd}=summary(m);return <tr key={s}><td>{s}</td><td>{fd||'—'}</td>{net.map((v,i)=><td key={i}>{number(v)}</td>)}<td>{m.DividendResult?.rows.at(-1)?.date||'—'}</td><td>{m.SplitPrice?.rows.at(-1)?.date||'—'}</td></tr>})}</tbody></table></article>
 <article><h2>同步紀錄 · FinMind</h2>{codes.map(s=><details key={s}><summary>{s}　日線最後成功查詢 {time(market[s]?.Price?.checked)}　{Object.keys(labels).filter(k=>issues[s+k]).map(k=>labels[k]).join('、')}</summary>
 <table><tbody>{Object.entries(labels).map(([k,label])=><tr key={k}><td>{label}</td><td>{time(market[s]?.[k]?.checked)}</td><td>{issues[s+k]||(!token&&['MarketValue','PriceAdj'].includes(k)?'未啟用':market[s]?.[k]?'已查詢':'等待更新')}</td></tr>)}</tbody></table></details>)}</article>
 </div>}</>
}
