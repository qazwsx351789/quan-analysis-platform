import {useState} from 'react';
const fmt=v=>Number.isFinite(v)?(v*100).toFixed(2)+'%':'—';
export default function BatchBoard({batch,onPick,active,disabled}){
 const [filter,setFilter]=useState('');
 const {ranked,failed,pending,halt,source,us,title,cfg,adjusted,items}=batch;
 const shown=ranked.map((r,i)=>({...r,rank:i+1})).filter(r=>(r.symbol+' '+r.name).toUpperCase().includes(filter.trim().toUpperCase()));
 return <section id={us?'us-board':'tw-board'} className="card padded" style={{scrollMarginTop:70,marginBottom:16,minWidth:0}}>
  <h2>{title} · 股票排名</h2>
  <p>{cfg.start} — {cfg.end} · {adjusted?'還原價格':'收盤價'} · 依扣費後區間報酬排序</p>
  <p className="strategyhelp">{items.filter(r=>r.star).length} 檔自選 ＋ {items.filter(r=>!r.star).length} 檔補入
   {source&&<> · {source.fallback?'內建快照':'線上名單'} {source.date} {us?'（名單讀取日，S&P 500 收盤價 × 成交量估算）':'（台股普通股成交金額）'}</>}
   <br/>依目前名單回看歷史，有選股偏誤。各股獨立使用同一組成本參數，含 ETF。未成交的策略以現金報酬計。</p>
  <strong role="status">{halt&&halt+' · '}完成 {ranked.length} 檔，失敗 {failed.length} 檔，未跑 {pending.length} 檔</strong>
  {(failed.length+pending.length>0)&&<details><summary>查看未排名股票</summary>
   <div style={{maxHeight:150,overflow:'auto'}}>{[...failed,...pending].map(x=><p key={x.symbol}>{x.symbol} {x.name} · {x.reason||'未執行'}</p>)}</div></details>}
  {!!ranked.length&&<>
   <input style={{width:'100%',padding:9,margin:'10px 0'}} type="search" placeholder="搜尋代號或名稱，點選名次看資產曲線" aria-label="搜尋股票排名" value={filter} onChange={e=>setFilter(e.target.value)}/>
   <div className="tablewrap" style={{maxHeight:340,overflow:'auto'}}>
    <table><thead style={{position:'sticky',top:0,background:'#f1f6f3',zIndex:1}}><tr>{['名次','股票','淨報酬','買入持有','最大回撤','夏普','勝率','平倉'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{shown.map(r=><tr key={r.symbol} style={{background:r.symbol===active?'#e0f3eb':undefined,cursor:disabled?'default':'pointer'}} onClick={()=>!disabled&&onPick(r)}>
     <td>{r.rank}</td><td><button type="button" disabled={disabled} aria-pressed={active===r.symbol} style={{textAlign:'left',border:0,background:'transparent',color:'#14634d'}}>{r.star?'★ ':''}{r.symbol}<br/>{r.name}</button></td>
     <td>{fmt(r.result.return)}</td><td>{fmt(r.benchmark.return)}</td><td>{fmt(r.result.maxDD)}</td><td>{r.result.sharpe.toFixed(2)}</td><td>{fmt(r.result.winRate)}</td><td>{r.result.closed}</td>
    </tr>)}</tbody></table>
    {!shown.length&&<p>找不到符合的股票。</p>}
   </div>
  </>}
 </section>
}
