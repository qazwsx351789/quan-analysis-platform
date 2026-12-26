// Frozen fallback, ordered by value from the dated public datasets in README.md.
export const fallbackTW={date:'2026-12-24',codes:'2330 3105 2454 3037 1303 3661 2408 6285 6669 2891 3443 2383 7765 8046 2313 2308 3189 2049 6446 5388 2464 5274 6213 3529 3711 3017 2345 3081 2379 6274 2880 2368 2317 2382 2327 2344 3008 2886 3715 2303 4958 1815 1802 3036 3702 3653 3260 8996 2301 3324 6690 6223 3596 3491 3665 2881 6245 4919 8299 4979 2395 4576 6416 2376 6505 6526 2451 2449 6510 3231 3406 3704 2492 3026 2455 6770 7750 3023 2360 2618 2887 2359 6214 3293 5269 3481 6805 6199 2059 2409 2884 3167 2882 8358 6147 5289 6488 2471 6472 2357'.split(' ')};
export const fallbackUS={date:'2026-12-17',codes:'NVDA MU AAPL AMD AVGO MSFT AMZN TSLA SNDK GOOGL META ORCL INTC GOOG LLY MRVL CSCO PANW PLTR JPM V NFLX BRK-B GEV XOM APP DIS JNJ WDC ACN BAC WMT LRCX HD ABBV AMAT PG GE IBM COST UNH STX BE CRM UBER MA QCOM DELL TXN CAT CRWD CVX AMGN PM MRK GS LITE ADI KO BA WFC C APH NOW MCD ANET TMO PFE GILD COHR KLAC PEP MPWR MRNA BLK MS INTU JBL HOOD TJX ELV VRT CVS LIN CEG BSX NXPI ETN LMT SCHW FTNT MDT SBUX MPC ADBE DHR UNP VZ PWR LNG'.split(' ')};
export function pool(stars,ordered,eligible,us=false){
 const allowed=new Set(eligible);
 const valid=us?x=>/^[A-Z]{1,6}(-[A-Z])?$/.test(x):x=>allowed.has(x);
 const favorites=[...new Set(stars.filter(valid))];
 const ids=[...new Set([...favorites,...ordered.filter(x=>allowed.has(x))])].slice(0,100);
 return ids.map(symbol=>({symbol,star:favorites.includes(symbol)}));
}
export function turnover(data,eligible,us,date){
 const allowed=new Set(eligible);
 const rows=us?data:Object.values(data.symbols);
 const values=new Map();
 for(const r of rows){
  const id=us?r.symbol.trim().replace(/[./]/g,'-'):r.symbol;
  if(!allowed.has(id)||(!us&&r.tradeDate!==data.tradeDate))continue;
  const value=us?Number(String(r.lastsale).replace(/[$,]/g,''))*Number(r.volume):r.value;
  if(value>0&&Number.isFinite(value))values.set(id,value);
 }
 if(values.size<allowed.size*.9||values.size<100)throw Error('成交金額名單不完整');
 const asOf=us?date:data.tradeDate;
 if(!/^\d{4}-\d\d-\d\d$/.test(asOf)||!Number.isFinite(Date.parse(asOf)))throw Error('無效日期');
 return {date:asOf,codes:[...values.keys()].sort((a,b)=>values.get(b)-values.get(a)||a.localeCompare(b))};
}
const memo=new Map();
export async function getLeaders(us,eligible,bridge){
 const backup=us?fallbackUS:fallbackTW;
 if(!bridge)return {...backup,fallback:true};
 const key=String(us)+new Date().toISOString().slice(0,10);
 if(memo.has(key))return memo.get(key);
 try{
  const raw=JSON.parse(await bridge.postMessage({op:'leaders',symbol:us?'US':'TW'}));
  const list=turnover(raw.data,eligible,us,raw.date);
  if(list.date<backup.date)throw Error('名單過舊');
  memo.set(key,list);return list;
 }catch{return {...backup,fallback:true}}
}
export function validateWindow(rows,cfg,adjusted){
 if(!rows.length||rows[0].date>cfg.start||Date.parse(cfg.end)-Date.parse(rows.at(-1).date)>7*86400000)throw Error('歷史資料未涵蓋區間');
 if(!adjusted&&rows.some((r,i)=>i&&r.date>=cfg.start&&r.date<=cfg.end&&Math.abs(r.close/rows[i-1].close-1)>.35))throw Error('股價跳動超過 35%，請檢查分割或使用還原價格');
}
export function orderedResults(items){
 return [...items].sort((a,b)=>b.result.return-a.result.return||a.symbol.localeCompare(b.symbol));
}
export async function runBatch({items,load,engine,id,params,cfg,adjusted,stop,progress,delay=450}){
 const passed=[],failed=[];
 let next=0,errors=0,halt='';
 async function worker(){
  while(!stop.cancelled&&!halt&&next<items.length){
   const item=items[next++];
   let quotes;
   try{
    quotes=await load(item.symbol);
    if(stop.cancelled)break;
    errors=0;
    if(quotes.symbol!==item.symbol||!!quotes.adjusted!==adjusted)throw Error('行情代號或價格模式不符');
    validateWindow(quotes.rows,cfg,adjusted);
    const result=engine(quotes.rows,id,params,cfg);
    const benchmark=engine(quotes.rows,'buyhold',{},cfg);
    if(!Number.isFinite(result.return)||!Number.isFinite(benchmark.return))throw Error('報酬無效');
    passed.push({...item,quotes,result,benchmark});
   }catch(e){
    if(stop.cancelled)break;
    const reason=e.message||'載入失敗';
    failed.push({...item,reason});
    if(!quotes&&/過多|429|額度/.test(reason))halt='行情服務限制查詢';
    else if(!quotes&&++errors>=6)halt='連續 6 檔無法載入';
   }
   progress({passed:passed.length,failed:failed.length});
   if(delay&&next<items.length)await new Promise(resolve=>setTimeout(resolve,delay));
  }
 }
 await Promise.all([worker(),worker()]);
 const done=new Set([...passed,...failed].map(r=>r.symbol));
 return {ranked:orderedResults(passed),failed,halt:stop.cancelled?'已停止':halt,
         pending:items.filter(x=>!done.has(x.symbol))};
}
