import BatchBoard from '../BatchBoard';
import {getLeaders,pool,runBatch} from '../batch.mjs';
const usStarsKey='quant-us-stars-v1';
function readUSStars(){
 try{
  const ids=JSON.parse(localStorage.getItem(usStarsKey)||'[]');
  return Array.isArray(ids)?ids.filter(id=>typeof id==='string'&&/^[A-Z]{1,6}(-[A-Z])?$/.test(id)):[];
 }catch{return []}
}
import TaiwanDirectory from '../TaiwanDirectory';
import {readList,readStars,toggleStar,starsKey,builtin} from '../tw-directory.mjs';
import {asOf,members} from '../sp500.mjs';
import {sectors,searchMembers,tickers,ticker,usDefaults,usWindow,loadUS} from '../us-market.mjs';
import {bridge,useMarket} from '../Market';
'use client';
import {useEffect,useState} from 'react';
import {Activity,ArrowDownToLine,ArrowUpRight,BarChart3,BookOpen,ChevronRight,Database,FlaskConical,Play,Settings2,Upload,Check,Loader2} from 'lucide-react';
import {ResponsiveContainer,AreaChart,Area,Line,XAxis,YAxis,CartesianGrid,Tooltip,ComposedChart} from 'recharts';
import {strategies,defaults,backtest,validateBars,type Bar,type Config} from '../lib/engine';
import Dynamic from '../components/dynamic';
import Explore from '../components/explore';
import SeasonalPanel from '../components/seasonal-panel';
import {parameterHelp} from '../lib/seasonal';
type Result=ReturnType<typeof backtest>;
const initial:Config={start:'2023-01-01',end:'2025-12-31',capital:1000000,fee:0.1425,tax:0.3,slippage:0.05,minFee:20,lot:1,allocation:100};
const pct=(x:number|null)=>x===null?'—':(x*100).toFixed(2)+'%';
const twMoney=(x:number)=>new Intl.NumberFormat('zh-TW',{maximumFractionDigits:0}).format(x);
function download(name:string,text:string,type='text/csv;charset=utf-8'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function IndexPicker({onPick,busy}){
 const [text,setText]=useState(''),[sector,setSector]=useState('');
 const matches=searchMembers(text,sector);
 return <details style={{margin:'12px 0'}}>
  <summary>S&amp;P 500 成分股 · {members.length} 檔</summary>
  <label>搜尋成分股<input type="search" value={text} placeholder="股票代號或英文公司名" onChange={e=>setText(e.target.value)}/></label>
  <label>產業<select value={sector} onChange={e=>setSector(e.target.value)}>
   <option value="">全部產業</option>{sectors.map(x=><option key={x} value={x}>{x}</option>)}
  </select></label>
  <p className="strategyhelp" aria-live="polite">{matches.length} 檔符合 · {asOf} 名單</p>
  {matches.length?<div style={{maxHeight:230,overflowY:'auto',border:'1px solid #dde6e2',borderRadius:8}} key={sector+':'+text}>
   {matches.map(([symbol,name,group])=><button key={symbol} type="button" disabled={busy} onClick={()=>onPick(symbol)}
    style={{display:'block',textAlign:'left',width:'100%',padding:'8px',background:'transparent',color:'inherit',border:0,borderBottom:'1px solid #e6eee9'}}>
    <strong>{symbol}</strong> · {group}<br/><small>{name}</small></button>)}
  </div>:<button type="button" className="secondary" onClick={()=>{setText('');setSector('')}}>清除搜尋與產業篩選</button>}
  <p className="strategyhelp">點選後按「載入行情」。這是固定名單，未重建歷史成分股。</p>
 </details>
}
export default function Home({us=false}={}){
 const [mode,setMode]=useState('batch');
 const [batch,setBatch]=useState<any>(null);
 const [running,setRunning]=useState<any>(null);
 const [cache]=useState(()=>new Map());
 const historyKey=us?'quant-us-runs':'quant-runs';
 
 const money=us?(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:2}):twMoney;
 const [directory,setDirectory]=useState(()=>us?builtin:readList());
 const [stars,setStars]=useState(()=>us?readUSStars():readStars());
 const [starError,setStarError]=useState('');
 const names=us?tickers:Object.fromEntries(directory.rows.map(([id,name])=>[id,name]));
 function toggle(id){
  const next=toggleStar(stars,id);setStars(next);
  try{localStorage.setItem(us?usStarsKey:starsKey,JSON.stringify(next));setStarError('')}
  catch{setStarError('無法儲存自選股，變更僅供本次使用。')}
 }
 const revision=useMarket();
 const [tab,setTab]=useState(us?'工作台':'台股清單'),[symbol,setSymbol]=useState(us?'AAPL':'2330'),[cfg,setCfg]=useState<Config>(us?{...initial,...usDefaults,...usWindow(3)}:initial),[id,setId]=useState('sma'),[params,setParams]=useState(defaults('sma')),[rows,setRows]=useState<Bar[]>([]),[meta,setMeta]=useState<any>(null),[result,setResult]=useState<Result|null>(null),[benchmark,setBenchmark]=useState<Result|null>(null),[ranking,setRanking]=useState<Result[]>([]),[busy,setBusy]=useState(''),[error,setError]=useState(''),[token,setToken]=useState(''),[adjusted,setAdjusted]=useState(us),[group,setGroup]=useState('全部'),[query,setQuery]=useState(''),[lowerTab,setLowerTab]=useState('交易紀錄'),[page,setPage]=useState(0),[saved,setSaved]=useState<any[]>([]),[runMeta,setRunMeta]=useState<any>(null);
 const denom=id=>us?'USD':/^00/.test(id)&&names[id]?.endsWith('R')?'CNY':/^00/.test(id)&&names[id]?.endsWith('U')?'USD':'TWD';
 const currency=denom(symbol),unit=currency==='TWD'?'NT$':currency;
 const resultCurrency=denom(runMeta?.symbol),resultUnit=resultCurrency==='TWD'?'NT$':resultCurrency;
 const strategy=strategies.find(s=>s.id===id)!;
 useEffect(()=>{try{setSaved(JSON.parse(localStorage.getItem(historyKey)||'[]'));}catch{}if(us||running||batch||meta||symbol!=='2330'||!window.snapshots?.['/data/2330.json'])return;fetch('/data/2330.json').then(r=>r.json()).then((data:any)=>{const bars=validateBars(data.rows);setRows(bars);setMeta(data);const r=backtest(bars,'sma',defaults('sma'),initial);setResult(r);setBenchmark(backtest(bars,'buyhold',{},initial));setRunMeta({...data,symbol:'2330'});}).catch(()=>setError('初始資料無法載入，請按載入行情。'));},[revision]);
 const choose=(next:string)=>{setId(next);setParams(defaults(next));};
 async function load(){setBatch(null);setBusy('行情載入中');setError('');try{if(us){
 const data=await loadUS(bridge,symbol,cfg.start,cfg.end,adjusted,validateBars);
 setRows(data.rows);setMeta(data);setResult(null);setBenchmark(null);setRanking([]);return;
 }const r=await fetch('/api/prices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({symbol,start:cfg.start,end:cfg.end,token,adjusted})}),data:any=await r.json();if(!r.ok)throw Error(data.error);setRows(data.rows);setMeta({...data,symbol});setResult(null);setBenchmark(null);setRanking([]);}catch(e){setError((e as Error).message);}finally{setBusy('');}}
 function check(){if(!meta||!rows.length)throw Error('請先載入行情');if(!!meta.adjusted!==adjusted)throw Error('價格模式已變更，請重新載入行情');if(meta.symbol!==symbol)throw Error('股票代號已變更，請先載入行情');if(cfg.start<rows[0].date||cfg.end>rows.at(-1)!.date){if(cfg.start<rows[0].date||Date.parse(cfg.end)-Date.parse(rows.at(-1)!.date)>7*86400000)throw Error('已載入資料未涵蓋所選區間，請重新載入行情或縮短期間。');}if(rows.some((r,i)=>i&&r.date>=cfg.start&&r.date<=cfg.end&&Math.abs(r.close/rows[i-1].close-1)>.35)&&!meta.adjusted)throw Error('原始價格有超過 35% 的跳動，可能涉及分割／減資。請改用已還原資料，避免錯誤報酬。');}
 function showStock(row,scroll=true){
  const {quotes,result:r,benchmark:hold,symbol:code}=row;
  setSymbol(code);setRows(quotes.rows);setMeta(quotes);setResult(r);setBenchmark(hold);
  setRunMeta({...quotes,rows:undefined});setRanking([]);setPage(0);setLowerTab('交易紀錄');setError('');
  if(scroll)requestAnimationFrame(()=>document.getElementById(us?'us-detail':'tw-detail')?.scrollIntoView({block:'start'}));
 }
 async function runHundred(){
  const stop={cancelled:false};
  setRunning(stop);setBusy('準備自選股與成交金額名單');setError('');setBatch(null);
  setResult(null);setBenchmark(null);setRanking([]);
  try{
   if(!cfg.start||!cfg.end||cfg.start>=cfg.end||cfg.capital<=0||cfg.allocation<=0||cfg.allocation>100||[cfg.tax,cfg.fee,cfg.slippage,cfg.minFee].some(v=>v<0))throw Error('請確認日期、資金與費率');
   for(const q of strategy.params){
    const v=params[q.key];
    if(!Number.isFinite(v)||v<q.min||v>q.max||((q.step??1)===1&&!Number.isInteger(v)))throw Error(q.label+' 超出允許範圍');
   }
   if((['sma','ema','triple','macd','dual'].includes(id)&&params.n>=params.m)||(id==='triple'&&params.m>=params.l))throw Error('請依短、中、長設定遞增的週期');
   const valid=us?members.map(r=>r[0]):directory.rows.filter(r=>r[3]==='普通股').map(r=>r[0]);
   const eligible=us?valid:directory.rows.map(r=>r[0]);
   const mine=pool(stars,[],eligible,us);
   const source=mine.length===100?null:await getLeaders(us,valid,bridge);
   if(stop.cancelled)return;
   const items=pool(stars,(source?.codes||[]).filter(x=>valid.includes(x)),eligible,us)
    .map(x=>({...x,name:names[x.symbol]||x.symbol}));
   if(!items.length)throw Error('目前沒有可回測的股票');
   const keyFor=code=>[code,cfg.start,cfg.end,adjusted,new Date().toISOString().slice(0,10)].join(':');
   const load=async code=>{
    const key=keyFor(code);
    if(cache.has(key))return cache.get(key);
    let quotes;
    if(us)quotes=await loadUS(bridge,code,cfg.start,cfg.end,adjusted,validateBars);
    else{
     const r=await fetch('/api/prices',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({symbol:code,start:cfg.start,end:cfg.end,token,adjusted})});
     const d=await r.json();
     if(!r.ok)throw Error(d.error);
     quotes={...d,symbol:code};
    }
    if(cache.size>=120)cache.delete(cache.keys().next().value);
    cache.set(key,quotes);return quotes;
   };
   const stats=await runBatch({items,load,delay:items.every(x=>cache.has(keyFor(x.symbol)))?10:500,engine:backtest,id,params,cfg,adjusted,stop,
    progress:({passed,failed})=>setBusy('股票回測 '+(passed+failed)+' / '+items.length+' · 失敗 '+failed)});
   setBatch({...stats,source,items,us,cfg,title:strategy.name,adjusted});
   if(stats.ranked.length)showStock(stats.ranked[0],false);
  }catch(e){setError((e as Error).message)}
  finally{setBusy('');setRunning(null)}
 }
 function run(all=false){if(!all&&mode==='batch'){void runHundred();return}setBatch(null);setError('');setBusy(all?'比較 30 種策略':'回測中');setTimeout(()=>{try{check();const r=backtest(rows,id,params,cfg);setResult(r);setBenchmark(backtest(rows,'buyhold',{},cfg));setRunMeta({...meta,rows:undefined});setPage(0);if(all){setRanking(strategies.map(s=>backtest(rows,s.id,s.id===id?params:defaults(s.id),cfg)).sort((a,b)=>b.return-a.return));setLowerTab('策略比較');}else setRanking([]);}catch(e){setError((e as Error).message);}finally{setBusy('');}},30);}
 function save(){if(!result)return;const next=[{date:new Date().toISOString(),symbol:runMeta.symbol,id:result.id,params:result.params,cfg:result.cfg,net:result.net,ret:result.return,currency:resultCurrency,adjusted:runMeta.adjusted,source:runMeta.source},...saved].slice(0,30);setSaved(next);localStorage.setItem(historyKey,JSON.stringify(next));}
 async function upload(file:File|undefined){if(!file||running)return;setBatch(null);setMode('single');setError('');try{if(us&&ticker(symbol)!==symbol)throw Error('請確認美股代號');const text=await file.text(),lines=text.replace(/^\ufeff/,'').trim().split(/\r?\n/),head=lines.shift()!.toLowerCase().split(',').map(x=>x.trim()),keys=['date','open','high','low','close','volume'];if(keys.some(k=>!head.includes(k)))throw Error('CSV 必須包含 date,open,high,low,close,volume');const data=validateBars(lines.map(line=>{const a=line.split(',');return Object.fromEntries(keys.map(k=>[k,k==='date'?a[head.indexOf(k)]?.trim():Number(a[head.indexOf(k)])])) as Bar;}));setRows(data);setMeta({symbol,source:'CSV / '+file.name,fetchedAt:new Date().toISOString(),adjusted});setResult(null);setRanking([]);setCfg({...cfg,start:data[0].date,end:data.at(-1)!.date});}catch(e){setError((e as Error).message);}}
 const data=result?.curve.map((r,i)=>({...r,benchmark:benchmark?.curve[i]?.equity}));
 const dirty=result&&(JSON.stringify(cfg)!==JSON.stringify(result.cfg)||id!==result.id||JSON.stringify(params)!==JSON.stringify(result.params)||symbol!==runMeta?.symbol||adjusted!==!!runMeta?.adjusted);
 const field=(key:Exclude<keyof Config,'liquidate'>,label:string,step='1')=><label>{label}<input type="number" step={step} value={cfg[key]} onChange={e=>setCfg({...cfg,[key]:Number(e.target.value)})}/></label>;
 return <div className="shell"><aside className="sidebar"><div className="brand"><span className="brandmark"><Activity size={22}/></span><div>QUANT LAB<small>{us?'US EQUITIES':'TAIWAN EQUITIES'}</small></div></div><div className="navlabel">研究空間</div>{[{name:'台股清單',icon:Database},{name:'自訂盤查',icon:Settings2},{name:'多空週期',icon:Activity},{name:'動態週期',icon:Activity},{name:'年度區間',icon:Activity},{name:'工作台',icon:FlaskConical},{name:'策略庫',icon:BarChart3},{name:'研究紀錄',icon:BookOpen},{name:'資料與假設',icon:Database}].filter((_,i)=>!us||i>=5).map(t=><button key={t.name} aria-label={t.name} className={'nav '+(tab===t.name?'active':'')} onClick={()=>setTab(t.name)}><t.icon size={18}/>{t.name}{tab===t.name&&<span className="navdot"/>}</button>)}<div className="sidebarbottom"><span className="smallpill">{us?'美股 · USD':'Mac · 自動補抓'}</span><p>把投資想法，<br/>變成可以驗證的假設。</p><div className="user"><span>DL</span><div>我的量化研究室<small>私人研究空間</small></div></div></div></aside>
 <main><header><div>量化股票之旅 <ChevronRight size={14}/> <b>{tab}</b></div><span className="status"><i/> 年度比較 · 做多 / 空手</span></header><div className="content"><div className="heading"><div><div className="eyebrow">RESEARCH, BEFORE YOU INVEST.</div><h1>{tab==='台股清單'?'台股清單與自選股':tab==='自訂盤查'?'跨年買賣時點分析':tab==='動態週期'?'趨勢＋週期雙引擎':tab==='多空週期'?'傅立葉與多空週期':tab==='年度區間'?'逐年固定區間回測':tab==='工作台'?'策略回測工作台':tab==='策略庫'?'找到你的交易邏輯':tab==='研究紀錄'?'每次研究，都有跡可循':'透明的資料與計算'}</h1><p>{us?'輸入美股或 ETF 代號，載入美元日線後比較策略。':'選擇台灣股票，設定區間，用數據檢驗你的策略。'}</p></div><span className="outlinebadge"><FlaskConical size={16}/> 30 種策略，無限種假設</span></div>
 {!us&&starError&&<div className="alert" role="alert">{starError}</div>}
 {!us&&<div hidden={tab!=='台股清單'}><TaiwanDirectory directory={directory} setDirectory={setDirectory} stars={stars} toggle={toggle} disabled={!!busy} pick={id=>{setBatch(null);setMode('single');setSymbol(id);setTab('工作台');setError('');if(id!==symbol||meta?.symbol!==id){setRows([]);setMeta(null);setRanking([]);setResult(null);setBenchmark(null)}}}/></div>}

 {error&&<div className="alert" role="alert">{error}</div>}{busy&&<div className="loading" role="status"><Loader2 size={17} className="spin"/>{busy}…</div>}
 {tab==='動態週期'&&<Dynamic loaded={meta&&rows.length?{symbol:meta.symbol,rows}:null}/>}
 {(tab==='自訂盤查'||tab==='多空週期')&&<Explore key={tab} cycle={tab==='多空週期'} loaded={meta&&rows.length?{symbol:meta.symbol,rows}:null}/>}
 {tab==='年度區間'&&<SeasonalPanel token={token} adjusted={adjusted} imported={meta?{symbol:meta.symbol,rows,adjusted:!!meta.adjusted,source:meta.source}:undefined}/>}
 {tab==='工作台'&&<><div className="workspace"><fieldset disabled={!!running} className="card controls" style={{minWidth:0,margin:0}}><div className="sectiontitle"><span className="step">01</span><h2>設定你的實驗</h2><Settings2 size={17}/></div><label>回測範圍<select value={mode} onChange={e=>{setMode(e.target.value);setBatch(null)}}>
 <option value="batch">前 100 檔 · 自選股優先</option><option value="single">只跑指定股票</option></select></label>
 {mode==='batch'&&<p className="strategyhelp">自選 {stars.length} 檔，按加入順序取前 100 檔，不足用{us?' S&P 500 估計成交金額':'上市櫃普通股成交金額'}補滿。執行時自動載入，不必逐檔抓取。{!us&&'請確認自選 ETF 費率。'}</p>}
 <label>股票代號<div className="stockinput"><input aria-label="股票代號" disabled={!!busy} value={symbol} onChange={e=>{const v=e.target.value.trim();setSymbol(us?v.toUpperCase().replace('.','-'):v.toUpperCase())}} list={us?'us-stocks':'stocks'}/><span title={names[symbol]} style={{maxWidth:'48%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{names[symbol]||'自訂標的'}</span></div><datalist id={us?'us-stocks':'stocks'}>{(us?Object.keys(tickers):Array.from(new Set([...stars,...directory.rows.filter(([id,name])=>id.startsWith(symbol)||name.includes(symbol)).slice(0,40).map(r=>r[0])]))).map(s=><option key={s} value={s}>{names[s]}</option>)}</datalist></label>
 {!us&&<div className="chips"><button onClick={()=>setTab('台股清單')}>台股清單 · {directory.rows.length}</button>{Object.hasOwn(names,symbol)&&<button aria-pressed={stars.includes(symbol)} onClick={()=>toggle(symbol)}>{stars.includes(symbol)?'★ 已自選':'☆ 加入自選'}</button>}</div>}
 {us&&<><div className="chips">{/^[A-Z]{1,6}(-[A-Z])?$/.test(symbol)&&<button onClick={()=>toggle(symbol)}>{stars.includes(symbol)?'★ 移除自選':'☆ 加入自選'}</button>}</div>
 {stars.length>0&&<details><summary>美股自選 · {stars.length}</summary><div className="chips">{stars.map(code=><button key={code} onClick={()=>setSymbol(code)}>{code}</button>)}</div></details>}
 <IndexPicker onPick={setSymbol} busy={!!busy}/><div className="chips">{['NVDA','TSM','TSLA','SPY','QQQ'].map(code=><button key={code} disabled={!!busy} onClick={()=>setSymbol(code)}>{code}</button>)}</div>
 <label>美元日線 · Yahoo Finance<select disabled={!!busy} value={adjusted?'adj':'close'} onChange={e=>setAdjusted(e.target.value==='adj')}><option value="adj">還原價格</option><option value="close">供應商收盤價</option></select></label>
 <p className="strategyhelp">不含美東當天。佣金與賣出費率預設為零，請按帳戶條件調整。</p></>}
 <div className="twocol"><label>開始日期<input type="date" value={cfg.start} onChange={e=>setCfg({...cfg,start:e.target.value})}/></label><label>結束日期<input type="date" value={cfg.end} onChange={e=>setCfg({...cfg,end:e.target.value})}/></label></div><div className="chips">{us?[1,3,5].map(n=><button key={n} onClick={()=>setCfg({...cfg,...usWindow(n)})}>近 {n} 年</button>):[['近一年','2025-01-01','2025-12-31'],['三年','2023-01-01','2025-12-31'],['五年','2021-01-01','2025-12-31']].map(([label,start,end])=><button key={label} onClick={()=>setCfg({...cfg,start,end})}>{label==='近一年'?'2025 年':label}</button>)}</div><button className="secondary full" disabled={!!busy} onClick={load}><Database size={15}/>載入行情</button><div className="datahint">{meta?<><Check size={13}/>{meta.symbol} · {rows.length} 筆日線 · {meta.adjusted?'還原價格':us?'收盤價':'原始價格'}</>:'尚未載入行情'}</div>
 {!us&&/^00/.test(symbol)&&<p className="strategyhelp">ETF · {currency} 計價，請確認「交易成本與部位設定」中的賣出費率。切換標的不會自動改費率或換匯。</p>}
 {us&&meta&&rows.length>0&&<p className="strategyhelp">{rows.at(-1)?.date} · {meta.adjusted?'還原收盤':'收盤'} US$ {rows.at(-1)?.close.toFixed(2)}<br/>成交量 {rows.at(-1)?.volume.toLocaleString()} 股</p>}<hr/><label>回測策略<select value={id} onChange={e=>choose(e.target.value)}>{strategies.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><p className="strategyhelp">{strategy.description}</p><div className="twocol">{strategy.params.map(p=><label key={p.key}>{p.label}<input type="number" value={params[p.key]} min={p.min} max={p.max} step={p.step} onChange={e=>setParams({...params,[p.key]:Number(e.target.value)})}/><small className="param-help">{parameterHelp(id,p.key,p.label)} 預設 {p.value}；範圍 {p.min}–{p.max}。</small></label>)}</div><hr/>{field('capital','初始資金（'+currency+'）',us?'100':'10000')}<details><summary>交易成本與部位設定 <span>＋</span></summary><div className="twocol">{field('fee','手續費 %','0.0001')}{field('tax',us?'賣出費率 %':'賣出交易稅 %','0.0001')}{field('slippage','單邊滑價 %','0.01')}{field('minFee','最低手續費 '+unit,us?'0.01':'1')}{field('allocation','每次投入現金 %')}<label>交易單位<select value={cfg.lot} onChange={e=>setCfg({...cfg,lot:Number(e.target.value)})}><option value={1}>{us?'1 股':'1 股（零股近似）'}</option>{!us&&<option value={1000}>1,000 股（整張）</option>}</select></label></div>{!us&&<div className="chips"><button onClick={()=>setCfg({...cfg,tax:.3})}>股票稅 0.3%</button><button onClick={()=>setCfg({...cfg,tax:.1})}>一般 ETF 0.1%</button></div>}</details><button className="primary full" disabled={!!busy} onClick={()=>run()}><Play size={16} fill="currentColor"/>{mode==='batch'?'執行前 100 檔回測':'執行回測'}</button><button className="textbutton full" disabled={!!busy} onClick={()=>run(true)}>單檔比較 30 種策略 <ArrowUpRight size={15}/></button></fieldset>
 <div className="results" style={{minWidth:0}}>
 {running&&<div className="card padded" role="status"><strong>{busy}</strong><button className="secondary" onClick={()=>{running.cancelled=true;setBusy('正在停止，保留已完成結果')}}>停止批次回測</button></div>}
 {batch&&<BatchBoard batch={batch} onPick={showStock} active={runMeta?.symbol} disabled={!!busy}/>}
 <div className="resulthead" style={{scrollMarginTop:70}} id={us?'us-detail':'tw-detail'}><h2>實驗結果 {result&&runMeta?.symbol} <span>{result?strategies.find(s=>s.id===result.id)?.name:'等待回測'}</span></h2> {batch&&result&&<button className="secondary" onClick={()=>document.getElementById(us?'us-board':'tw-board')?.scrollIntoView({block:'start'})}>回到排名</button>}<button className="secondary" disabled={!result} onClick={save}><BookOpen size={14}/> 儲存紀錄</button></div>{dirty&&<div className="subtlealert">設定已變更。以下仍是上次結果，請重新執行回測。</div>}{result?<><div className="metrics"><div className="metric"><small>區間淨損益 <span>{resultCurrency}</span></small><strong className={result.net>=0?'positive':'negative'}>{result.net>=0?'+':''}{money(result.net)}</strong><span>期末資產 {resultUnit} {money(result.final)}</span></div><div className="metric"><small>策略報酬率</small><strong className={result.return>=0?'positive':'negative'}>{pct(result.return)}</strong><span>買入持有 {pct(benchmark?.return??null)}</span></div><div className="metric"><small>最大回撤</small><strong>{pct(result.maxDD)}</strong><span>資產高點至低點</span></div><div className="metric"><small>夏普比率</small><strong>{result.sharpe.toFixed(2)}</strong><span>日報酬年化 · 無風險利率 0%</span></div></div><section className="card chartcard"><div className="charthead"><div><h2>資產成長曲線</h2><p>{runMeta?.symbol} · {result.actualStart} — {result.actualEnd}</p></div><div className="legend"><span><i/>策略</span><span><i className="gray"/>買入持有</span></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={data} margin={{top:12,right:5,left:0,bottom:0}}><defs><linearGradient id={us?'us-fill':'tw-fill'} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0c8873" stopOpacity={.18}/><stop offset="100%" stopColor="#0c8873" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#e9eeeb" vertical={false}/><XAxis dataKey="date" minTickGap={70} tickFormatter={v=>v.slice(0,7)} tick={{fontSize:11,fill:'#8b9590'}} axisLine={false} tickLine={false}/><YAxis width={60} tickFormatter={v=>(v/10000).toFixed(0)+'萬'} domain={['auto','auto']} tick={{fontSize:11,fill:'#8b9590'}} axisLine={false} tickLine={false}/><Tooltip formatter={(v:any,name:any)=>[resultUnit+' '+money(Number(v)),name==='equity'?'策略':'買入持有']} contentStyle={{border:'1px solid #e5eae6',borderRadius:12}}/><Line dataKey="benchmark" stroke="#aeb8b1" strokeWidth={1.6} dot={false} strokeDasharray="5 4"/><Area type="linear" dataKey="equity" stroke="#0c8873" strokeWidth={2.3} fill={us?'url(#us-fill)':'url(#tw-fill)'}/></ComposedChart></ResponsiveContainer></div><div className="chartfoot"><span>實際交易日 {result.curve.length} 天</span><span>期初前資料 {result.warmup} 天</span><span>{runMeta?.adjusted?'還原價格近似回測':us?'收盤價 · 未另計股息':'原始價格 · 不含股息與公司行動'}</span></div></section><div className="statsrow"><div>年化報酬率<b>{pct(result.cagr)}</b></div><div>已平倉勝率<b>{pct(result.winRate)}</b></div><div>已平倉交易<b>{result.closed} 筆</b></div><div>{us?'手續費與賣出費用':'手續費＋交易稅'}<b>{resultUnit} {money(result.totalCosts)}</b></div><div>持倉時間<b>{pct(result.exposure)}</b></div></div><section className="card tablecard"><div className="tabletabs"><div>{['交易紀錄','策略比較','回撤分析'].map(t=><button key={t} className={lowerTab===t?'selected':''} onClick={()=>setLowerTab(t)}>{t}{t==='策略比較'&&ranking.length>0&&<span>30</span>}</button>)}</div><button className="export" onClick={()=>{if(lowerTab==='策略比較'&&ranking.length)download(us?'US-'+runMeta.symbol+'-strategies.csv':'strategy-comparison.csv','strategy,return,max_drawdown,sharpe,net_profit,parameters\n'+ranking.map(r=>[r.id,r.return,r.maxDD,r.sharpe,r.net,'"'+JSON.stringify(r.params).replaceAll('"','""')+'"'].join(',')).join('\n'));else download(us?'US-'+runMeta.symbol+'-trades.csv':'trades.csv','date,side,price,shares,fee,tax,realized_pnl,reason\n'+result.trades.map(t=>[t.date,t.side,t.price,t.shares,t.fee,t.tax,t.pnl??'',t.reason].join(',')).join('\n'));}}><ArrowDownToLine size={15}/>CSV</button></div>{lowerTab==='交易紀錄'&&<><div className="tablewrap"><table><thead><tr>{['交易日期','方向','成交價','股數','費用＋稅','已實現損益'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{result.trades.slice(page*8,page*8+8).map((t,i)=><tr key={i}><td>{t.date}</td><td><span className={'badge '+(t.side==='買入'?'buy':'sell')}>{t.side}</span></td><td>{t.price.toFixed(2)}</td><td>{money(t.shares)}</td><td>{money(t.fee+t.tax)}</td><td className={(t.pnl??0)>=0?'positive':'negative'}>{t.pnl===null?'—':money(t.pnl)}</td></tr>)}</tbody></table>{!result.trades.length&&<div className="empty">此區間沒有符合條件的交易。</div>}</div><div className="pagination"><span>共 {result.trades.length} 筆委託成交 · 期末未平倉 {money(result.openShares)} 股</span><div><button disabled={page===0} onClick={()=>setPage(page-1)}>上一頁</button><span>{page+1}</span><button disabled={(page+1)*8>=result.trades.length} onClick={()=>setPage(page+1)}>下一頁</button></div></div></>}{lowerTab==='策略比較'&&(ranking.length?<div className="tablewrap"><p className="caption">同一資料、期間與成本。已選策略使用自訂參數，其餘使用預設值；排序僅為樣本內結果。</p><table><thead><tr><th>策略</th><th>報酬</th><th>最大回撤</th><th>夏普</th><th>參數</th></tr></thead><tbody>{ranking.map((r,i)=><tr key={r.id} onClick={()=>{setResult(r);setId(r.id);setParams(r.params);setPage(0);}} className="clickable"><td><span className="rank">{i+1}</span>{strategies.find(s=>s.id===r.id)?.name}</td><td className={r.return>=0?'positive':'negative'}>{pct(r.return)}</td><td>{pct(r.maxDD)}</td><td>{r.sharpe.toFixed(2)}</td><td className="paramtext">{Object.entries(r.params).map(([k,v])=>k+'='+v).join(' · ')}</td></tr>)}</tbody></table></div>:<div className="empty">用相同條件，找出策略之間的差異。<button className="primary" onClick={()=>run(true)}>比較全部 30 種策略</button></div>)}{lowerTab==='回撤分析'&&<div className="drawdown"><ResponsiveContainer width="100%" height={220}><AreaChart data={data}><CartesianGrid vertical={false} stroke="#eee"/><XAxis dataKey="date" minTickGap={80} tickFormatter={v=>v.slice(0,7)}/><YAxis tickFormatter={v=>pct(v)} width={70}/><Tooltip formatter={(v:any)=>[pct(v),'回撤']}/><Area dataKey="drawdown" stroke="#b66a53" fill="#f5e5de"/></AreaChart></ResponsiveContainer></div>}</section><p className="footnote">期末持倉按收盤價評價，未強制平倉；未實現損益 {resultUnit} {money(result.unrealized)}。績效已含滑價，費稅欄僅計手續費與交易稅。歷史回測不保證未來表現。</p></>:<section className="card empty large"><FlaskConical size={40}/><h2>你的下一個假設，從這裡開始</h2><p>載入行情後，選擇策略並執行回測。</p></section>}</div></div></>}
 {tab==='策略庫'&&<><div className="filters"><input placeholder="搜尋策略名稱…" value={query} onChange={e=>setQuery(e.target.value)}/><div className="chips">{['全部','趨勢','動能','均值回歸','突破','量價'].map(g=><button className={group===g?'chosen':''} key={g} onClick={()=>setGroup(g)}>{g}</button>)}</div></div><div className="strategygrid">{strategies.filter(s=>(group==='全部'||s.group===group)&&s.name.toLowerCase().includes(query.toLowerCase())).map((s,i)=><article className="card strategycard" key={s.id}><div><span className="strategyicon"><Activity size={20}/></span><span className="smallpill">{s.group}</span></div><small>STRATEGY {String(strategies.indexOf(s)+1).padStart(2,'0')}</small><h2>{s.name}</h2><p>{s.description}</p><div className="paramtags">{s.params.map(p=><span key={p.key}>{p.label} {p.value} · {parameterHelp(s.id,p.key,p.label)} 範圍 {p.min}–{p.max}</span>)}</div><button onClick={()=>{choose(s.id);setMode('batch');setTab('工作台');}}>使用這個策略 <ArrowUpRight size={17}/></button></article>)}</div></>}
 {tab==='研究紀錄'&&<section className="card"><div className="sectiontitle"><BookOpen size={20}/><h2>已儲存的實驗</h2><span>僅存於此瀏覽器</span></div>{!saved.length?<div className="empty">在工作台完成回測後，按「儲存紀錄」。</div>:<div className="tablewrap"><table><thead><tr><th>儲存時間</th><th>股票 / 策略</th><th>區間</th><th>報酬</th><th>操作</th></tr></thead><tbody>{saved.map((s,i)=><tr key={i}><td>{s.date.slice(0,10)}</td><td>{s.symbol} / {strategies.find(x=>x.id===s.id)?.name}</td><td>{s.cfg.start} — {s.cfg.end}</td><td>{pct(s.ret)}</td><td><button onClick={()=>{setMode('single');setBatch(null);setSymbol(s.symbol);if(us)setAdjusted(s.adjusted??true);setId(s.id);setParams(s.params);setCfg(s.cfg);setTab('工作台');}}>還原設定</button></td></tr>)}</tbody></table></div>}<div className="padded"><button className="secondary" onClick={()=>download(us?'us-history.json':'research-history.json',JSON.stringify(saved,null,2),'application/json')}>匯出研究紀錄 JSON</button></div></section>}
 {tab==='資料與假設'&&<div className="infogrid"><section className="card padded"><Database size={26} className="positive"/><h2>資料來源</h2> {us?<><p>S&amp;P 500 名單採用 Wikipedia 貢獻者與 DataHub 的資料，依 CC BY-SA 4.0 授權，已翻譯產業與統一代號。Yahoo Finance 非官方日線，供個人研究。美東日期，略過今天。還原模式將開高低收同步乘以還原收盤價與收盤價之比，成交量依來源。實際股數與成交價可能不同。匯入前請先在工作台設定代號與價格模式。</p><p>{symbol} · {adjusted?'還原價格':'收盤價'} · USD</p></>:<><p>FinMind 日頻 OHLCV，支援輸入上市、上櫃股票與 ETF 代號；實際涵蓋範圍以供應商為準。每次查詢額外取期初前 1,500 個日曆天，供指標暖機。</p><label>FinMind Token（選填；僅保留於目前頁面記憶體）<input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} placeholder="免費額度不足或使用還原資料時填入"/></label><label>價格模式<select value={adjusted?'adj':'raw'} onChange={e=>setAdjusted(e.target.value==='adj')}><option value="raw">原始價格：不含除權息／分割處理</option><option value="adj">還原價格：需供應商授權</option></select></label><p className="note">還原資料 API 在本次驗證要求升級權限。原始模式不計現金股息、配股、分割、減資，長期結果可能偏差；偵測到大幅跳價會阻擋回測。還原模式使用合成還原價格近似，成交價與股數不代表當時真實成交。</p><a href="https://finmind.github.io/" target="_blank" rel="noreferrer">FinMind 文件 ↗</a></>}<hr/><h2>匯入你的日線資料</h2><p>CSV 標頭：date,open,high,low,close,volume。日期 YYYY-MM-DD，價格為數字，成交量以股為單位，不接受含千分位逗號的欄位。請先選股票代號及正確的價格模式。上傳資料只留在本頁記憶體。</p><label className="upload"><Upload size={19}/>選擇 CSV<input type="file" accept=".csv" onChange={e=>upload(e.target.files?.[0])}/></label><button className="textbutton" onClick={()=>download('ohlcv-template.csv','date,open,high,low,close,volume\n')}>下載空白 CSV 範本</button>{meta&&<div className="note">目前：{meta.source}<br/>{rows[0]?.date} — {rows.at(-1)?.date}<br/>擷取時間：{meta.fetchedAt}</div>}</section><section className="card padded methodology"><h2>回測規格 · Engine v1.0</h2><h3>01 / 成交時序</h3><p>t 日收盤訊號，t+1 日開盤執行。只做多、不放空、不槓桿、不加碼；買入使用設定的現金比例。無成交量或全日同價的日線保守跳過成交。未完整模擬漲跌停排隊與成交容量。</p><h3>02 / 成本與部位</h3><p>買賣皆收手續費與最低費用，僅賣出收交易稅。買價加滑價，賣價減滑價。{us?'美元計價，以整股交易，不含匯率或股息預扣。':'零股模式以日線開盤價近似零股成交，整張模式以 1,000 股為單位。'}買入持有基準使用相同資金、成本、部位比例與可成交條件。</p><h3>03 / 績效定義</h3><p>淨利＝期末現金＋持股收盤市值－初始資金。期末不強制平倉，勝率僅使用已平倉交易。最大回撤由每日資產與初始資金計算；年化報酬按實際日曆天數、夏普按每日報酬與 252 天換算，無風險利率設為 0。</p><h3>04 / 使用邊界</h3><p>這是單一標的技術策略研究工具，不提供基本面、配對交易或多資產配置回測。30 策略排名為樣本內比較，尚未提供樣本外、滾動驗證或參數最佳化。建議保留不同日期區間自行驗證，避免只挑歷史冠軍。</p><p>短資料、上市未滿指標週期會使前段無訊號；請檢查暖機天數。歷史稅制不會自動切換，可按研究期間自行設定。</p>{!us&&<a href="https://www.twse.com.tw/zh/about/company/guide.html" target="_blank" rel="noreferrer">證交所交易費稅說明 ↗</a>}</section></div>}
 <footer><span>QUANT LAB <b> / </b> 每一個策略，都值得被驗證。</span><span>以 {currency} 計價 · 研究工具，非下單系統</span></footer></div></main></div>
}

