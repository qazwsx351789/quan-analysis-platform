import assert from 'node:assert/strict'
import {fft,maps,analytic,acf} from './lib/fft.mjs'
import {fit} from './lib/regime.mjs'
import {spectrum} from './lib/timing.mjs'
import fs from 'node:fs'
const near=(x,y,t=1e-8)=>assert(Math.abs(x-y)<t,x+' != '+y)
for(const n of [97,128,275]){
 const x=Array.from({length:n},(_,i)=>Math.sin(i*.41)+Math.cos(i*.13))
 const [a,b]=fft(x),[y]=fft(a,b,true)
 for(let k=0;k<n;k++){
  near(x[k],y[k])
  near(a[k],x.reduce((s,v,i)=>s+v*Math.cos(2*Math.PI*i*k/n),0))
  near(b[k],x.reduce((s,v,i)=>s-v*Math.sin(2*Math.PI*i*k/n),0))
 }
}
const tone=Array.from({length:1200},(_,i)=>Math.cos(2*Math.PI*i/40))
const phase=analytic(tone,40)
near(phase[600].period,40)
near(phase[601].phase,Math.PI/20)
assert.equal(phase[0],null)
near(acf(tone,60)[39].value,1160/1200)
const m=maps(tone.map((v,i)=>i<600?v:Math.cos(2*Math.PI*i/80)),240,10)
for(const key of ['short','wavelet']){
 for(const i of [30,90]){
  const best=m[key].slice().sort((a,b)=>b.values[i]-a.values[i])[0]
  near(best.period,i===30?40:80,5)
 }
 assert.equal(m[key][0].values[0],null)
}
assert.equal(fit(tone.map(()=>2)),null)
assert.equal(acf(tone.map(()=>0),40).length,0)
for(const id of ['2330','2454','2303','2412','3008','2395','2603','3037']){
 const bars=JSON.parse(fs.readFileSync('public/data/seasonal/'+id+'.json')).rows.filter(x=>x.date>='2015'&&x.date<'2026')
 const base=spectrum(bars)
 const h=fit(bars.map(x=>x.close))
 assert(h&&h.prob.length===bars.length-1)
 for(const row of [...h.prob,...h.states.map(s=>s.p)]){
  near(row.reduce((a,b)=>a+b),1)
  assert(row.every(v=>v>=0&&v<=1))
 }
 assert(h.states.every((s,i)=>Number.isFinite(s.days)&&(!i||s.mu>=h.states[i-1].mu)))
 assert(maps(base.wave,256,10).wavelet.every(row=>row.values.every(v=>v===null||Number.isFinite(v))))
 console.log(id,bars.length,base.peaks[0]?.period)
}
console.log('PASS FFT, STFT, CWT, Hilbert, ACF, HMM')
