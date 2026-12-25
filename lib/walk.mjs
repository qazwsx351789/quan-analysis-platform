import {fft,acf} from './fft.mjs'
import {fit} from './regime.mjs'
import {validateBars} from './engine.ts'

export const defaults={fast:40,slow:120,look:252,step:5,cap:1000000,fee:.1425,tax:.3,slip:.05,gate:.1,bear:.55}
const tau=2*Math.PI
function trend(p){
 const n=p.length,m=(n-1)/2,x=p.map(Math.log)
 const mean=x.reduce((a,b)=>a+b,0)/n,slope=x.reduce((a,b,i)=>a+(i-m)*b,0)*12/n/(n*n-1)
 return x.map((v,i)=>v-mean-(i-m)*slope)
}
function power(x){
 const [a,b]=fft(x.map((v,i)=>v*(.5-.5*Math.cos(tau*i/(x.length-1)))))
 return a.map((v,i)=>v*v+b[i]*b[i])
}
function normalize(x){
 const max=Math.max(...x)
 return x.map(v=>max>1e-13?v/max:0)
}
// Only the trailing half of the Morlet kernel is available at the endpoint.
function morlet(x,T){
 const omega=tau/T,scale=6/omega
 let a=0,b=0
 for(let j=0;j<x.length&&j<=4*scale;j++){
  const q=x[x.length-1-j]*Math.exp(-.5*(j/scale)**2)
  a+=q*Math.cos(j*omega);b+=q*Math.sin(j*omega)
 }
 return (a*a+b*b)/scale
}
// Positive-frequency projection at the last observed point, no global filtering.
function phaseAtEnd(x,k){
 const [r,s]=fft(x)
 let a=0,b=0
 for(let j=Math.ceil(.75*k);j<=Math.floor(1.25*k);j++){
  const w=-tau*j/x.length
  a+=r[j]*Math.cos(w)-s[j]*Math.sin(w)
  b+=r[j]*Math.sin(w)+s[j]*Math.cos(w)
 }
 return Math.hypot(a,b)/x.length<1e-9?null:Math.atan2(b,a)
}
export function features(p){
 const n=p.length,L=n/2,x=trend(p),full=power(x)
 const local=power(trend(p.slice(-L)))
 const bins=Array.from({length:Math.floor(n/12)-3},(_,i)=>i+4)
 const F=normalize(bins.map(k=>full[k]))
 const S=normalize(bins.map(k=>(local[Math.floor(k/2)]+local[Math.ceil(k/2)])/2))
 const W=normalize(bins.map(k=>morlet(x,n/k)))
 const corr=acf(x,Math.ceil(n/4))
 const candidates=bins.map((k,i)=>{
  const rho=corr[Math.round(n/k)-1]?.value??0
  return {k,T:n/k,rho,F:F[i],S:S[i],W:W[i],score:(F[i]+S[i]+W[i]+Math.max(0,rho))/4}
 })
 const best=candidates.sort((a,b)=>b.score-a.score)[0]
 return {...best,phase:phaseAtEnd(x,best.k)}
}
function forward(model,y){
 const {states}=model
 const ll=states.map((s,i)=>{
  const prior=states.reduce((v,row,j)=>v+model.post[j]*row.p[i],0)
  return Math.log(prior)-Math.log(s.sd)-.5*((y-s.mu)/s.sd)**2
 })
 const q=ll.map(v=>Math.exp(v-Math.max(...ll)))
 model.post=q.map(v=>v/q.reduce((a,b)=>a+b,0))
}
export async function walk(input,opts,decide,progress=()=>{}){
 const c={...defaults,...opts}, {look,step,cap,fee,tax,slip,gate,bear,start,end}=c
 if(![180,252,504].includes(look)||![1,5,10].includes(step)||![cap,fee,tax,slip,gate,bear].every(Number.isFinite)||cap<100||cap>1e12||[fee,tax,slip].some(x=>x<0||x>5)||gate<0||gate>1||bear<=0||bear>1||!start||!end||end<start)throw Error('請檢查期間、資金與門檻')
 if(![c.fast,c.slow].every(Number.isInteger)||c.fast<2||c.fast>=c.slow||c.slow+20>look)throw Error('短均線至少 2 日且短於長均線，長均線加 20 日不得超過回看窗')
 const b=validateBars(input.filter(r=>r.date<=end))
 const first=b.findIndex(r=>r.date>=start)
 if(first<0||b.length-Math.max(first,look)<1)throw Error('可用日線不足。需先暖機 '+look+' 日，再至少一日回測。')
 const begin=Math.max(first,look),frames=[]
 let model=null,fitDate=null
 // Each periodic model refit ends at t; on other days use forward filtering only.
 for(let i=begin-1;i<b.length;i++){
  const t=i-begin+1
  if(t%20===0){
   const h=fit(b.slice(i-look+1,i+1).map(r=>r.close),12)
   model=h?{states:h.states,post:h.prob.at(-1)}:null
   fitDate=b[i].date
   await progress(t/(b.length-begin+1))
  }else if(model)forward(model,100*Math.log(b[i].close/b[i-1].close))
  if(t%step!==0)continue
  const f=features(b.slice(i-look+1,i+1).map(r=>r.close))
  const sma=(n,end=i)=>b.slice(end-n+1,end+1).reduce((v,r)=>v+r.close,0)/n
  frames.push({...f,close:b[i].close,fast:sma(c.fast),slow:sma(c.slow),prior:sma(c.slow,i-20),i,fitDate,first:b[i-look+1].date,date:b[i].date,bear:model?.post[0]??1})
 }
 const bits=decide([30,1,1,1,gate,bear,0,...frames.flatMap(f=>[f.score,f.rho,f.phase??4,f.bear])])
 if(!bits||bits.length!==frames.length||/[^01]/.test(bits))throw Error('請使用有動態引擎的 Mac 版本')
 const modes=decide([31,1,1,1,0,0,0,...frames.flatMap(f=>[f.close,f.fast,f.slow,f.prior])])
 if(!modes||modes.length!==frames.length||/[^UDR]/.test(modes))throw Error('請更新 Mac 雙引擎版本')
 frames.forEach((f,j)=>{
  f.mode=modes[j]
  f.cycle=bits[j]==='1'
  f.target=f.mode==='U'||(f.mode==='R'&&f.cycle)
 })
 const ledger=key=>account(b,begin,frames,c,key)
 const strategy=ledger('target'),cycle=ledger('cycle'),benchmark=ledger('hold')
 return {frames,strategy,cycle,benchmark,delayed:begin-first,cap,step,asOf:b.at(-1).date}
}
function account(b,begin,frames,{cap,fee,tax,slip},key='target'){

  let cash=cap,shares=0,cost=0,peak=cap,dd=0,j=0,profit=0,wins=0,closed=0,fees=0,held=0
  const curve=[],trades=[],years=[]
  let last=cap
  for(let i=begin;i<b.length;i++){
   const row=b[i]
   while(j+1<frames.length&&frames[j+1].i<i)j++
   const f=frames[j],target=key==='hold'||f[key]
   const buy=target&&!shares
   if(buy||(!target&&shares)){
    const price=row.open*(1+(buy?1:-1)*slip/100)
    const qty=buy?Math.max(0,Math.floor(Math.min(cash-20,cash/(1+fee/100))/price)):shares
    if(qty>0){
     const gross=price*qty,charges=Math.max(20,gross*fee/100)+(buy?0:gross*tax/100)
     const pnl=buy?null:gross-charges-cost
     if(buy){cost=gross+charges;cash-=cost;shares=qty}
     else {cash+=gross-charges;closed++;profit+=pnl;if(pnl>0)wins++;shares=0}
     fees+=charges
     trades.push({mode:f.mode,date:row.date,signal:f.date,buy,price,qty,charges,pnl})
    }
   }
   const value=cash+shares*row.close
   peak=Math.max(peak,value);dd=Math.min(dd,value/peak-1)
   if(shares)held++
   const year=row.date.slice(0,4)
   if(years.at(-1)?.year!==year)years.push({year,base:last})
   years.at(-1).ret=value/years.at(-1).base-1
   last=value;curve.push({date:row.date,value,shares})
  }
  return {curve,years,trades,dd,ret:last/cap-1,fees,profit,win:closed?wins/closed:null,closed,exposure:held/curve.length,shares}
 }

