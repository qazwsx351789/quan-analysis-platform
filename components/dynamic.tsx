import {useEffect,useRef,useState} from 'react'
import {defaults,walk,optimize} from '../lib/walk.mjs'
import {companies} from '../lib/seasonal'
import {market,useMarket} from '../Market'
import {Grid,exportRows} from './explore'
const label={U:'多頭 · 趨勢',R:'盤整 · 週期',D:'空頭 · 空手'}
const pct=v=>v==null?'—':(100*v).toFixed(2)+'%'
const num=v=>v==null?'—':v.toFixed(2)
export default function Dynamic({loaded}){
 const revision=useMarket(),token=useRef(0)
 const [c,set]=useState({...defaults,wfo:false,from:2015,to:2025,penalty:1,start:'2015-01-01',end:'2025-12-31',symbol:'2330',adj:false})
 const [result,show]=useState(null),[error,err]=useState(''),[progress,wait]=useState(null)
 useEffect(()=>()=>{token.current++},[])
 const extra=window.extraBars||{},id=c.symbol,custom=id==='loaded'||id.startsWith('csv:')
 const change=o=>{set({...c,...o});show(null);err('')}
 const input=(k,label,type='number')=><label>{label}<input required type={type} step={type==='date'?1:'any'} value={c[k]} onChange={e=>change({[k]:type==='date'||!e.target.value?e.target.value:+e.target.value})}/></label>
 const select=(k,label,values)=><label>{label}<select value={c[k]} onChange={e=>change({[k]:+e.target.value})}>{values.map(v=><option key={v}>{v}</option>)}</select></label>
 async function run(e){
  e.preventDefault();show(null);err('');wait(0)
  const key=++token.current
  try{
   const data=id==='loaded'?loaded?.rows:custom?extra[id.slice(4)]:c.adj?market[id]?.PriceAdj?.rows:window.snapshots['/data/seasonal/'+id+'.json']?.rows
   if(!data?.length)throw Error('找不到行情，請在資料中心同步或從工作台匯入。')
   const r=await (c.wfo?optimize:walk)(data,c,x=>prompt('ql.native.v1',JSON.stringify(x)),async v=>{
    wait(Math.floor(v*100));await new Promise(done=>setTimeout(done,0))
    if(key!==token.current)throw Error('已取消')
   })
   show({...r,revision})
  }catch(ex){if(key===token.current)err(ex.message)}
  finally{if(key===token.current)wait(null)}
 }
 return <div className="dec"><section className="card"><h2>雙引擎 · 個股趨勢與週期切換</h2>
 <p>每次只取當時已收盤的資料。用回測開始前的日線暖機，訊號最快於下一交易日開盤執行。</p>
 <form onSubmit={run}><fieldset disabled={progress!=null} style={{border:0,padding:0,margin:0}}>
 <div className="decnav">{['固定參數','滾動最佳化'].map((name,i)=><button type="button" key={name} aria-pressed={c.wfo===!!i} onClick={()=>change({wfo:!!i})}>{name}</button>)}</div>
 {c.wfo&&<p>逐年用前五個曆年選參數。前 252 日暖機，剩餘期間以扣費累積報酬 − 回撤權重 × 最大回撤幅度評分，同分取先列者。每年需至少 200 筆、首日不晚於 1/15、末日不早於 12/15。驗證年可未結束。</p>}
 <div className="decfilters">
 <label>股票<select value={id} onChange={e=>change({symbol:e.target.value,adj:false})}>{companies.map(([s,n])=><option key={s} value={s}>{s} {n}</option>)}{loaded&&<option value="loaded">工作台 · {loaded.symbol}</option>}{Object.keys(extra).map(s=><option key={s} value={'csv:'+s}>匯入 · {s}</option>)}</select></label>
 <label>價格<select disabled={custom} value={+c.adj} onChange={e=>change({adj:!!+e.target.value})}><option value="0">{custom?'沿用來源':'原始價格'}</option><option value="1">還原價格</option></select></label>
 {c.wfo?<>{input('from','驗證起年')}{input('to','驗證迄年')}{select('penalty','回撤權重',[1,0,2])}{select('step','每幾個交易日決策',[1,5,10])}</>:<>{input('start','起日','date')}{input('end','迄日','date')}
 {select('look','回看交易日',[180,252,504])}{select('step','每幾個交易日決策',[1,5,10])}
 {input('fast','短均線（日）')}{input('slow','長均線（日）')}
 {input('gate','進場自相關下限 0–1')}{input('bear','偏空機率上限 (0,1]')}</>}
 {input('cap','本金 NT$')}{input('fee','單邊手續費 %')}{input('tax','賣出稅 %')}{input('slip','單邊滑價 %')}
 </div><div className="decnav"><button type="submit" aria-pressed="true">{progress==null?'執行逐步回測':'計算中 '+progress+'%'}</button></div>
 </fieldset></form>
 {progress!=null&&<button onClick={()=>{token.current++;wait(null)}}>取消</button>}
 {error&&<p role="alert">{error}</p>}
 {c.wfo&&<p>16 組：回看 252／180 日 × 均線 40/120 或 20/80 × 自相關下限 0.10／0.05 × 偏空退出上限 0.55／0.70。固定對照取各項第一組。每年首日重啟兩組模型與決策日程，沿用前一日以前的 252 筆行情；持股和現金跨年延續。測試年內不重新選參數。反覆挑選設定仍可能過度擬合。</p>}
 <p>收盤與短均線皆高於長均線，且長均線高於 20 個交易日前：多頭持股。三項皆反向：空頭空手。其餘為盤整，跟隨持續運算的純週期目標。偏空上限只適用於週期引擎。</p>
 <details><summary>六項分析如何決策？</summary>
 <p>扣除回看窗內對數價格的線性趨勢。候選週期 T=N/k，從 12 日到 N/4 日。FFT 全窗、STFT 末半窗、單側 Morlet 小波三項功率各除以其最大值，加上 max(0, 自相關)，取四項平均分數最高者。分數不是勝率。</p>
 <p>以主頻 ±25% 的正頻率重建 Hilbert 末端相位。三狀態 HMM 每 20 日重估，期間只往前更新；偏空指平均報酬最低的狀態，不一定為負。</p>
 <p>純週期決策日：分數 ≥ 0.50、自相關達下限、相位為負、偏空機率低於上限才進場。相位非負或無效、分數低於 0.30、自相關為負、偏空達上限或模型失效即退出。其餘維持原目標。</p></details>
 <p>假設開盤能按股成交，手續費每單至少 20 元。期末按收盤估值，不強制賣出。原價未補股利、分割；還原價與修訂資料可能含事後調整。嚴格驗證請匯入當時可得行情。歷史模擬不代表未來。</p>
 </section>{result&&(result.revision!==revision?<p>行情已更新，請重跑。</p>:result.folds?<Rolling r={result}/>:<Report r={result}/>)}</div>
}
function Report({r}){
 const {strategy:a,cycle:c,benchmark:b,frames}=r,f=frames.at(-1)
 const cols=['回看起日','HMM 重估','訊號日','狀態','收盤','短均','長均','前20日長均','純週期目標','週期（日）','FFT','STFT','小波','自相關','分數','相位 rad','偏空','目標']
 const data=frames.map(x=>[x.first,x.fitDate,x.date,label[x.mode],num(x.close),num(x.fast),num(x.slow),num(x.prior),x.cycle?1:0,num(x.T),num(x.F),num(x.S),num(x.W),num(x.rho),num(x.score),num(x.phase),pct(x.bear),x.target?'持股':'空手'])
 const headers=['訊號日','成交日','訊號狀態','買賣','成交價','股數','手續費及稅','淨損益']
 const trades=a.trades.map(t=>[t.signal,t.date,label[t.mode],t.buy?'買':'賣',num(t.price),t.qty,num(t.charges),num(t.pnl)])
 const values=[...a.curve,...c.curve,...b.curve].map(x=>x.value/r.cap-1),min=Math.min(0,...values),max=Math.max(0,...values)
 const y=v=>145-135*(v-min)/(max-min||1)
 return <><section className="card"><h2>{a.curve[0].date} — {r.asOf}</h2>
 {r.delayed>0&&<p>暖機不足，開始日已順延 {r.delayed} 個交易日。</p>}
 <Grid cols={['組合','累積報酬','最大回撤','已平倉','勝率','持股日占比','期末股數','手續費及稅']} rows={[a,c,b].map((v,i)=>[['雙引擎','純週期','買進持有'][i],pct(v.ret),pct(v.dd),v.closed,pct(v.win),pct(v.exposure),v.shares,num(v.fees)])}/>
 <p>累積報酬 · <b style={{color:'#15745c'}}>雙引擎</b> ／ <b style={{color:'#6654cd'}}>純週期</b> ／ <b style={{color:'#96642b'}}>買進持有</b>　範圍 {pct(min)} 至 {pct(max)}</p>
 <svg viewBox="0 0 840 155" style={{width:'100%'}}><path stroke="#ccc" d={'M0 '+y(0)+'H840'}/>{[b,c,a].map((v,j)=><polyline key={j} stroke={['#96642b','#6654cd','#15745c'][j]} strokeWidth="1.8" fill="none" points={v.curve.map((x,i)=>[840*i/(v.curve.length-1),y(x.value/r.cap-1)].join(',')).join(' ')}/>)}</svg>
 <p>最近決策 {f.date} · {label[f.mode]} · 主週期 {num(f.T)} 日 · 偏空 {pct(f.bear)} · 下次開盤目標：{f.target?'持股':'空手'}。僅模擬，不連動下單。</p>
 <Grid cols={['年度（含首尾部分年度）','雙引擎','純週期','買進持有']} rows={a.years.map((x,i)=>[x.year,pct(x.ret),pct(c.years[i].ret),pct(b.years[i].ret)])}/></section>
 {[[headers,trades,'雙引擎成交紀錄'],[headers,c.trades.map(t=>[t.signal,t.date,label[t.mode],t.buy?'買':'賣',num(t.price),t.qty,num(t.charges),num(t.pnl)]),'純週期成交紀錄'],[cols,data,'決策紀錄']].map(([h,d,name])=><section key={name} className="card"><div className="decrow"><h2>{name} · 最近 30 筆</h2><button onClick={()=>exportRows([h,...d])}>匯出全部 CSV</button></div>{d.length?<Grid cols={h} rows={d.slice(-30).reverse()}/>:<p>沒有紀錄</p>}</section>)}</>
}
function Rolling({r}){
 const {strategy:a,fixed:b,benchmark:h,folds}=r
 const cols=['驗證年','訓練起','計分起','訓練迄','驗證起','驗證迄','回看','短均','長均','自相關','偏空','訓練報酬','訓練回撤','訓練分數','樣本外','固定','持有']
 const rows=folds.map(({year,first,scored,last,start,end,params:p,ret,dd,score},i)=>[year,first,scored,last,start,end,p.look,p.fast,p.slow,p.gate,p.bear,pct(ret),pct(dd),pct(score),pct(a.years[i].ret),pct(b.years[i].ret),pct(h.years[i].ret)])
 const trades=a.trades.map(t=>[t.signal,t.date,label[t.mode],t.buy?'買':'賣',num(t.price),t.qty,num(t.charges),num(t.pnl)])
 return <><section className="card"><h2>樣本外驗證 · {folds[0].start} — {folds.at(-1).end}</h2>
 {!!r.skipped.length&&<p>資料不足，已略過：{r.skipped.join('、')}</p>}
 <Grid cols={['組合','累積報酬','最大回撤','已平倉','勝率','持股日占比','期末股數','手續費及稅']} rows={[a,b,h].map((v,i)=>[['滾動最佳化','固定雙引擎','買進持有'][i],pct(v.ret),pct(v.dd),v.closed,pct(v.win),pct(v.exposure),v.shares,num(v.fees)])}/>
 <Grid cols={['年度','滾動','固定','持有','回看','均線','自相關','偏空上限']} rows={rows.map(x=>[x[0],...x.slice(-3),x[6],x[7]+' / '+x[8],x[9],x[10]])}/>
 </section>{[[cols,rows,'年度訓練與驗證'],[['訊號日','成交日','狀態','方向','成交價','股數','費稅','淨損益'],trades,'滾動成交紀錄']].map(([head,data,title])=><section key={title} className="card"><div className="decrow"><h2>{title}</h2><button onClick={()=>exportRows([head,...data])}>匯出 CSV</button></div><Grid cols={head} rows={data}/></section>)}</>
}
