import {members} from './sp500.mjs';
export const sectors=[...new Set(members.map(r=>r[2]))];
export function searchMembers(text='',sector=''){
  const q=text.trim().toLowerCase(), code=q.replace('.','-');
  return members.filter(([symbol,name,group])=>(!sector||group===sector)&&
    (symbol.toLowerCase().includes(code)||name.toLowerCase().includes(q)));
}
export const tickers = {
  AAPL:'Apple', MSFT:'Microsoft', NVDA:'NVIDIA', AMD:'AMD', TSM:'台積電 ADR',
  GOOGL:'Alphabet', AMZN:'Amazon', META:'Meta', TSLA:'Tesla', AVGO:'Broadcom',
  PLTR:'Palantir', IONQ:'IonQ', RGTI:'Rigetti', 'BRK-B':'Berkshire B',
  SPY:'S&P 500 ETF', VOO:'S&P 500 ETF', QQQ:'Nasdaq 100 ETF', VTI:'全美股市 ETF',
  SOXX:'半導體 ETF', DIA:'道瓊 ETF',
  ...Object.fromEntries(members.map(([s,name])=>[s,name]))
};
export const usDefaults={capital:10000,fee:0,minFee:0,tax:0,lot:1,slippage:0.05};
export function ticker(value){
  const s=value.trim().toUpperCase().replace('.','-');
  if(!/^[A-Z]{1,6}(-[A-Z])?$/.test(s))throw Error('請輸入美股代號，例如 AAPL、TSM、BRK.B 或 SPY');
  return s;
}
const ny=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
function nyDay(t){
  const parts=Object.fromEntries(ny.formatToParts(t).map(x=>[x.type,x.value]));
  return [parts.year,parts.month,parts.day].join('-');
}
export function requestFor(symbol,start,end){
  const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  if(!valid(start)||!valid(end)||start>end||start<'1990-01-01'||end>'2100-12-31')throw Error('請確認日期區間（1990–2100）');
  return {op:'usChart',symbol:ticker(symbol),from:String(Date.parse(start)/1000-1500*86400),until:String(Date.parse(end)/1000+86400)};
}
export function parseChart(body,query,adjusted,validate,now=Date.now()){
  if(body.status===429)throw Error('行情查詢次數過多，請稍後重試或匯入 CSV');
  const data=body.chart?.result?.[0], meta=data?.meta;
  if(!data||body.chart.error)throw Error('查無美股行情，請確認代號、日期或改用 CSV');
  if(meta?.symbol!==query.symbol||meta.currency!=='USD'||meta.exchangeTimezoneName!=='America/New_York'||!['EQUITY','ETF'].includes(meta.instrumentType))
    throw Error('僅接受美東交易、美元計價的股票與 ETF');
  const quote=data.indicators?.quote?.[0], adj=data.indicators?.adjclose?.[0]?.adjclose;
  if(!Array.isArray(data.timestamp)||!quote)throw Error('行情缺少日線');
  const rows=[],today=nyDay(now);
  for(const [i,ts] of data.timestamp.entries()){
    if(!Number.isSafeInteger(ts))throw Error('交易時間異常');
    const date=nyDay(ts*1000);
    if(date>=today||ts>=+query.until||ts<+query.from)continue;
    const [open,high,low,close,volume]=['open','high','low','close','volume'].map(k=>quote[k]?.[i]);
    if(![open,high,low,close,volume].every(Number.isFinite))throw Error(date+' 日線缺漏，請改匯入完整 CSV');
    const factor=adjusted?adj?.[i]/close:1;
    if(!Number.isFinite(factor)||factor<=0)throw Error(date+' 缺少還原價格，請切換收盤價模式或匯入 CSV');
    rows.push({date,open:open*factor,high:high*factor,low:low*factor,close:close*factor,volume});
  }
  if(!rows.length)throw Error('區間內無已完成的交易日');
  return {symbol:query.symbol,rows:validate(rows),adjusted,source:'Yahoo Finance · USD · '+(adjusted?'還原':'收盤價'),fetchedAt:new Date(now).toISOString()};
}
export async function loadUS(bridge,symbol,start,end,adjusted,validate){
  const query=requestFor(symbol,start,end);
  let data;
  try{
    if(bridge)data=JSON.parse(await bridge.postMessage(query));
    else {
      const url='https://query1.finance.yahoo.com/v8/finance/chart/'+query.symbol+
        '?interval=1d&includeAdjustedClose=true&period1='+query.from+'&period2='+query.until;
      const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(25000)});
      data=r.ok?await r.json():{status:r.status};
    }
  }catch{throw Error('無法連線至美股行情，請稍後重試或在「資料與假設」匯入 CSV。')}
  return parseChart(data,query,adjusted,validate);
}
export function usWindow(years,now=Date.now()){
  const last=Date.parse(nyDay(now))-86400000;
  const start=new Date(last);
  start.setUTCFullYear(start.getUTCFullYear()-years);
  return {start:start.toISOString().slice(0,10),end:new Date(last).toISOString().slice(0,10)};
}
