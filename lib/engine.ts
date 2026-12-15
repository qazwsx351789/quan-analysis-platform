export type Bar={date:string,open:number,high:number,low:number,close:number,volume:number};
export type Param={key:string,label:string,value:number,min:number,max:number,step?:number};
const p=(key:string,label:string,value:number,min=2,max=250,step=1):Param=>({key,label,value,min,max,step});
export const strategies=[
['sma','雙均線 SMA','趨勢','短期 SMA > 長期 SMA 持有，反之空手。',[p('n','短均線',20),p('m','長均線',60)]],
['ema','雙均線 EMA','趨勢','短期 EMA > 長期 EMA 持有。',[p('n','短均線',12),p('m','長均線',26)]],
['triple','三均線排列','趨勢','短 SMA > 中 SMA > 長 SMA 才持有。',[p('n','短週期',10),p('m','中週期',30),p('l','長週期',90)]],
['macd','MACD','趨勢','MACD 高於訊號線持有。',[p('n','快線',12),p('m','慢線',26),p('l','訊號週期',9)]],
['rsi','RSI 超賣反轉','均值回歸','RSI 低於進場值買入，高於出場值賣出。',[p('n','RSI 週期',14),p('a','進場 RSI',30,1,49),p('b','出場 RSI',70,50,99)]],
['rsi2','Connors RSI(2) 簡化','均值回歸','價格高於長 SMA 且短 RSI 超賣買入；高於短 SMA 或跌破長 SMA 出場。',[p('n','RSI 週期',2,2,10),p('m','趨勢週期',200),p('l','出場 SMA',5),p('a','進場 RSI',10,1,40)]],
['stoch','KD 隨機指標','動能','K > D 且 K 低於上限持有。K 採區間位置的 3 日 SMA，D 為 K 的 3 日 SMA。',[p('n','區間週期',14),p('a','K 上限',80,50,100)]],
['will','Williams %R','均值回歸','%R 低於 -80 進場，高於 -20 出場。',[p('n','回看週期',14)]],
['cci','CCI 趨勢','動能','CCI > 進場門檻買入，CCI < 0 出場。',[p('n','CCI 週期',20),p('a','進場門檻',100,20,300,10)]],
['bbmean','布林通道反轉','均值回歸','收盤低於下軌買入，回到中軌出場。',[p('n','均線週期',20),p('k','標準差倍數',2,0.5,4,0.1)]],
['bbbreak','布林通道突破','突破','收盤突破上軌買入，跌破中軌出場。',[p('n','均線週期',20),p('k','標準差倍數',2,0.5,4,0.1)]],
['donchian','Donchian 通道','突破','收盤突破前 N 日最高價買入，跌破前 N 日最低價出場（通道不含當日）。',[p('n','通道週期',20)]],
['turtle','海龜突破（簡化）','突破','突破長通道進場，跌破短通道出場；單筆滿倉、不加碼。',[p('n','進場通道',55),p('m','出場通道',20)]],
['momentum','時間序列動能','動能','N 日價格報酬為正持有。',[p('n','動能週期',90)]],
['roc','ROC 門檻','動能','N 日漲幅超過門檻進場，漲幅低於 0 出場。',[p('n','ROC 週期',20),p('a','報酬門檻 %',5,0,30,0.5)]],
['adx','ADX 趨勢濾網','趨勢','ADX 高於門檻且 +DI > -DI 才持有（Wilder 平滑）。',[p('n','ADX 週期',14),p('a','ADX 門檻',25,5,60)]],
['aroon','Aroon','趨勢','Aroon Up > Down 且 Up 高於門檻持有。',[p('n','回看週期',25),p('a','Up 門檻',70,0,100)]],
['ichimoku','一目均衡（簡化）','趨勢','收盤在當日雲層上方且轉換線 > 基準線持有；雲層向前移基準週期。',[p('n','轉換線',9),p('m','基準線／位移',26),p('l','先行 B',52)]],
['keltner','Keltner 通道','突破','突破 EMA + ATR 倍數買入，跌破 EMA 出場。',[p('n','EMA / ATR 週期',20),p('k','ATR 倍數',2,0.5,5,0.1)]],
['chandelier','Chandelier Exit','趨勢','收盤突破前 N 日高點進場；低於 N 日高點減 ATR 倍數出場。',[p('n','回看週期',22),p('k','ATR 倍數',3,0.5,6,0.1)]],
['supertrend','Supertrend','趨勢','ATR 上下帶按前一日收盤遞推；上升方向持有。',[p('n','ATR 週期',10),p('k','ATR 倍數',3,0.5,6,0.1)]],
['obv','OBV 量能趨勢','量價','OBV 高於其 SMA 且價格高於 SMA 持有。',[p('n','均線週期',20)]],
['mfi','MFI 資金流反轉','量價','MFI < 20 買入，MFI > 80 出場。',[p('n','MFI 週期',14)]],
['cmf','Chaikin Money Flow','量價','CMF 大於門檻持有，反之空手。',[p('n','CMF 週期',20),p('a','CMF 門檻',0.05,0,0.5,0.01)]],
['vwma','成交量加權均線','量價','收盤高於 VWMA 持有。',[p('n','VWMA 週期',20)]],
['volbreak','放量突破','量價','收盤突破前 N 日高點且量大於前 N 日均量的倍數買入；跌破 SMA 出場。',[p('n','回看週期',20),p('k','量能倍數',1.5,1,5,0.1)]],
['channel','均線百分比通道','突破','高於 SMA 上方門檻買入，低於 SMA 下方門檻出場。',[p('n','SMA 週期',20),p('a','通道寬度 %',3,0.5,20,0.5)]],
['zscore','Z-score 反轉','均值回歸','Z 分數低於負門檻買入，回到 0 出場。',[p('n','回看週期',30),p('k','Z 門檻',1.5,0.5,4,0.1)]],
['dual','雙週期絕對動能','動能','短期與長期報酬皆為正才持有；不是跨資產相對動能。',[p('n','短週期',60),p('m','長週期',120)]],
['stochrsi','Stochastic RSI','均值回歸','RSI 在自身區間的位置 < 20 買入，> 80 出場。',[p('n','RSI／區間週期',14)]]
].map(x=>({id:x[0] as string,name:x[1] as string,group:x[2] as string,description:x[3] as string,params:x[4] as Param[]}));
export const defaults=(id:string)=>Object.fromEntries(strategies.find(s=>s.id===id)!.params.map(p=>[p.key,p.value]));
const mean=(a:number[])=>a.reduce((x,y)=>x+y,0)/a.length;
const sma=(a:number[],n:number)=>a.map((_,i)=>i<n-1?NaN:mean(a.slice(i-n+1,i+1)));
const ema=(a:number[],n:number,alpha=2/(n+1))=>{let v=NaN,count=0,sum=0;return a.map(x=>{if(!Number.isFinite(x))return NaN;if(count<n){sum+=x;count++;if(count===n)v=sum/n;}else v+=alpha*(x-v);return v;});};
const roll=(a:number[],i:number,n:number,fn:(a:number[])=>number)=>i<n-1?NaN:fn(a.slice(i-n+1,i+1));
export function signals(b:Bar[],id:string,p:Record<string,number>){
 const {n=20,m=60,l=9,k=2,a=0,b:upper=70}=p;const c=b.map(x=>x.close),h=b.map(x=>x.high),lo=b.map(x=>x.low),v=b.map(x=>x.volume),tp=b.map(x=>(x.high+x.low+x.close)/3);
 const sm=sma(c,n),slow=sma(c,m),long=sma(c,l),en=ema(c,n),em=ema(c,m),sd=c.map((_,i)=>roll(c,i,n,q=>Math.sqrt(mean(q.map(t=>(t-sm[i])**2)))));
 const tr=c.map((_,i)=>i?Math.max(h[i]-lo[i],Math.abs(h[i]-c[i-1]),Math.abs(lo[i]-c[i-1])):h[i]-lo[i]),atr=ema(tr,n,1/n);
 const changes=c.map((x,i)=>i?x-c[i-1]:NaN),gain=ema(changes.map(x=>Math.max(0,x)),n,1/n),loss=ema(changes.map(x=>Math.max(0,-x)),n,1/n),rsi=gain.map((x,i)=>loss[i]===0?(x===0?50:100):100-100/(1+x/loss[i]));
 const macd=en.map((x,i)=>x-em[i]),ms=ema(macd,l);
 const rawK=c.map((x,i)=>{let hi=roll(h,i,n,q=>Math.max(...q)),low=roll(lo,i,n,q=>Math.min(...q));return hi===low?50:100*(x-low)/(hi-low)}),K=sma(rawK,3),D=sma(K,3);
 let ob=0;const obv=c.map((x,i)=>{if(i)ob+=Math.sign(x-c[i-1])*v[i];return ob}),obs=sma(obv,n);
 const plus=ema(h.map((x,i)=>i?(x-h[i-1]>lo[i-1]-lo[i]?Math.max(0,x-h[i-1]):0):NaN),n,1/n),minus=ema(lo.map((x,i)=>i?(lo[i-1]-x>h[i]-h[i-1]?Math.max(0,lo[i-1]-x):0):NaN),n,1/n),adx=ema(plus.map((x,i)=>x+minus[i]===0?0:100*Math.abs(x-minus[i])/(x+minus[i])),n,1/n);
 let state=false,stUp=true,fu=NaN,fl=NaN;
 return c.map((x,i)=>{
 const high=(z:number,offset=0)=>roll(h,i-offset,z,q=>Math.max(...q)),low=(z:number,offset=0)=>roll(lo,i-offset,z,q=>Math.min(...q));
 const enterExit=(buy:boolean,sell:boolean)=>{if(state){if(sell)state=false}else if(buy)state=true;};
 switch(id){
 case 'buyhold':state=true;break;
 case 'sma':state=sm[i]>slow[i];break;case 'ema':state=en[i]>em[i];break;case 'triple':state=sm[i]>slow[i]&&slow[i]>long[i];break;
 case 'macd':state=macd[i]>ms[i];break;
 case 'rsi':enterExit(rsi[i]<a,rsi[i]>upper);break;
 case 'rsi2':enterExit(x>slow[i]&&rsi[i]<a,x>long[i]||x<slow[i]);break;
 case 'stoch':state=K[i]>D[i]&&K[i]<a;break;
 case 'will':enterExit(rawK[i]<20,rawK[i]>80);break;
 case 'cci':{const avg=roll(tp,i,n,mean),dev=roll(tp,i,n,q=>mean(q.map(z=>Math.abs(z-avg)))),cci=(tp[i]-avg)/(.015*dev);enterExit(cci>a,cci<0);break;}
 case 'bbmean':enterExit(x<sm[i]-k*sd[i],x>=sm[i]);break;case 'bbbreak':enterExit(x>sm[i]+k*sd[i],x<sm[i]);break;
 case 'donchian':enterExit(x>high(n,1),x<low(n,1));break;case 'turtle':enterExit(x>high(n,1),x<low(m,1));break;
 case 'momentum':state=x>c[i-n];break;case 'roc':enterExit(x/c[i-n]-1>a/100,x<c[i-n]);break;
 case 'adx':state=adx[i]>a&&plus[i]>minus[i];break;
 case 'aroon':{let hh=h.slice(Math.max(0,i-n),i+1),ll=lo.slice(Math.max(0,i-n),i+1),up=100*hh.lastIndexOf(Math.max(...hh))/n,down=100*ll.lastIndexOf(Math.min(...ll))/n;state=i>=n&&up>down&&up>a;break;}
 case 'ichimoku':{const conv=(high(n)+low(n))/2,base=(high(m)+low(m))/2,spanA=(high(n,m)+low(n,m)+high(m,m)+low(m,m))/4,spanB=(high(l,m)+low(l,m))/2;state=conv>base&&x>Math.max(spanA,spanB);break;}
 case 'keltner':enterExit(x>en[i]+k*atr[i],x<en[i]);break;
 case 'chandelier':enterExit(x>high(n,1),x<high(n)-k*atr[i]);break;
 case 'supertrend':{if(!Number.isFinite(atr[i])){state=false;break;}const u=(h[i]+lo[i])/2+k*atr[i],d=(h[i]+lo[i])/2-k*atr[i],prevU=fu,prevL=fl;fu=!Number.isFinite(fu)||u<fu||c[i-1]>fu?u:fu;fl=!Number.isFinite(fl)||d>fl||c[i-1]<fl?d:fl;if(stUp&&x<prevL)stUp=false;else if(!stUp&&x>prevU)stUp=true;state=stUp;break;}
 case 'obv':state=obv[i]>obs[i]&&x>sm[i];break;
 case 'mfi':{if(i<n)break;let pos=0,neg=0;for(let j=i-n+1;j<=i;j++){if(tp[j]>tp[j-1])pos+=tp[j]*v[j];if(tp[j]<tp[j-1])neg+=tp[j]*v[j];}let mf=pos+neg===0?50:100*pos/(pos+neg);enterExit(mf<20,mf>80);break;}
 case 'cmf':{if(i<n-1)break;let vol=0,flow=0;for(let j=i-n+1;j<=i;j++){vol+=v[j];flow+=(h[j]===lo[j]?0:(2*c[j]-h[j]-lo[j])/(h[j]-lo[j]))*v[j];}state=vol>0&&flow/vol>a;break;}
 case 'vwma':{if(i<n-1)break;let vol=0,pv=0;for(let j=i-n+1;j<=i;j++){vol+=v[j];pv+=c[j]*v[j];}state=vol>0&&x>pv/vol;break;}
 case 'volbreak':enterExit(x>high(n,1)&&v[i]>k*roll(v,i-1,n,mean),x<sm[i]);break;
 case 'channel':enterExit(x>sm[i]*(1+a/100),x<sm[i]*(1-a/100));break;
 case 'zscore':enterExit((x-sm[i])/sd[i]<-k,x>=sm[i]);break;
 case 'dual':state=x>c[i-n]&&x>c[i-m];break;
 case 'stochrsi':{let rh=roll(rsi,i,n,q=>Math.max(...q)),rl=roll(rsi,i,n,q=>Math.min(...q)),sr=rh===rl?50:100*(rsi[i]-rl)/(rh-rl);enterExit(sr<20,sr>80);break;}
 default:throw Error('未知策略');
 }return state;});
}
export type Config={start:string,end:string,capital:number,fee:number,tax:number,slippage:number,minFee:number,lot:number,allocation:number,liquidate?:boolean};
export type Trade={date:string,side:string,price:number,shares:number,fee:number,tax:number,pnl:number|null,reason:string};
export function validateBars(rows:Bar[]):Bar[]{if(!rows.length)throw Error('資料為空');const sorted=[...rows].sort((a,b)=>a.date.localeCompare(b.date));let last='';for(const r of sorted){if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)throw Error('日期格式錯誤');if(r.date===last)throw Error('存在重複日期：'+r.date);last=r.date;if(![r.open,r.high,r.low,r.close,r.volume].every(Number.isFinite)||Math.min(r.open,r.high,r.low,r.close)<=0||r.volume<0||r.high<Math.max(r.open,r.close,r.low)||r.low>Math.min(r.open,r.close))throw Error('OHLCV 資料不合法：'+r.date);}return sorted;}
export function backtest(b:Bar[],id:string,p:Record<string,number>,cfg:Config,precomputed?:boolean[]){
 if(![cfg.capital,cfg.fee,cfg.tax,cfg.slippage,cfg.minFee,cfg.lot,cfg.allocation].every(Number.isFinite)||!cfg.start||!cfg.end||cfg.start>cfg.end||cfg.capital<=0||cfg.allocation<=0||cfg.allocation>100||[cfg.fee,cfg.tax,cfg.slippage,cfg.minFee].some(x=>x<0)||![1,1000].includes(cfg.lot))throw Error('請檢查日期、資金與成本設定');
 const def=strategies.find(s=>s.id===id);if(def){for(const q of def.params){if(!Number.isFinite(p[q.key])||p[q.key]<q.min||p[q.key]>q.max||((q.step??1)===1&&!Number.isInteger(p[q.key])))throw Error(q.label+' 超出允許範圍');}if(['sma','ema','triple','macd','dual'].includes(id)&&p.n>=p.m)throw Error('短週期必須小於長週期');if(id==='triple'&&p.m>=p.l)throw Error('中週期必須小於長週期');}
 const sig=precomputed??signals(b,id,p),indices=b.map((r,i)=>r.date>=cfg.start&&r.date<=cfg.end?i:-1).filter(i=>i>=0);if(indices.length<2)throw Error('期間內至少需要 2 個交易日');
 let cash=cfg.capital,shares=0,cost=0,totalCosts=0,peak=cfg.capital,maxDD=0,held=0;const trades:Trade[]=[],curve:{date:string,equity:number,drawdown:number}[]=[];
 const fee=(val:number)=>Math.max(cfg.minFee,val*cfg.fee/100);
 function sell(row:Bar,price:number,reason:string){const gross=shares*price,f=fee(gross),tax=gross*cfg.tax/100;cash+=gross-f-tax;totalCosts+=f+tax;trades.push({date:row.date,side:'賣出',price,shares,fee:f,tax,pnl:gross-f-tax-cost,reason});shares=0;cost=0;}
 for(const i of indices){const r=b[i],target=id==='buyhold'?true:(i>0?sig[i-1]:false);if(cfg.liquidate&&i===indices.at(-1)){if(shares){if(!(r.volume>0&&r.high>r.low))throw Error('期末無法成交，無法按指定日期平倉');sell(r,r.open*(1-cfg.slippage/100),'固定區間期末平倉');}}else if(r.volume>0&&r.high>r.low){if(shares&&!target)sell(r,r.open*(1-cfg.slippage/100),'策略訊號');else if(!shares&&target){const price=r.open*(1+cfg.slippage/100),budget=cash*cfg.allocation/100;let qty=Math.floor(budget/(price*(1+cfg.fee/100))/cfg.lot)*cfg.lot;while(qty>0&&qty*price+fee(qty*price)>budget)qty-=cfg.lot;if(qty>0){const f=fee(qty*price);cost=qty*price+f;cash-=cost;shares=qty;totalCosts+=f;trades.push({date:r.date,side:'買入',price,shares,fee:f,tax:0,pnl:null,reason:'策略訊號'});}}}if(shares)held++;const equity=cash+shares*r.close;peak=Math.max(peak,equity);const drawdown=equity/peak-1;maxDD=Math.min(maxDD,drawdown);curve.push({date:r.date,equity,drawdown});}
 const last=b[indices.at(-1)!];
 const final=curve.at(-1)!.equity,rets=curve.map((r,i)=>r.equity/(i?curve[i-1].equity:cfg.capital)-1),avg=mean(rets),vol=Math.sqrt(mean(rets.map(x=>(x-avg)**2))),days=(Date.parse(last.date)-Date.parse(b[indices[0]].date))/86400000,closed=trades.filter(t=>t.pnl!==null),win=closed.filter(t=>t.pnl!>0),profit=closed.reduce((s,t)=>s+Math.max(t.pnl!,0),0),loss=closed.reduce((s,t)=>s+Math.max(-t.pnl!,0),0);
 return {id,params:p,cfg,curve,trades,final,net:final-cfg.capital,return:final/cfg.capital-1,cagr:days>0?(final/cfg.capital)**(365.25/days)-1:0,maxDD,sharpe:vol?avg/vol*Math.sqrt(252):0,winRate:closed.length?win.length/closed.length:null,profitFactor:loss?profit/loss:null,closed:closed.length,totalCosts,exposure:held/indices.length,openShares:shares,unrealized:shares?shares*last.close-cost:0,warmup:indices[0],actualStart:b[indices[0]].date,actualEnd:last.date};
}
