const tau=2*Math.PI
function radix(a,b,inverse=false){
 const n=a.length
 for(let i=1,j=0;i<n;i++){
  let h=n>>1
  while(j&h){j^=h;h>>=1}
  j^=h
  if(i<j){[a[i],a[j]]=[a[j],a[i]];[b[i],b[j]]=[b[j],b[i]]}
 }
 for(let w=2;w<=n;w*=2){
  for(let j=0;j<w/2;j++){
   const t=(inverse?1:-1)*tau*j/w,c=Math.cos(t),s=Math.sin(t)
   for(let i=j;i<n;i+=w){
    const k=i+w/2,u=a[k]*c-b[k]*s,v=a[k]*s+b[k]*c
    a[k]=a[i]-u;b[k]=b[i]-v;a[i]+=u;b[i]+=v
   }
  }
 }
 if(inverse)for(let i=0;i<n;i++){a[i]/=n;b[i]/=n}
}
// Bluestein: exact N-point grid via a padded chirp convolution.
export function fft(re,im=[],inverse=false){
 const n=re.length,m=2**Math.ceil(Math.log2(2*n-1))
 const [a,b,c,d]=Array.from({length:4},()=>new Float64Array(m))
 const angle=j=>(inverse?1:-1)*Math.PI*(j*j%(2*n))/n
 for(let j=0;j<n;j++){
  const t=angle(j),u=Math.cos(t),v=Math.sin(t),z=im[j]??0
  a[j]=re[j]*u-z*v;b[j]=re[j]*v+z*u
  c[j]=u;d[j]=-v
  if(j){c[m-j]=u;d[m-j]=-v}
 }
 radix(a,b);radix(c,d)
 for(let i=0;i<m;i++){const u=a[i]*c[i]-b[i]*d[i];b[i]=a[i]*d[i]+b[i]*c[i];a[i]=u}
 radix(a,b,true)
 const r=[],s=[]
 for(let j=0;j<n;j++){
  const t=angle(j),u=Math.cos(t),v=Math.sin(t),k=inverse?n:1
  r.push((a[j]*u-b[j]*v)/k);s.push((a[j]*v+b[j]*u)/k)
 }
 return [r,s]
}
export function analytic(x,target){
 const n=x.length,[r,s]=fft(x)
 const k0=n/target
 for(let k=0;k<n;k++){
  const gain=k>0&&k<n/2&&Math.abs(k/k0-1)<=.25?2:0
  r[k]*=gain;s[k]*=gain
 }
 const [a,b]=fft(r,s,true),amp=a.map((v,i)=>Math.hypot(v,b[i]))
 const cut=Math.max(1e-9,.05*Math.max(...amp))
 return amp.map((v,i)=>{
  if(i<target||i>=n-target||v<cut)return null
  const phase=Math.atan2(b[i],a[i])
  const step=Math.atan2(b[i]*a[i-1]-a[i]*b[i-1],a[i]*a[i-1]+b[i]*b[i-1])
  return {phase,amp:v,period:amp[i-1]>=cut&&step>0?tau/step:null}
 })
}
export function acf(x,max){
 const den=x.reduce((s,v)=>s+v*v,0)
 if(den<1e-15)return []
 return Array.from({length:max},(_,i)=>{
  const lag=i+1
  let sum=0
  for(let t=lag;t<x.length;t++)sum+=x[t]*x[t-lag]
  return {lag,value:sum/den}
 })
}
function detrend(a){
 const n=a.length,center=(n-1)/2,mean=a.reduce((s,v)=>s+v,0)/n
 const slope=a.reduce((s,v,i)=>s+(i-center)*v,0)*12/(n*(n*n-1))
 return a.map((v,i)=>v-mean-slope*(i-center))
}
export function maps(x,windowSize,hop){
 const n=x.length,L=Math.min(windowSize,n),centers=[]
 for(let i=0;i<n;i+=Math.max(hop,Math.ceil(n/320)))centers.push(i)
 if(!centers.some(t=>t>=Math.floor(L/2)&&t+Math.ceil(L/2)<=n)){
  centers.push(Math.floor(n/2));centers.sort((a,b)=>a-b)
 }
 const max=Math.floor(n/3)
 const periods=Array.from({length:36},(_,i)=>10*(max/10)**(i/35))
 const stft=centers.map(t=>{
  const a=t-Math.floor(L/2)
  if(a<0||a+L>n)return null
  const local=detrend(x.slice(a,a+L))
  const [re,im]=fft(local.map((v,i)=>v*(.5-.5*Math.cos(tau*i/(L-1)))))
  return Array.from({length:Math.floor(L/10)-1},(_,i)=>re[i+2]**2+im[i+2]**2)
 })
 const short=Array.from({length:Math.floor(L/10)-1},(_,i)=>({period:L/(i+2),values:stft.map(a=>a?.[i]??null)})).reverse()
 const wavelet=periods.map(period=>{
  const scale=6*period/tau,R=Math.ceil(4*scale),c=[],s=[]
  for(let j=-R;j<=R;j++){
   const v=Math.exp(-.5*(j/scale)**2)
   c.push(v*Math.cos(tau*j/period));s.push(-v*Math.sin(tau*j/period))
  }
  return {period,values:centers.map(t=>{
   if(Math.min(t,n-1-t)<Math.SQRT2*scale)return null
   let a=0,b=0
   for(let j=Math.max(-R,-t);j<=Math.min(R,n-1-t);j++){
    a+=c[j+R]*x[t+j];b+=s[j+R]*x[t+j]
   }
   return (a*a+b*b)/scale
  })}
 })
 return {L,centers,short,wavelet}
}