// Reuse expensive spectral and HMM estimates across candidates within a fold.
async function candidates(b,begin,c,decide,progress,selected){
 const out=[]
 for(const look of [252,180]){
  if(selected && !selected.some(p=>p.look===look))continue
  const raw=await walk(b,{...c,fast:40,slow:120,gate:.1,bear:.55,look,step:c.step,start:b[begin].date,end:b.at(-1).date},decide,
   v=>progress(((look===252?0:1)+v)/2))
  const fs=raw.frames
  const modes=new Map(),cycles=new Map()
  for(const [fast,slow] of [[40,120],[20,80]])for(const gate of [.1,.05])for(const bear of [.55,.7]){
   const params={look,fast,slow,gate,bear}
   if(selected&&!selected.some(p=>same(p,params)))continue
   if(!modes.has(fast)){
    const args=fs.flatMap(f=>{
     const mean=(n,end=f.i)=>b.slice(end-n+1,end+1).reduce((v,r)=>v+r.close,0)/n
     return [f.close,mean(fast),mean(slow),mean(slow,f.i-20)]
    })
    const m=decide([31,1,1,1,0,0,0,...args])
    if(!m||m.length!==fs.length||/[^UDR]/.test(m))throw Error('趨勢引擎回傳錯誤')
    modes.set(fast,m)
   }
   const key=gate+':'+bear
   if(!cycles.has(key)){
    const bits=decide([30,1,1,1,gate,bear,0,...fs.flatMap(f=>[f.score,f.rho,f.phase??4,f.bear])])
    if(!bits||bits.length!==fs.length||/[^01]/.test(bits))throw Error('週期引擎回傳錯誤')
    cycles.set(key,bits)
   }
   const frames=fs.map((f,j)=>{
    const mode=modes.get(fast)[j]
    return {i:f.i,date:f.date,mode,target:mode==='U'||(mode==='R'&&cycles.get(key)[j]==='1')}
   })
   out.push({params,frames})
  }
 }
 return out
}
const same=(x,y)=>['look','fast','slow','gate','bear'].every(k=>x[k]===y[k])
export async function optimize(input,opts,decide,progress=()=>{}){
 const c={...defaults,penalty:1,...opts}, {from,to}=c
 if(![0,1,2].includes(c.penalty))throw Error('回撤權重錯誤')
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<1905||to>2100||from>to)throw Error('請檢查驗證年份')
 const b=validateBars(input.filter(r=>r.date<=to+'-12-31'&&r.date>=(from-5)+'-01-01'))
 const folds=[],frames=[],skipped=[]
 let begin
 for(let year=from;year<=to;year++){
  const start=b.findIndex(r=>r.date>=year+'-01-01')
  if(start<0)break
  const train=b.slice(0,start).filter(r=>r.date>=(year-5)+'-01-01')
  const adequate=Array.from({length:5},(_,i)=>year-5+i).every(y=>{
   const a=train.filter(r=>r.date.startsWith(y+'-'))
   return a.length>=200&&a[0].date<=y+'-01-15'&&a.at(-1).date>=y+'-12-15'
  })
  if(!adequate||!b[start].date.startsWith(year+'-')){
   if(begin!=null)throw Error(year+' 年資料缺漏，請補齊或縮短驗證期間')
   skipped.push(year);continue
  }
  const tick=v=>progress((year-from+v)/(to-from+1))
  // The optimizer never receives a validation bar.
  const choices=await candidates(train,252,c,decide,v=>tick(.8*v))
  let winner=null
  for(const x of choices){
   const a=account(train,252,x.frames,c)
   const score=a.ret+c.penalty*a.dd
   if(!winner||score>winner.score)winner={params:x.params,score,ret:a.ret,dd:a.dd}
  }
  const test=b.slice(start).filter(r=>r.date.startsWith(year+'-'))
  const data=[...train.slice(-252),...test]
  const live=await candidates(data,252,c,decide,v=>tick(.8+.2*v),[winner.params,defaults])
  const fixed=live.find(x=>same(x.params,defaults)).frames
  const chosen=live.find(x=>same(x.params,winner.params)).frames
  if(begin==null)begin=start
  chosen.forEach((f,j)=>frames.push({...f,i:start+f.i-252,fixed:fixed[j].target}))
  folds.push({year,first:train[0].date,last:train.at(-1).date,scored:train[252].date,start:test[0].date,end:test.at(-1).date,...winner})
 }
 if(!folds.length)throw Error('無可驗證年度。請載入至少五個完整曆年和次年行情。')
 return {folds,skipped,frames,strategy:account(b,begin,frames,c),fixed:account(b,begin,frames,c,'fixed'),benchmark:account(b,begin,frames,c,'hold')}
}
