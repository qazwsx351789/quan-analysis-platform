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
 const rows=[...financialRows(market,stocks).filter(x=>!manual.some(y=>y.id===x.id)),...manual];
 const prices={...Object.fromEntries(Object.values(window.snapshots).filter(x=>x.rows&&x.symbol).map(x=>[x.symbol,x.rows]).sort((a,b)=>a[1].length-b[1].length)),...custom};
 const [used,mark]=useState(-1);
 const [result,show]=useState(null),[error,err]=useState(''),[sort,order]=useState('mean'),[busy,wait]=useState(false);
 const update=(k,v)=>{set({...f,[k]:v});show(null);err('')};
 function run(cfg){
  mark(revision);set(cfg);wait(true);err('');show(null);
  setTimeout(()=>{try{show(research(rows,prices,cfg))}catch(e){err(e.message)}finally{wait(false)}},50)
 }
 async function upload(e,financial){
  const file=e.target.files[0];if(!file)return;
  e.target.value='';show(null);err('');wait(true);
  try{
   const text=await file.text();
   if(financial){
    const fresh=parse(text);setRows([...manual.filter(x=>!fresh.some(y=>y.id===x.id)),...fresh]);
   }else{
    const m=file.name.match(/^(\d{4,6})\.csv$/i);if(!m)throw Error('日線檔名請使用代號.csv');
    const [h,...lines]=text.trim().split(/\r?\n/);
    if(h!=='date,open,high,low,close,volume')throw Error('日線欄位順序不符');
    const bars=validateBars(lines.map(l=>{const [date,...v]=l.split(',');if(v.length!==5||v.some(n=>!n.trim()))throw Error('日線資料缺漏');const [open,high,low,close,volume]=v.map(Number);return {date,open,high,low,close,volume}}));
    setPrices({...custom,[m[1]]:bars});
   }
  }catch(e){err(e.message)}finally{wait(false)}
 }
 return <div className="scan"><style>{css}</style>
 <small>QUANT LAB　 /　 FINLENS　　01 財報 → 02 季節勝率 → 03 策略排名</small>
 <h1>財報選股 × 量化回測</h1>
 <p>以可用財報選出候選股，再看過去表現。這不是逐年使用當時已公布財報的模擬，存在事後選股偏誤。</p>
 {result&&used!==revision&&<p role="alert">資料已變更，請重新執行篩選。</p>}
 <article><form onSubmit={e=>{e.preventDefault();run(f)}}>
 {Object.entries({debt:'負債比低於 %',cap:'市值高於（億台幣）',win:'勝率高於 %',start:'買入起年',end:'買入末年'}).map(([k,label])=><label key={k}>{label}<input disabled={busy} type="number" required step={k==='start'||k==='end'?1:'any'} value={Number.isNaN(f[k])?'':f[k]} onChange={e=>update(k,e.target.valueAsNumber)}/></label>)}
 <label>EPS 連續成長<select disabled={busy} value={f.growth} onChange={e=>update('growth',+e.target.value)}>{[3,2,1,0].map(n=><option key={n} value={n}>{n?n+' 年':'不限'}</option>)}</select></label>
 <label>營業現金流<select disabled={busy} value={+f.positive} onChange={e=>update('positive',!!+e.target.value)}><option value="1">正值</option><option value="0">不限</option></select></label>
 <button disabled={busy} type="submit">{busy?'處理中…':'篩選並回測 30 策略'}</button></form>
 <p>每年 12 月首個交易日開盤買進、隔年 4 月首個交易日開盤賣出，依扣成本後正報酬年度占比篩選。策略則依前日訊號於開盤交易，4 月初強制平倉。</p>
 <details><summary>資料與匯入 · {rows.length} 份財報 / {Object.keys(prices).length} 檔日線</summary>
 <p>優先採用資料中心同季負債比、累計現金流及當期市值。年度 EPS 仍採 2022–25，缺值請匯入。內建 FinLens 2026 Q3 累計營業現金流、總負債 ÷（總負債＋權益）、快照價 × 股數；年度基本 EPS 2022–25。可用 UTF-8 CSV 補充或覆蓋同代號，僅本次工作階段有效。請提供完整日線，含前一年暖機期。日線檔名如 2330.csv，首列 date,open,high,low,close,volume，日期 YYYY-MM-DD。</p>
 <div className="tools"><a download="financial.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent('\ufeff'+header+'\n')}>財報範本</a>
 <label>匯入財報<input disabled={busy} type="file" accept=".csv" onChange={e=>upload(e,true)}/></label>
 <label>匯入日線<input disabled={busy} type="file" accept=".csv" onChange={e=>upload(e,false)}/></label></div></details>
 {error&&<p role="alert">{error}</p>}</article>
 <article><h2>條件檢視　{result&&result.checks.filter(x=>!x.reasons.length).length+' 檔符合'}</h2>
 <table><thead><tr>{['股票 / 財報日','負債比','營業現金流（億）','EPS 2022 → 2025','市值（億）','持有勝率 ▾','未通過項目'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{(result?.checks||rows).map(x=><tr key={x.id}><td>{x.id} {x.name}<br/><small>{x.date}</small></td><td>{pct(x.debt)}</td><td>{x.ocf.toFixed(1)}</td><td>{x.eps.join(' → ')||'缺年度資料'}</td><td>{Math.round(x.cap).toLocaleString()}<br/><small>{x.capDate||'CSV'}</small></td><td><Annual data={x.benchmark}/></td><td>{x.reasons?.join('、')??'待執行'}{x.reasons?.length===0&&<strong>通過</strong>}</td></tr>)}</tbody></table>
 {result&&!result.ranking.length&&<p>沒有符合全部條件的股票，未執行策略排名。 {f.growth===3&&<button onClick={()=>run({...f,growth:2})}>改看 EPS 連增兩年並重跑</button>}</p>}</article>
 {!!result?.ranking.length&&<article><div className="tools"><h2>策略排名 · {result.ranking.length} 組</h2><select value={sort} onChange={e=>order(e.target.value)}><option value="mean">平均報酬最高</option><option value="win">勝率最高</option><option value="dd">回撤最小</option></select></div>
 <p>每期獨立以 100 萬元起算，單股交易，雙邊手續費 0.1425%（最低 20 元）、滑價 0.05%、賣出稅 0.3%。內建原始價格未還原權息。使用策略庫預設值；空手年度以 0% 計入。按勝率可看各期明細。歷史排名不代表未來績效。</p>
 <table><thead><tr>{['排名 / 代號','策略','平均報酬','平均損益（元）','年度勝率 ▾','有交易期數','最差期內回撤'].map(s=><th key={s}>{s}</th>)}</tr></thead>
 <tbody>{[...result.ranking].sort((a,b)=>b[sort]-a[sort]).map((x,i)=><tr key={x.id+x.name}><td>{i+1}　{ x.id}</td><td>{x.name}</td><td>{pct(x.mean)}</td><td>{Math.round(x.mean*10000).toLocaleString()}</td><td><Annual data={x}/></td><td>{x.active}</td><td>{pct(x.dd)}</td></tr>)}</tbody></table></article>}
 </div>
}
