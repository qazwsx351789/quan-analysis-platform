import {backtest, type Bar, type Config, strategies, signals} from './engine';
export const companies=[['2330','台積電'],['2454','聯發科'],['2303','聯電'],['2412','中華電'],['3008','大立光'],['2395','研華'],['2603','長榮'],['3037','欣興']];
export function parameterHelp(id:string,key:string,label:string){
 if(key==='k')return id==='volbreak'?'當日成交量須超過前期均量的倍數；越高越嚴格。':id==='zscore'?'偏離均值的標準差門檻；越高越不容易進場。':id.startsWith('bb')?'通道寬度的標準差倍數；越大通道越寬。':'ATR 波動幅度倍數；越大價格帶越寬。';
 if(key==='a'||key==='b')return ({rsi:'RSI 範圍 0–100；進場值以下買入，出場值以上賣出。',rsi2:'短週期 RSI 低於此值才符合超賣進場。',stoch:'K 值必須低於此上限，同時高於 D 才持有。',cci:'CCI 高於此門檻才進場，低於 0 出場。',roc:'回看期間價格漲幅門檻，單位 %；低於 0 出場。',adx:'ADX 趨勢強度門檻，另需 +DI > −DI。',aroon:'Aroon Up 須超過此值且高於 Down。',cmf:'資金流比值門檻（非百分比）；0.05 表示 5%。',channel:'相對 SMA 的上下通道寬度，單位 %。'} as Record<string,string>)[id]||'訊號觸發門檻。';
 return `${label}的回看長度，單位為交易日（不是日曆日）。較短通常反應較快、訊號較多；較長通常較平滑。`;
}
export function seasonal(rows:Bar[],id:string,params:Record<string,number>,cfg:Config,from:number,to:number,startMonth:number,endMonth:number,adjusted:boolean){
 if(![from,to,startMonth,endMonth].every(Number.isInteger)||from<1990||to>2100||from>to||to-from>30||startMonth<1||startMonth>12||endMonth<1||endMonth>12||startMonth===endMonth)throw Error('年份須為 1990–2100、最多 31 年；買入月與賣出月須不同。');
 const computed=signals(rows,id,params);const pad=(n:number)=>String(n).padStart(2,'0');
 return Array.from({length:to-from+1},(_,j)=>{const year=from+j,start=`${year}-${pad(startMonth)}-01`,end=`${year+(endMonth<startMonth?1:0)}-${pad(endMonth)}-01`;
  try{
   const a=rows.findIndex(r=>r.date>=start),z=rows.findIndex(r=>r.date>=end);
   if(a<0||z<0||rows[a].date.slice(0,7)!==start.slice(0,7)||rows[z].date.slice(0,7)!==end.slice(0,7)||a===0)throw Error('資料未涵蓋完整窗口／期初尚未上市');
   const p=strategies.find(s=>s.id===id);const warm=id==='buyhold'?1:Math.max(1,...(p?.params.filter(q=>['n','m','l'].includes(q.key)).map(q=>params[q.key])||[]))*3;
   if(a<warm)throw Error(`暖機不足（採保守 ${warm} 筆門檻）`);
   if(!adjusted&&rows.slice(a,z+1).some((r,i)=>Math.abs(r.close/rows[a+i-1].close-1)>.35))throw Error('原始價格疑似分割／減資跳價，請改用還原資料');
   const result=backtest(rows.slice(0,z+1),id,params,{...cfg,start:rows[a].date,end:rows[z].date,liquidate:true},computed);
   return {year,start:rows[a].date,end:rows[z].date,result,error:''};
  }catch(e){return {year,start,end,result:null,error:(e as Error).message};}
 });
}
