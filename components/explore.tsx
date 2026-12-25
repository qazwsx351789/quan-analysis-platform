import {compute,Cycles} from './cycles'
import {useState,useEffect} from 'react'
import {timing,spectrum} from '../lib/timing.mjs'
import {companies} from '../lib/seasonal'
import {div} from '../lib/december'
import {market,useMarket} from '../Market'
import {validateBars} from '../lib/engine'
const pct=x=>x==null?'—':(100*x).toFixed(2)+'%'
const pad=x=>String(x).padStart(2,'0')
export function exportRows(rows){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 a.download='QuantLab.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export function Grid({cols,rows}){return <div className="tablewrap"><table><thead><tr>{cols.map((x,i)=><th key={i}>{x}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div>}
function Trace({values,title}){
 const min=Math.min(0,...values),max=Math.max(0,...values),y=v=>138-130*(v-min)/(max-min||1)
 return <svg role="img" aria-label={title} viewBox="0 0 840 150" style={{width:'100%',background:'#f3f8f6',marginTop:14}}><path stroke="#afc4b8" d={'M0 '+y(0)+'H840'}/><polyline fill="none" strokeWidth="1.6" stroke="#15745c" points={values.map((x,i)=>[840*i/(values.length-1),y(x)].join(',')).join(' ')}/></svg>
}
function Fourier({r}){
 const {peaks,bins,wave,runs,bull,bear}=r
 return <><section className="card"><h2>去趨勢後的對數收盤價</h2>
 <p>{r.label}　{r.range} · {wave.length} 個交易日</p>
 <Trace title="去趨勢後的對數價格" values={wave}/>
 <p>以最小平方法扣除 log 收盤價的線性趨勢，保留正負振幅。整段樣本估計，不能作為當時已知的交易訊號。</p>
 </section><section className="card"><h2>傅立葉頻譜 · 交易日</h2>
 <Trace title="頻譜強度，左低頻右高頻" values={bins.map(x=>x.power)}/>
 <div className="decrow"><small>長週期 · {(wave.length/3).toFixed(0)} 日</small><small>短週期 · 約 10 日</small></div>
 {peaks.length?<Grid cols={['候選週期','完整循環數（頻率格）','頻帶內功率占比']} rows={peaks.map(x=>[x.period.toFixed(1)+' 日',x.k,pct(x.share)])}/>:<p>沒有可辨識的峰值。</p>}
 <p>Hann 窗加權後用 FFT 計算離散傅立葉轉換，僅列樣本內至少重複 3 次的局部峰值。功率占比不是機率；若最強峰落在第 3 格（最長週期），請換樣本區間確認。隨機走勢也可能有峰值，不能據此推算下一個轉折。</p>
 </section><section className="card"><h2>實際價格波段 · 反轉 {r.threshold}%</h2>
 <div className="decrow"><p>多頭中位數<strong>{bull??'—'} 日</strong></p><p>空頭中位數<strong>{bear??'—'} 日</strong></p><p>完整波段<strong>{runs.length}</strong></p></div>
 <p>用收盤價自高點回落或自低點反彈達門檻來確認轉折；持續日數計算谷底到高點或高點到谷底的交易日差，未確認的末段不計。這不是預測模型。</p>
 <Grid cols={['方向','起點','終點','確認日','交易日','漲跌']} rows={[...runs].reverse().map(x=>[x.change>0?'多':'空',x.start,x.end,x.confirmed,x.duration,pct(x.change)])}/></section></>
}
export default function Explore({cycle=false,loaded}){
 const revision=useMarket()
 const [form,set]=useState({from:2015,to:2025,start:'01-01',end:cycle?'12-31':'03-31',mode:'日期',symbol:'2330',metric:'win',hold:2,threshold:15,length:256,hop:10,target:60,lag:252,adjusted:false})
 const [r,show]=useState(null),[error,err]=useState(''),[idx,pick]=useState(0),[busy,wait]=useState(false),[extra,add]=useState(window.extraBars||{})
 useEffect(()=>{const fn=()=>{add({...window.extraBars});show(null)};window.addEventListener('extra-bars',fn);return()=>window.removeEventListener('extra-bars',fn)},[])
 function change(o){set({...form,...o});show(null);err('')}
 const num=(key,name,min,max)=><label>{name}<input type="number" min={min} max={max} required value={form[key]} onChange={e=>change({[key]:e.target.value===''?'':+e.target.value})}/></label>
 function md(key,name){
 const [month,day]=form[key].split('-')
 return <label>{name}<div style={{display:'flex',gap:5}}>{[month,day].map((v,j)=><select key={j} value={v} onChange={e=>change({[key]:j?month+'-'+e.target.value:e.target.value+'-'+day})}>{Array.from({length:j?31:12},(_,i)=><option key={i} value={pad(i+1)}>{i+1}{j?' 日':' 月'}</option>)}</select>)}</div></label>
 }
 function run(e){
 e.preventDefault();wait(true);show(null);err('');pick(0)
 setTimeout(()=>{try{
 const {from,to,start,end,symbol,mode,threshold,adjusted}=form
 if(![start,end].every(x=>Number.isFinite(Date.parse('2000-'+x))&&new Date('2000-'+x).toISOString().slice(5,10)===x))throw Error('請選有效月日');if(from>to)throw Error('請確認年份')
 const ids=symbol==='all'?companies.map(c=>c[0]):[symbol]
 const data={}
 for(const id of ids){
 const rows=id==='loaded'?loaded?.rows:id.startsWith('csv:')?extra[id.slice(4)]:adjusted?market[id]?.PriceAdj?.rows:window.snapshots['/data/seasonal/'+id+'.json']?.rows
 if(!rows?.length)throw Error(id+' 缺少行情，請至資料中心同步或先在工作台載入。')
 data[id]=validateBars(rows)
 }
 const label=symbol==='loaded'?loaded.symbol+' · 工作台':symbol==='all'?'8 檔等權':symbol
 if(cycle){
 const bars=data[symbol].filter(x=>x.date>=from+'-'+start&&x.date<=to+'-'+end)
 if(bars.some((x,i)=>i&&Math.abs(x.close/bars[i-1].close-1)>.35))throw Error('有超過 35% 的價格跳動，請檢查分割或改用還原行情。')
 const base=spectrum(bars,threshold/100)
 show({...base,...compute(bars,base,form),label,threshold,range:bars[0].date+' 至 '+bars.at(-1).date,revision})
 }else{
 const result=timing(data,{...form,weekly:mode==='星期',cash:!adjusted&&start==='12-01'&&end==='12-31'&&form.income?div:{}})
 show({...result,label,revision})
 }
 }catch(e){err(e.message)}finally{wait(false)}},30)
 }
 const current=r?.out?.[idx],detail=current&&r.detail(current)
 const rankCols=['組合','年度勝率','每筆勝率','平均年檔報酬','中位數','最差年度','交易年度','筆數']
 const fields=x=>[x.label,pct(x.win),pct(x.tradeWin),pct(x.mean),pct(x.median),pct(x.worst),x.active+'/'+x.n,x.count]
 return <div className="dec"><section className="card"><form onSubmit={run}><fieldset disabled={busy} style={{border:0,padding:0,margin:0}}>
 <div className="decnav">{!cycle&&['日期','星期','逐日股價'].map(m=><button type="button" key={m} aria-pressed={m===form.mode} onClick={()=>change({mode:m})}>{m}</button>)}
 {!cycle&&<button type="button" onClick={()=>change({start:'12-01',end:'12-31',hold:0})}>十二月整月</button>}
 {cycle&&<button type="button" onClick={()=>change({start:'01-01',end:'12-31'})}>完整年度</button>}</div>
 <div className="decfilters">
 <label>股票<select value={form.symbol} onChange={e=>change({symbol:e.target.value,adjusted:false})}>{companies.map(([s,n])=><option key={s} value={s}>{s} {n}</option>)}{!cycle&&<option value="all">8 檔等權</option>}{loaded&&<option value="loaded">工作台 · {loaded.symbol}</option>}{Object.keys(extra).map(s=><option value={'csv:'+s} key={s}>匯入 · {s}</option>)}</select></label>
 {num('from','起始年',1990,2100)}{num('to',cycle?'結束年':'最後買入年',1990,2100)}
 {cycle?num('threshold','反轉門檻 %',1,90):num('hold','保留驗證年數',0,30)}
 {cycle&&<>{num('length','STFT 窗長（日）',60,1024)}{num('hop','時頻步長（日）',1,30)}{num('target','Hilbert 中心週期（日）',10,1500)}{num('lag','ACF 最大延遲（日）',10,2000)}</>}
 {md('start',cycle?'起始月日':'每年起始')}{md('end',cycle?'結束月日':'每年結束')}
 {!cycle&&<label>排序<select value={form.metric} onChange={e=>change({metric:e.target.value})}><option value="win">年度勝率</option><option value="tradeWin">每筆勝率</option><option value="mean">平均報酬</option></select></label>}
 <button type="submit" aria-pressed="true">{busy?'計算中…':cycle?'分析週期':'執行盤查'}</button></div>
 {form.symbol!=='loaded'&&!form.symbol.startsWith('csv:')&&<label><input style={{width:18}} type="checkbox" checked={form.adjusted} onChange={e=>change({adjusted:e.target.checked})}/> 使用資料中心還原價</label>}
 {!cycle&&!form.adjusted&&form.start==='12-01'&&form.end==='12-31'&&<label><input style={{width:18}} type="checkbox" checked={!!form.income} onChange={e=>change({income:e.target.checked})}/> 台積電內建十二月現金股息（2019–25）</label>}
 </fieldset></form>
 <p>{cycle?'六種方法同步計算。窗長最多為樣本長度，時頻圖最多 320 個時間點，必要時自動調大步長。建議多年還原價。':'每年最多六個月份，結束月較早時跨年。日期買入遇休市順延、賣出提前；星期模式每次買進後遇指定星期平倉，不重疊，期末未配對不計。'} 工作台與匯入沿用所載價格；原始價可能受除權息或分割影響。</p>
 {error&&<p role="alert">{error}</p>}{r&&r.revision!==revision&&<p>行情已更新，請重新計算。</p>}</section>
 {cycle&&r&&<Cycles r={r} Trace={Trace} Grid={Grid}><Fourier r={r}/></Cycles>}
 {!cycle&&r&&<section className="card"><h2>{r.label} · {form.start} 至 {form.end}</h2>
 <p>排除資料不完整年度：{r.missing.join('、')||'無'}。只採共同可交易日，等權組合每筆重新分配。開盤進出，雙邊手續費 0.1425%、滑價 0.05%、賣出稅 0.3%，不計最低手續費。</p>
 {form.mode==='逐日股價'?<Daily periods={r.periods} symbol={form.symbol}/>:<>
 <p>排名至 {form.to-form.hold} 年，僅保留至少 75% 排名年度有交易的組合。年度內複利，空手年計零，年度勝率以正報酬年占比計算。大量比較可能過度擬合。</p>
 {!current?<p>無達標組合，請放寬區間。</p>:<>
 <div className="decrow"><p>選取組合<strong>{current.label}</strong></p><p>排名年度勝率<strong>{pct(current.win)}</strong></p><p>驗證年度勝率<strong>{pct(detail.test?.win)}</strong>{detail.test&&detail.test.n+' 年 · 平均 '+pct(detail.test.mean)}</p></div>
 <button onClick={()=>exportRows([rankCols,...r.out.map(fields)])}>匯出全部 {r.out.length} 組 CSV</button>
 <Grid cols={rankCols} rows={r.out.slice(0,100).map((x,i)=>[<button aria-pressed={idx===i} onClick={()=>pick(i)}>{x.label}</button>,...fields(x).slice(1)])}/>
 <h2>逐年明細 · {current.label}</h2>
 <Grid cols={['買入年','用途','報酬','筆數','實際買入 ／ 賣出']} rows={detail.history.map(h=>[h.y,h.y>form.to-form.hold?'驗證':'排名',pct(h.r),h.trades.length,<details><summary>查看交易</summary>{h.trades.map(t=><div key={t.start}>{t.start} ／ {t.end}　{pct(t.ret)}</div>)}</details>])}/></>}
 </>}</section>}</div>
}
function Daily({periods,symbol}){
 const cols=['交易日','星期',...(symbol==='all'?companies.map(c=>c[0]):[symbol+' 開盤','最高','最低','收盤','成交股數'])]
 const rows=periods.flatMap(p=>p.list.map(x=>[x.date,'一二三四五六日'[x.w],...x.prices,...x.ohlcv]))
 return <><button onClick={()=>exportRows([cols,...rows])}>匯出每日開盤價</button><Grid cols={cols} rows={rows}/></>
}
