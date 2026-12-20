import {batch} from './lib/imports.mjs'
import {codes,summary} from './market.mjs'
import {companies} from './lib/seasonal'
import {market,useMarket} from './Market';
import {financialRows} from './market.mjs';
import {useState} from 'react';
import {base,builtin,header,parse,research} from './lib/screen';
import {validateBars} from './lib/engine';
import lens from './FinLens.html';
const stocks=builtin(lens);
const pct=x=>x.toFixed(2)+'%';
const css=`
.scan{color:#163e36;background:#f4f7f3;min-height:100%;padding:26px 4%;font-size:14px}
.scan h1{font-size:26px;margin:8px 0}.scan h2{font-size:18px;margin:12px 0}
.scan small,.scan p{color:#526860;line-height:1.8}.scan p{margin:8px 0}
.scan article{padding:18px;margin:15px 0;background:white;border:1px solid #dce6df;border-radius:14px;overflow:auto}
.scan form,.scan .tools{display:flex;flex-wrap:wrap;gap:14px;align-items:end}
.scan label{display:flex;flex-direction:column;gap:7px;font-size:13px}
.scan input,.scan select,.scan button,.scan a{width:auto;max-width:218px;padding:8px;border-radius:7px;border:1px solid #cedeD5;background:white;color:#174838;font:inherit}
.scan input[type=number]{width:110px}.scan button[type=submit]{background:#135a47;color:white;padding:9px 17px}
.scan table{border-collapse:collapse;width:100%;white-space:nowrap;font-size:13px}
.scan td,.scan th{padding:11px 9px;border-bottom:1px solid #edf1ee;text-align:right}
.scan td:first-child,.scan th:first-child{text-align:left}.scan th{background:#edf5ef}
.scan summary,.scan strong{color:#087054}.scan [role=alert]{color:#98452f}
@media(max-width:550px){.studio-bar button{font-size:12px!important;padding:6px!important}.studio-bar svg{display:none}}
`;
function Annual({data}){
 return data?<details><summary>{pct(data.win)} · {data.years.filter(x=>x.ret>0).length}/{data.years.length}</summary>
 {data.years.map(y=><div key={y.start}>{y.start} → {y.end}　{pct(y.ret)} · {y.count} 筆</div>)}</details>:'—';
}
export default function Screen(){
 const revision=useMarket();
 const [f,set]=useState(base),[manual,setRows]=useState([]),[custom,setPrices]=useState({});
 const [query,search]=useState(''),[notice,note]=useState('')
 const known=financialRows(market,stocks)
 const ids=[...new Set([...codes,...Object.keys(custom),...manual.map(x=>x.id)])]
 const allRows=ids.map(id=>{
  const name=companies.find(c=>c[0]===id)?.[1]||id
  const {debt,assets,ocf,cap}=summary(market[id]||{})
  const valid=debt!=null&&assets?.date===ocf?.date
  return manual.find(x=>x.id===id)||known.find(x=>x.id===id)||{id,name,date:valid?assets.date:'待補',debt:valid?debt:null,ocf:valid&&Number.isFinite(ocf?.value)?ocf.value/1e8:null,cap:cap?.market_value>0?cap.market_value/1e8:null,capDate:cap?.date||'缺市值',eps:[]}
 })
 const filters=query.trim().split(/[,，、\s]+/).filter(Boolean)
 const rows=allRows.filter(x=>!filters.length||filters.some(q=>x.id.includes(q)||x.name.includes(q)))
 const prices={...Object.fromEntries(Object.values(window.snapshots).filter(x=>x.rows&&x.symbol).map(x=>[x.symbol,x.rows]).sort((a,b)=>a[1].length-b[1].length)),...custom};
 const [used,mark]=useState(-1);
 const [result,show]=useState(null),[error,err]=useState(''),[sort,order]=useState('mean'),[busy,wait]=useState(false);
 const update=(k,v)=>{set({...f,[k]:v});show(null);err('')};
 function run(cfg){
  mark(revision);set(cfg);wait(true);err('');show(null);
  setTimeout(()=>{try{show(research(rows,prices,cfg))}catch(e){err(e.message)}finally{wait(false)}},50)
 }
 function share(data){setPrices(data);window.extraBars=data;window.dispatchEvent(new Event('extra-bars'))}
 async function loadMissing(){
  const list=rows.filter(x=>!prices[x.id]||prices[x.id][0].date>f.start+'-11-01'||prices[x.id].at(-1).date<(f.end+1)+'-04-01')
  if(!list.length){note('目前選取的日線已涵蓋查詢起訖。');return}
  wait(true);show(null);err('')
  const next={...custom},failed=[]
  try{
   for(const {id} of list){
    note('正在載入 '+id+' · FinMind')
    try{
     const res=await fetch('/api/prices',{method:'POST',body:JSON.stringify({symbol:id,start:f.start+'-01-01',end:(f.end+1)+'-04-30',adjusted:false})})
     if(!res.ok)throw Error()
     const bars=validateBars((await res.json()).rows)
     if(bars[0].date>f.start+'-11-01'||bars.at(-1).date<(f.end+1)+'-04-01')throw Error()
     next[id]=bars
    }catch{failed.push(id)}
   }
   share(next);note('新增 '+(list.length-failed.length)+' 檔日線。'+(failed.length?'未取得完整資料：'+failed.join('、'):''))
  }finally{wait(false)}
 }
 async function upload(e,financial){
  const files=Array.from(e.target.files);if(!files.length)return
  e.target.value='';show(null);err('');wait(true);note('')
  try{
   const fresh=await batch(files,financial)
   if(financial)setRows([...manual.filter(x=>!fresh.some(y=>y.id===x.id)),...fresh])
   else share({...custom,...fresh})
   search('');note('已匯入 '+Object.keys(fresh).length+' 檔'+(financial?'財報':'日線')+'，同代號以匯入值優先。')
  }catch(e){err(e.message)}finally{wait(false)}
 }
 return <div className="scan"><style>{css}</style>
 <small>QUANT LAB　 /　 FINLENS　　01 財報 → 02 季節勝率 → 03 策略排名</small>
 <h1>財報選股 × 量化回測</h1>
 <p>以可用財報選出候選股，再看過去表現。這不是逐年使用當時已公布財報的模擬，存在事後選股偏誤。</p>
 {result&&used!==revision&&<p role="alert">資料已變更，請重新執行篩選。</p>}
 <article><div className="tools"><label>搜尋或限定回測清單<input disabled={busy} placeholder="2330、聯發科、2317" value={query} onChange={e=>{search(e.target.value);show(null)}}/></label><button disabled={busy} onClick={()=>{search('');show(null)}}>全部 {allRows.length} 檔</button>
 <button disabled={busy||!rows.length} onClick={loadMissing}>補抓清單缺少的日線</button></div>
 <p>目前 {rows.length} 檔 · {rows.filter(x=>x.eps.length===4&&x.cap>0&&Number.isFinite(x.ocf)&&Number.isFinite(x.debt)).length} 檔財報完整。可直接匯入多家財報，再補抓日線。搜尋範圍為預設及已匯入股票。</p>
 <p role="status">{notice}</p><form onSubmit={e=>{e.preventDefault();run(f)}}>
 {Object.entries({debt:'負債比低於 %',cap:'市值高於（億台幣）',win:'勝率高於 %',start:'買入起年',end:'買入末年'}).map(([k,label])=><label key={k}>{label}<input disabled={busy} type="number" required step={k==='start'||k==='end'?1:'any'} value={Number.isNaN(f[k])?'':f[k]} onChange={e=>update(k,e.target.valueAsNumber)}/></label>)}
 <label>EPS 連續成長<select disabled={busy} value={f.growth} onChange={e=>update('growth',+e.target.value)}>{[3,2,1,0].map(n=><option key={n} value={n}>{n?n+' 年':'不限'}</option>)}</select></label>
 <label>營業現金流<select disabled={busy} value={+f.positive} onChange={e=>update('positive',!!+e.target.value)}><option value="1">正值</option><option value="0">不限</option></select></label>
 <button disabled={busy||!rows.length} type="submit">{busy?'處理中…':'篩選並回測 30 策略'}</button></form>
 <p>每年 12 月首個交易日開盤買進、隔年 4 月首個交易日開盤賣出，依扣成本後正報酬年度占比篩選。策略則依前日訊號於開盤交易，4 月初強制平倉。</p>
 <details open><summary>批次匯入 · {manual.length} 份自訂財報 / {Object.keys(prices).length} 檔日線</summary>
 <p>優先採用資料中心同季負債比、累計現金流及當期市值。年度 EPS 仍採 2022–25，缺值請匯入。內建 FinLens 2026 Q3 累計營業現金流、總負債 ÷（總負債＋權益）、快照價 × 股數；年度基本 EPS 2022–25。一份財報檔可含多列，也可多選檔案。用 UTF-8 CSV 補充或覆蓋同代號，僅本次工作階段有效。請提供完整日線，含前一年暖機期。日線檔名如 2330.csv，首列 date,open,high,low,close,volume，日期 YYYY-MM-DD。</p>
 <div className="tools"><button type="button" onClick={()=>{const a=document.createElement('a');a.download='financial.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+header+'\n'],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}}>下載財報範本</button>
 <label>匯入財報<input disabled={busy} type="file" multiple accept=".csv" onChange={e=>upload(e,true)}/></label>
 <label>匯入日線<input disabled={busy} type="file" multiple accept=".csv" onChange={e=>upload(e,false)}/></label></div></details>
 {error&&<p role="alert">{error}</p>}</article>
 <article><h2>條件檢視　{result&&result.checks.filter(x=>!x.reasons.length).length+' 檔符合'}</h2>
 <table><thead><tr>{['股票 / 財報日','負債比','營業現金流（億）','EPS 2022 → 2025','市值（億）','持有勝率 ▾','未通過項目'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{(result?.checks||rows).map(x=><tr key={x.id}><td>{x.id} {x.name}<br/><small>{x.date}</small></td><td>{Number.isFinite(x.debt)?pct(x.debt):"—"}</td><td>{x.ocf?.toFixed(1)??"—"}</td><td>{x.eps.join(' → ')||'缺年度資料'}</td><td>{x.cap?Math.round(x.cap).toLocaleString():"—"}<br/><small>{x.capDate||'CSV'}</small></td><td><Annual data={x.benchmark}/></td><td>{x.reasons?.join('、')??'待執行'}{x.reasons?.length===0&&<strong>通過</strong>}</td></tr>)}</tbody></table>
 {result&&!result.ranking.length&&<p>沒有符合全部條件的股票，未執行策略排名。 {f.growth===3&&<button onClick={()=>run({...f,growth:2})}>改看 EPS 連增兩年並重跑</button>}</p>}</article>
 {!!result?.ranking.length&&<article><div className="tools"><h2>策略排名 · {result.ranking.length} 組</h2><select value={sort} onChange={e=>order(e.target.value)}><option value="mean">平均報酬最高</option><option value="win">勝率最高</option><option value="dd">回撤最小</option></select></div>
 <p>每期獨立以 100 萬元起算，單股交易，雙邊手續費 0.1425%（最低 20 元）、滑價 0.05%、賣出稅 0.3%。內建原始價格未還原權息。使用策略庫預設值；空手年度以 0% 計入。按勝率可看各期明細。歷史排名不代表未來績效。</p>
 <table><thead><tr>{['排名 / 代號','策略','平均報酬','平均損益（元）','年度勝率 ▾','有交易期數','最差期內回撤'].map(s=><th key={s}>{s}</th>)}</tr></thead>
 <tbody>{[...result.ranking].sort((a,b)=>b[sort]-a[sort]).map((x,i)=><tr key={x.id+x.name}><td>{i+1}　{ x.id}</td><td>{x.name}</td><td>{pct(x.mean)}</td><td>{Math.round(x.mean*10000).toLocaleString()}</td><td><Annual data={x}/></td><td>{x.active}</td><td>{pct(x.dd)}</td></tr>)}</tbody></table></article>}
 </div>
}
