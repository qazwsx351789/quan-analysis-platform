import {useMarket} from '../Market';
'use client';
import {useState,useEffect,useMemo} from 'react';
import {companies} from '../lib/seasonal';
import {scan,days,wd,div,type Prices} from '../lib/december';
import {validateBars} from '../lib/engine';
const pct=(n:number|null)=>n===null?'—':(n*100).toFixed(2)+'%';
const years=Array.from({length:11},(_,i)=>2015+i);
export default function December(){
 const revision=useMarket();
 const [prices,set]=useState<Prices>({}),[error,err]=useState(''),[code,C]=useState('all'),[from,F]=useState(2015),[to,T]=useState(2025),[mode,M]=useState(0),[income,I]=useState(true),[pick,P]=useState(''),[limit,L]=useState(10),[year,Y]=useState(2025);
 useEffect(()=>{err("");Promise.all(companies.map(async ([s])=>{const res=await fetch('/data/seasonal/'+s+'.json');const d:any=await res.json();return [s,validateBars(d.rows).filter(r=>r.date>='2015'&&r.date.includes('-12-'))] as const})).then(a=>set(Object.fromEntries(a))).catch(()=>err('尚未取得完整 8 檔日線。請等待同步，或至資料中心檢查。'))},[revision]);
 const weekly=mode===1;
 const ranks=useMemo(()=>prices['2330']&&mode!==2?scan(code==='all'?prices:{[code]:prices[code]},from,to,weekly,income):[],[prices,code,from,to,weekly,mode,income]);
 if(!prices['2330'])return <p role="status">{error||'正在讀取 8 檔歷史行情…'}</p>;
 const name=(a:number,b:number)=>weekly?'週'+days[a]+' 買 ／ '+(a>=b?'下':'')+'週'+days[b]+' 賣':'12/'+a+' 買 ／ 12/'+b+' 賣';
 const best=ranks[0],sel=ranks.find(r=>r.a+'-'+r.b===pick)||best;
 const syms=companies.filter(([s])=>code==='all'||s===code);
 const bars=syms.flatMap(([s,n])=>prices[s].filter(r=>+r.date.slice(0,4)>=from&&+r.date.slice(0,4)<=to).map(r=>[r.date,'週'+days[wd(r.date)],s,n,r.open,r.high,r.low,r.close,r.volume,s==='2330'?div[r.date]||0:0])).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 const labels=['日期','星期','代號','公司','開盤','最高','最低','收盤','成交股數','每股除息'];
 function csv(){const rows=mode===2?[labels,...bars]:[['標的','起年','迄年','計息','組合','平均淨報酬','中位數','勝率','最差年','去最佳年','交易年數','趟數',...years.filter(y=>y>=from&&y<=to)],...ranks.map(r=>[code,from,to,income,name(r.a,r.b),r.mean,r.median,r.win,r.worst,r.trim,r.active,r.count,...r.history.map(h=>h.r)])];const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\n')],{type:'text/csv;charset=utf-8'}));a.download='December-'+code+'-'+mode+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 const reset=()=>{P('');L(10)};
 return <div className="dec"><section className="card"><div className="decnav">{['買賣日期','星期組合','逐日股價'].map((s,i)=><button key={s} aria-pressed={mode===i} onClick={()=>{M(i);reset()}}>{s}</button>)}</div>
 <div className="decfilters"><label>研究標的<select value={code} onChange={e=>{C(e.target.value);reset()}}><option value="all">8 檔等權</option>{companies.map(([s,n])=><option key={s} value={s}>{s} {n}</option>)}</select></label>
 <label>開始年份<select value={from} onChange={e=>{F(+e.target.value);Y(to);reset()}}>{years.filter(y=>y<=to).map(y=><option key={y}>{y}</option>)}</select></label>
 <label>結束年份<select value={to} onChange={e=>{T(+e.target.value);Y(+e.target.value);reset()}}>{years.filter(y=>y>=from).map(y=><option key={y}>{y}</option>)}</select></label>
 {mode===2?<label>檢視年份<select value={year} onChange={e=>Y(+e.target.value)}>{years.filter(y=>y>=from&&y<=to).map(y=><option key={y}>{y}</option>)}</select></label>:<label>現金股息<select value={Number(income)} onChange={e=>{I(!!+e.target.value);reset()}}><option value="1">計入稅前股息</option><option value="0">只算價差</option></select></label>}</div>
 <p>{mode===2?'單位：新臺幣／股。僅列交易日；下載涵蓋所選起迄年。':weekly?'每逢指定星期開盤買入，遇下一個賣出星期開盤出場。持倉與賣出日不再買進；月底前無法配對則略過。':'逐一比較 465 組日期。遇休市，買入往後、賣出往前移到交易日，均取開盤價。兩日重疊則當年空手。'}</p></section>
 {mode===2?<section className="card"><div className="decrow"><h2>{year} 年 12 月行情</h2><button onClick={csv}>下載 {bars.length} 筆 CSV</button></div><div className="tablewrap"><table><thead><tr>{labels.map(l=><th key={l}>{l}</th>)}</tr></thead><tbody>{bars.filter(r=>String(r[0]).startsWith(String(year))).map(r=><tr key={String(r[0])+r[2]}>{r.map((x,i)=><td key={i}>{x}</td>)}</tr>)}</tbody></table></div></section>:<>
 <section className="card"><div className="decrow"><h2>平均淨報酬最高 ｜ {name(best.a,best.b)}</h2><button onClick={csv}>下載 {ranks.length} 組 CSV</button></div>
 <div className="decfilters">{[['平均淨報酬',best.mean],['年度勝率',best.win],['最差年度',best.worst],['去掉最佳年',best.trim]].map(([l,v])=><div key={String(l)}>{l}<strong className={Number(v)<0?'negative':'positive'}>{pct(v as number|null)}</strong></div>)}</div>
 <p>每年都能成交的組合優先，再按歷年 12 月平均淨報酬排序。僅 {to-from+1} 年，排名可能受極端值影響，不代表未來最佳時點。</p>
 <div className="tablewrap"><table><thead><tr>{['選取組合','平均','中位數','年度勝率','最差年','去最佳年','交易年數','總趟數'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{ranks.slice(0,limit).map(r=><tr className={sel===r?'on':''} key={r.a+'-'+r.b}><td><button onClick={()=>P(r.a+'-'+r.b)}>{name(r.a,r.b)}</button></td>{[r.mean,r.median,r.win,r.worst,r.trim].map((v,i)=><td key={i} className={Number(v)<0?'negative':''}>{pct(v)}</td>)}<td>{r.active}/{to-from+1}</td><td>{r.count}</td></tr>)}</tbody></table></div>
 <button onClick={()=>L(limit===10?ranks.length:10)}>{limit===10?'顯示全部組合':'收合為前 10 組'}</button></section>
 <section className="card"><div className="decrow"><h2>逐年成交 ｜ {name(sel.a,sel.b)}</h2><select aria-label="查看指定組合" value={sel.a+'-'+sel.b} onChange={e=>P(e.target.value)}>{ranks.map(r=><option key={r.a+'-'+r.b} value={r.a+'-'+r.b}>{name(r.a,r.b)}</option>)}</select></div>
 <div className="tablewrap"><table><thead><tr><th>年份</th><th>實際買入至賣出（各趟淨報酬）</th><th>12 月淨報酬</th></tr></thead><tbody>{sel.history.map(h=><tr key={h.y}><td>{h.y}</td><td>{h.trades.map(t=>t.start.slice(5)+' 至 '+t.end.slice(5)+'（'+pct(t.ret)+'）').join(' ｜ ')||'空手'}</td><td className={h.r<0?'negative':'positive'}>{pct(h.r)}</td></tr>)}</tbody></table></div></section></>}
 <section className="card"><h2>計算方式與限制</h2><p>FinMind 原始日線與除權息結果（TaiwanStockPrice、TaiwanStockDividendResult），2015–2025 年 12 月。持有跨過除息日才計息，包含除息日賣出，不含當日買入。此樣本僅台積電有 12 月現金除息。未模擬其他公司行動、股息所得稅與成交限制。</p><p>每趟等額配置、允許小數股，單邊手續費 0.1425%、滑價 0.05%、賣出稅 0.3%，無最低費用。月內多趟複投，年與年獨立，無交易年以 0% 納入。勝率＝正報酬年數 ÷ 所選年數。固定 8 檔回看，有選股偏誤。此頁使用獨立快照，不受工作台設定影響。</p></section></div>
}
