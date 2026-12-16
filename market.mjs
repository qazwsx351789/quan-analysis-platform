export const codes=['2330','2454','2303','2412','3008','2395','2603','3037'];
export const labels={Price:'日線',InstitutionalInvestorsBuySell:'法人',MonthRevenue:'營收',BalanceSheet:'資產負債',FinancialStatements:'單季 EPS',CashFlowsStatement:'現金流',DividendResult:'除權息',SplitPrice:'分割',MarketValue:'市值',PriceAdj:'還原日線'};
const day=86400000;
export const taipei=t=>new Date(t+8*3600000).toISOString();
export function slot(kind,t){
 const shift=kind==='InstitutionalInvestorsBuySell'?18:16;
 return taipei(t-shift*3600000).slice(0,10)
}
export function due(kind,entry,t){
 return !entry?.checked||slot(kind,t)!==slot(kind,entry.checked)
}
const price=k=>k==='Price'||k==='PriceAdj';
const date=r=>r.date;
export function since(kind,entry,end){
 if(kind==='PriceAdj')return '2010-11-23';
 if(kind==='Price'&&!entry?.rows?.length)return '2010-11-23';
 const last=entry?.rows?.at(-1)?.date;
 const base=last&&price(kind)?last:end;
 const n=price(kind)?14:['BalanceSheet','CashFlowsStatement','FinancialStatements'].includes(kind)?550:kind==='MonthRevenue'?160:kind==='DividendResult'||kind==='SplitPrice'?730:35;
 const from=new Date(Date.parse(base)-n*day).toISOString().slice(0,10);
 return !price(kind)&&entry?.checked? [from,taipei(entry.checked-7*day).slice(0,10)].sort()[0]:from
}
export function combine(kind,symbol,old,data,end,validate){
 if(!Array.isArray(data)||data.some(x=>x.stock_id!==symbol||!/^\d{4}-\d\d-\d\d$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||x.date>end))throw Error('來源資料異常');
 if(price(kind)){
  const fresh=data.filter(x=>x.open!==0||x.close!==0).map(x=>({date:x.date,open:x.open,high:x.max,low:x.min,close:x.close,volume:x.Trading_Volume}));
  if(!fresh.length)throw Error('查無行情');
  const checked=validate(fresh);
  if(kind==='PriceAdj'){
    if(old.length&&(checked[0].date>old[0].date||checked.at(-1).date<old.at(-1).date))throw Error('還原資料不完整');
    return checked
  }
  return validate([...new Map([...old,...checked].map(r=>[date(r),r])).values()])
 }
 if(!data.length&&!['SplitPrice','DividendResult'].includes(kind))throw Error('查無資料');
 return [...new Map([...old,...data].map(r=>[[r.date,r.name,r.type].join(':'),r])).values()].sort((a,b)=>a.date.localeCompare(b.date))
}
export function summary(m){
 const latest=(key,type)=>m[key]?.rows.filter(x=>!type||x.type===type).at(-1);
 const eps=latest('FinancialStatements','EPS'),ocf=latest('CashFlowsStatement','CashFlowsFromOperatingActivities');
 const assets=latest('BalanceSheet','TotalAssets'),liab=latest('BalanceSheet','TotalLiabilities');
 const debt=assets?.value>0&&liab?.date===assets.date&&Number.isFinite(liab.value)?100*liab.value/assets.value:null;
 const flow=m.InstitutionalInvestorsBuySell?.rows||[],fd=flow.at(-1)?.date;
 const net=pattern=>{
  const rows=flow.filter(x=>x.date===fd&&pattern.test(x.name)&&Number.isFinite(x.buy)&&Number.isFinite(x.sell));
  return rows.length?rows.reduce((v,x)=>v+x.buy-x.sell,0):null
 };
 return {debt,assets,eps,ocf,fd,net:[net(/^Foreign_Investor/),net(/^Investment_Trust/),net(/^Dealer/)],cap:latest('MarketValue'),revenue:latest('MonthRevenue')}
}
export function financialRows(records,base){
 const out=new Map(base.map(row=>[row.id,row]));
 for(const id of codes){
  const m=records[id]||{},b=out.get(id),{assets,debt,ocf,cap}=summary(m);
  const current=debt!=null&&ocf?.date===assets.date&&Number.isFinite(ocf.value)&&(!b||assets.date>=b.date);
  const validCap=cap?.market_value>0&&cap.date===m.Price?.rows.at(-1)?.date;
  if(b||current&&validCap)out.set(id,{...b,id,name:b?.name||id,...(current?{debt,ocf:ocf.value/1e8,date:assets.date}:{}),...(validCap?{cap:cap.market_value/1e8}:{}),capDate:validCap?cap.date:'內建快照',eps:b?.eps||[]})
 }
 return [...out.values()]
}
export async function download(bridge,dataset,symbol,start,end,token=''){
 for(let i=0;i<2;i++){
  try{
   const res=JSON.parse(await bridge.postMessage({dataset,symbol,start,end,token}));
   if(res.status===200&&Array.isArray(res.data))return res.data;
   if([400,401,402,403,422,429].includes(res.status))throw Error('權限或額度 '+res.status);
   throw Error('服務異常')
  }catch(e){
   if(String(e).includes('權限'))throw e;
   if(i)throw Error('連線失敗');
   await new Promise(r=>setTimeout(r,1200))
  }
 }
}
