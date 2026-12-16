import {createRoot} from 'react-dom/client';
import Home from './app/page';
import {validateBars} from './lib/engine';
const web=window.fetch.bind(window);
window.fetch=async(input,opts)=>{
 const path=String(input),files=(window as any).snapshots;
 if(files[path])return Response.json(files[path]);
 if(path!=='/api/prices')return web(input,opts);
 try{
 const {symbol,start,end,token,adjusted}=JSON.parse(String(opts?.body));
 if(!/^[0-9A-Za-z]{4,8}$/.test(symbol)||!start||!end||start>end)throw Error('請確認日期與代號');
 const snap=files['/data/seasonal/'+symbol+'.json'];
 if(!adjusted&&snap&&snap.rows[0].date<=start&&end<=snap.rows.at(-1).date)return Response.json({...snap,rows:snap.rows.filter(r=>r.date<=end)});
 const dataset=adjusted?'TaiwanStockPriceAdj':'TaiwanStockPrice';
 const q=new URLSearchParams({dataset,data_id:symbol,start_date:new Date(Date.parse(start)-1500*86400000).toISOString().slice(0,10),end_date:end});
 const resp=await web('https://api.finmindtrade.com/api/v4/data?'+q,{headers:token?{Authorization:'Bearer '+token}:{},signal:AbortSignal.timeout(25000)});
 const d=await resp.json();if(!resp.ok||d.status!==200)throw Error('行情服務無法使用，請確認權限或匯入 CSV');
 const rows=validateBars(d.data.filter(x=>x.open>0&&x.close>0).map(x=>({date:x.date,open:x.open,high:x.max,low:x.min,close:x.close,volume:x.Trading_Volume})));
 return Response.json({rows,source:'FinMind / '+dataset,adjusted,fetchedAt:new Date().toISOString()});
 }catch{return Response.json({error:'無法取得線上行情，請確認網路、跨來源限制與資料權限，或匯入 CSV。'},{status:400})}
};
import {useState} from 'react';
import {ChartCandlestick, BookOpen} from 'lucide-react';
import lens from './FinLens.html';
import Screen from './Screen';

function Studio(){
 const [tab,select]=useState('scan');
 const finance=tab==='lens';
 const [opened,setOpened]=useState(false);
 return <>
  <style>{`
   .studio-bar{display:flex;align-items:center;justify-content:center;gap:6px;background:#153d34;height:52px}
   .studio-bar button{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:600;padding:8px 13px;color:#d5e9df;background:transparent;border:0;border-radius:7px}
   .studio-bar button:hover{background:#28574c}
   .studio-bar button[aria-pressed=true]{background:#ebf6ed;color:#163f35}
   .studio-pane{position:fixed;inset:52px 0 0;overflow:auto}
   .studio-pane .sidebar{top:52px}
   .studio-pane iframe{display:block;width:100%;height:100%;border:none}
  `}</style>
  <div className="studio-bar" role="group" aria-label="研究工具">
   <button aria-pressed={tab==='scan'} onClick={()=>select('scan')}>財報選股 × 回測</button>
   <button aria-pressed={tab==='lab'} onClick={()=>select('lab')}><ChartCandlestick size={17}/>台股策略回測</button>
   <button aria-pressed={finance} onClick={()=>{setOpened(true);select('lens')}}><BookOpen size={17}/>衡析 FinLens</button>
  </div>
  <div className="studio-pane" hidden={tab!=='scan'}><Screen/></div>
  <div className="studio-pane" hidden={tab!=='lab'}><Home/></div>
  <div className="studio-pane" hidden={!finance}>{opened && <iframe title="衡析 FinLens" srcDoc={lens}/>}</div>
 </>;
}
const root=createRoot(document.getElementById('root')!);
async function start(){
 const files=window.snapshots;
 if(!files['/data/seasonal/3037.json']){
  const key='quantlab-prices-20260428';
  try{Object.assign(files,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
  for(const symbol of ['2330','2454','2303','2412','3008','2395','2603','3037']){
   const path='/data/seasonal/'+symbol+'.json';
   if(files[path])continue;
   root.render(<p style={{padding:32}}>首次啟動 · 正在下載 {symbol} 日線，完成後可離線使用。</p>);
   try{
    const bridge=window.webkit?.messageHandlers?.historical;
    let data;
    if(bridge){
     const d=JSON.parse(await bridge.postMessage(symbol));
     if(d.status!==200)break;
     data={rows:validateBars(d.data.filter(x=>x.open>0&&x.close>0).map(x=>({date:x.date,open:x.open,high:x.max,low:x.min,close:x.close,volume:x.Trading_Volume}))),adjusted:false,source:'FinMind / TaiwanStockPrice',fetchedAt:new Date().toISOString()};
    }else{
     const res=await window.fetch('/api/prices',{body:JSON.stringify({symbol,start:'2015-01-01',end:'2026-04-28'})});
     if(!res.ok)break;
     data=await res.json();
    }
    files[path]={...data,symbol};
    try{localStorage.setItem(key,JSON.stringify(files))}catch{}
   }catch{break}
  }
  const t=files['/data/seasonal/2330.json'];
  if(t)files['/data/2330.json']={...t,rows:t.rows.filter(r=>r.date>='2022-01-01'&&r.date<='2025-12-31')};
  if(!files['/data/seasonal/3037.json']){
   root.render(<div style={{padding:32}}>行情下載未完成。請確認網路及 FinMind 額度，或在選股頁匯入 CSV。<button onClick={start}>重試</button><button onClick={()=>root.render(<Studio/>)}>繼續</button></div>);
   return;
  }
 }
 root.render(<Studio/>);
}
start();
