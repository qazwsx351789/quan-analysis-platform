const pad=n=>String(n).padStart(2,'0')
const avg=a=>a.reduce((v,x)=>v+x,0)/a.length
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?(b[Math.floor(b.length/2)]+b[Math.floor((b.length-1)/2)])/2:null}
const stamp=d=>d.toISOString().slice(0,10)
const delta=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000
export function timing(data,{from,to,start,end,weekly=false,hold=0,metric='win',cash={}}){
 const cross=end<start?1:0
 const ids=Object.keys(data)
 const valid=d=>/^\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse('2000-'+d))&&stamp(new Date('2000-'+d))==='2000-'+d
 if(!ids.length||!valid(start)||!valid(end)||!Number.isInteger(from)||!Number.isInteger(to)||from<1990||to>2100||to<from||to-from>30||!Number.isInteger(hold)||hold<0||hold>to-from)throw Error('請確認起訖日期、年份與保留年數（最多 31 年）')
 const months=+end.slice(0,2)-Number(start.slice(0,2))+cross*12+1
 if(months>6||start===end)throw Error('每期請選 2 天以上、最多連續六個月份，可跨年')
 const dates=[]
 for(let t=Date.parse((2000-cross)+'-'+start);t<=Date.parse('2000-'+end);t+=86400000)dates.push(stamp(new Date(t)).slice(5))
 if(cross&&start>'02-29'&&end>='02-29'&&!dates.includes('02-29'))dates.splice(dates.indexOf('02-28')+1,0,'02-29')
 const maps=ids.map(id=>new Map(data[id].map(r=>[r.date,r])))
 const periods=[],missing=[]
 for(let y=from;y<=to;y++){
  const lo=y+'-'+start,hi=(y+cross)+'-'+end
  const list=data[ids[0]].filter(r=>r.date>=lo&&r.date<=hi&&maps.every(m=>{const x=m.get(r.date);return x?.volume>0&&x.high>x.low})).map(r=>({date:r.date,w:(new Date(r.date).getUTCDay()+6)%7,ohlcv:ids.length===1?[r.high,r.low,r.close,r.volume]:[],prices:maps.map(m=>m.get(r.date).open)}))
  if(hi>stamp(new Date(Date.now()+8*3600000))||list.length<2||delta(lo,list[0].date)>12||delta(list.at(-1).date,hi)>12||list.some((r,i)=>i&&delta(list[i-1].date,r.date)>14)){missing.push(y);continue}
  const buys=dates.map(d=>list.find(x=>x.date>=(y+Number(d<start))+'-'+d))
  const sells=dates.map(d=>list.findLast(x=>x.date<=(y+Number(d<start))+'-'+d))
  periods.push({y,list,buys,sells})
 }
 const train=periods.filter(p=>p.y<=to-hold)
 if(!train.length)throw Error('沒有完整的排名年度，請檢查資料涵蓋範圍或縮短期間')
 function year({y,list,buys,sells},a,b){
  const trades=[]
  function pair(x,z){
   if(!x||!z||x.date>=z.date)return
   const ret=avg(x.prices.map((v,i)=>{
    let income=0
    if(ids[i]==='2330')for(const d in cash)if(x.date<d&&d<=z.date)income+=cash[d]
    return (z.prices[i]*.9995*(1-.001425-.003)+income)/(v*1.0005*1.001425)-1
   }))
   trades.push({start:x.date,end:z.date,ret})
  }
  if(weekly){
   let open
   for(const row of list){
    if(open&&row.w===b){pair(open,row);open=null}
    else if(!open&&row.w===a)open=row
   }
  }else pair(buys[a],sells[b])
  return {y,trades,r:trades.reduce((v,t)=>v*(1+t.ret),1)-1}
 }
 function stats(h){
  if(!h.length)return null
  const a=h.map(x=>x.r),trades=h.flatMap(x=>x.trades)
  return {n:h.length,active:h.filter(x=>x.trades.length).length,count:trades.length,win:a.filter(x=>x>0).length/a.length,tradeWin:trades.length?trades.filter(x=>x.ret>0).length/trades.length:null,mean:avg(a),median:med(a),worst:Math.min(...a)}
 }
 const out=[],names=weekly?['週一','週二','週三','週四','週五']:dates.map(d=>d.replace('-','/'))
 for(let a=0;a<names.length;a++)for(let b=weekly?0:a+1;b<names.length;b++){
  const s=stats(train.map(p=>year(p,a,b)))
  if(s.count&&s.active>=Math.ceil(.75*s.n))out.push({a,b,label:names[a]+' 買 ／ '+names[b]+' 賣',...s})
 }
 out.sort((x,y)=>y[metric]-x[metric]||y.mean-x.mean||y.count-x.count)
 const detail=({a,b})=>{const history=periods.map(p=>year(p,a,b));return {history,test:stats(history.filter(h=>h.y>to-hold))}}
 return {out,detail,missing,periods}
}
export function spectrum(bars,threshold=.15){
 const n=bars.length
 if(n<90||n>12000||!Number.isFinite(threshold)||threshold<=0||threshold>=1)throw Error('請選 90 至 12,000 個交易日與有效反轉門檻')
 const p=bars.map(r=>r.close),logs=p.map(Math.log),center=(n-1)/2
 const slope=logs.reduce((s,x,i)=>s+(i-center)*x,0)*12/(n*(n*n-1)),mean=avg(logs)
 const wave=logs.map((x,i)=>x-mean-slope*(i-center))
 const v=wave.map((x,i)=>x*(.5-.5*Math.cos(2*Math.PI*i/(n-1))))
 const bins=[]
 for(let k=3;k<=Math.floor(n/10);k++){
  const step=2*Math.PI*k/n
  let re=0,im=0
  for(let j=0;j<n;j++){re+=v[j]*Math.cos(step*j);im-=v[j]*Math.sin(step*j)}
  bins.push({k,period:n/k,power:re*re+im*im})
 }
 const total=bins.reduce((a,x)=>a+x.power,0)
 const peaks=bins.filter((x,i)=>x.power>1e-12&&x.power>=(bins[i-1]?.power||0)&&x.power>(bins[i+1]?.power||0)).sort((a,b)=>b.power-a.power).slice(0,5).map(x=>({...x,share:x.power/total}))
 const runs=[]
 let high=0,low=0,dir=0
 function record(a,b,i){runs.push({start:bars[a].date,end:bars[b].date,confirmed:bars[i].date,duration:b-a,change:p[b]/p[a]-1})}
 for(let i=1;i<n;i++){
  if(p[i]>=p[high])high=i
  if(p[i]<=p[low])low=i
  if(dir>=0&&p[i]<=p[high]*(1-threshold)){
   if(dir>0)record(low,high,i)
   dir=-1;low=i
  }else if(dir<=0&&p[i]>=p[low]*(1+threshold)){
   if(dir<0)record(high,low,i)
   dir=1;high=i
  }
 }
 const durations=sign=>med(runs.filter(x=>x.change*sign>0).map(x=>x.duration))
 return {wave,peaks,bins,runs,bull:durations(1),bear:durations(-1)}
}
