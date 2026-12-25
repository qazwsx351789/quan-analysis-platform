const states=[0,1,2]
const sum=x=>x[0]+x[1]+x[2]
const norm=x=>{const v=sum(x);return x.map(q=>q/v)}
// Three univariate Gaussian states; scaled forward/backward, uniform initial distribution.
export function fit(close,steps=35){
 const x=close.slice(1).map((p,i)=>100*Math.log(p/close[i])),n=x.length
 const mean=x.reduce((s,v)=>s+v,0)/n
 const variance=x.reduce((s,v)=>s+(v-mean)**2,0)/n
 if(n<89||variance<1e-10)return null
 const floor=variance*.01
 let mu=[-.35,0,.35].map(z=>mean+z*Math.sqrt(variance))
 let v=[variance,variance*.5,variance],P=states.map(i=>states.map(j=>i===j?.94:.03))
 let gamma
 for(let pass=0;pass<=steps;pass++){
  const e=x.map(y=>states.map(i=>Math.max(1e-100,Math.exp(-.5*(y-mu[i])**2/v[i])/Math.sqrt(v[i]))))
  const f=[norm(e[0])]
  for(let t=1;t<n;t++){
   const a=f[t-1]
   f.push(norm(states.map(j=>e[t][j]*(a[0]*P[0][j]+a[1]*P[1][j]+a[2]*P[2][j]))))
  }
  gamma=Array(n);gamma[n-1]=f[n-1]
  const counts=states.map(()=>[.001,.001,.001])
  let back=[1,1,1]
  for(let t=n-2;t>=0;t--){
   const z=states.map(j=>back[j]*e[t+1][j])
   const raw=P.map(row=>row[0]*z[0]+row[1]*z[1]+row[2]*z[2])
   const joint=states.map(i=>f[t][i]*raw[i]),d=sum(joint)
   gamma[t]=joint.map(q=>q/d)
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)counts[i][j]+=f[t][i]*P[i][j]*z[j]/d
   back=norm(raw)
  }
  if(pass===steps)break
  P=counts.map(norm)
  for(let i=0;i<3;i++){
   const weight=gamma.reduce((s,g)=>s+g[i],0)
   if(weight<1e-6)return null
   mu[i]=x.reduce((s,y,t)=>s+gamma[t][i]*y,0)/weight
   v[i]=Math.max(floor,x.reduce((s,y,t)=>s+gamma[t][i]*(y-mu[i])**2,0)/weight)
  }
 }
 const order=states.slice().sort((i,j)=>mu[i]-mu[j])
 return {states:order.map((i,j)=>({label:['偏空','中間','偏多'][j],mu:mu[i],sd:Math.sqrt(v[i]),days:1/(1-P[i][i]),p:order.map(k=>P[i][k])})),prob:gamma.map(g=>order.map(i=>g[i]))}
}
