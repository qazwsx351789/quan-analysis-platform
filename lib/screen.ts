import {strategies,defaults,signals,backtest,validateBars} from './engine.ts';
const cost={capital:1e6,fee:.1425,tax:.3,slippage:.05,minFee:20,lot:1,allocation:100,liquidate:true};
export const base={debt:50,positive:true,growth:3,cap:1000,win:70,start:2015,end:2025};
const eps={'2330':[39.2,32.34,45.25,66.26],'2454':[74.59,48.51,66.92,66.16]};
export function builtin(html){
 const data=JSON.parse(html.split('const DATA = ')[1].split('</script>')[0].trim().replace(/;$/,''));
 return data.rows.filter(x=>x.currency==='TWD').map(x=>({
  id:x.ticker,name:x.name,date:x.period,debt:x.totalLiabilities/(x.totalLiabilities+x.equity)*100,
  ocf:x.ocf/1e8,cap:x.price*x.shares/1e8,eps:eps[x.ticker]
 }));
}
export const header='代號,名稱,財報日,負債比%,營業現金流億,市值億,EPS2022,EPS2023,EPS2024,EPS2025';
export function parse(text){
 const [h,...lines]=text.trim().split(/\r?\n/);
 if(h!==header||!lines.length)throw Error('請依範本填寫，至少提供一列');
 const seen=new Set();
 return lines.map((line,i)=>{
  const [id,name,date,...nums]=line.split(',').map(s=>s.trim());
  const [debt,ocf,cap,...eps]=nums.map(Number);
  if(!/^\d{4,6}$/.test(id)||seen.has(id)||!name||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||nums.length!==7||nums.some(n=>!n||!Number.isFinite(+n))||cap<=0||debt<0)throw Error('第 '+(i+2)+' 列資料缺漏、重複或格式錯誤');
  seen.add(id);return {id,name,date,debt,ocf,cap,eps};
 });
}
export function windows(b,start,end){
 const out=[];
 for(let y=start;y<=end;y++){
  const from=b.findIndex(x=>x.date.startsWith(y+'-12-')),to=b.findIndex(x=>x.date.startsWith((y+1)+'-04-'));
  if(from<1||to<=from||b[from-1].date.slice(0,7)!==y+'-11'||b[to-1].date.slice(0,7)!==(y+1)+'-03'||b[from].date.slice(-2)>'10'||b[to].date.slice(-2)>'10'||to-from<60||[b[from],b[to]].some(x=>!x.volume||x.high===x.low))throw Error(y+' 檔期不完整或無法成交');
  out.push({...cost,start:b[from].date,end:b[to].date});
 }
 return out;
}
function simulate(b,periods,id){
 const p=id==='buyhold'?{}:defaults(id),sig=id==='buyhold'?[]:signals(b,id,p);
 const years=periods.map(c=>{
  const r=backtest(b,id,p,c,sig);
  return {start:c.start,end:c.end,ret:(r.final/c.capital-1)*100,dd:r.maxDD*100,count:r.closed};
 });
 return {years,win:100*years.filter(x=>x.ret>0).length/years.length,mean:years.reduce((s,x)=>s+x.ret,0)/years.length,dd:Math.min(...years.map(x=>x.dd)),active:years.filter(x=>x.count).length};
}
export function research(rows,prices,f){
 if(![f.start,f.end,f.growth].every(Number.isInteger)||f.start<2011||f.end>2099||f.start>f.end||f.growth<0||f.growth>3||![f.debt,f.cap,f.win].every(Number.isFinite)||f.debt<0||f.cap<0||f.win<0||f.win>100)throw Error('請確認年份及門檻');
 const ranking=[];
 const checks=rows.map(r=>{
  const reasons=[];
  if(!Number.isFinite(r.debt)||!Number.isFinite(r.ocf)||!Number.isFinite(r.cap))reasons.push('缺財報或市值');
  if(!(r.debt<f.debt))reasons.push('負債比');
  if(f.positive&&!(r.ocf>0))reasons.push('現金流');
  if(!(r.cap>f.cap))reasons.push('市值');
  if(f.growth&&(!r.eps||r.eps.length!==4||!r.eps.slice(4-f.growth).every((x,i)=>x>r.eps[3-f.growth+i])))reasons.push('EPS');
  let benchmark;
  try{
   if(!prices[r.id])throw Error('缺日線');
   const b=validateBars(prices[r.id]),periods=windows(b,f.start,f.end);
   benchmark=simulate(b,periods,'buyhold');
   if(!(benchmark.win>f.win))reasons.push('勝率');
   if(!reasons.length)ranking.push(...strategies.map(s=>({id:r.id,name:s.name,...simulate(b,periods,s.id)})));
  }catch(e){reasons.push(e.message)}
  return {...r,benchmark,reasons};
 });
 return {checks,ranking:ranking.sort((a,b)=>b.mean-a.mean)};
}
