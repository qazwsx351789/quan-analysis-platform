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
createRoot(document.getElementById('root')!).render(<Home/>);
