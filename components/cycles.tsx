import {useState} from 'react'
import {maps,analytic,acf} from '../lib/fft.mjs'
import {fit} from '../lib/regime.mjs'
const tabs=['FFT · 全期','STFT · 短時','小波 · Morlet','Hilbert · 相位','ACF · 自相關','HMM · 狀態']
const formulas=[
 'xₜ = ln Pₜ − (a + bt)；Xₖ = Σₜ wₜ xₜ exp(−2πikt/N)；Tₖ = N/k，功率 = |Xₖ|²',
 'S(m,k) = Σⱼ wⱼ x̃ₘ₊ⱼ exp(−2πikj/L)；T = L/k，顏色取 |S|²',
 'W(s,t) = Σⱼ xₜ₊ⱼ exp[−j²/(2s²)] exp(−6ij/s)/√s；T = 2πs/6，顏色取 |W|²',
 'zₜ = yₜ + i H[y]ₜ = Aₜ exp(iφₜ)；Δφₜ = arg(zₜ z*ₜ₋₁)；Tₜ = 2π/Δφₜ',
 'ρ(h) = Σₜ₌ₕ…ₙ₋₁ xₜ xₜ₋ₕ / Σₜ xₜ²，x 為去趨勢後的零均值序列',
 'rₜ = 100 ln(Pₜ/Pₜ₋₁)；rₜ | Zₜ=j ~ N(μⱼ,σⱼ²)；Aᵢⱼ = Pr(Zₜ₊₁=j | Zₜ=i)；E[Dⱼ] = 1/(1−Aⱼⱼ)'
]
const fmt=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'—'
const pc=x=>fmt(x*100,1)+'%'
export function compute(bars,base,form){
 const dates=bars.map(x=>x.date)
 const target=Math.min(form.target,Math.floor(bars.length/3))
 return {dates,target,tf:maps(base.wave,form.length,form.hop),phase:analytic(base.wave,target),corr:acf(base.wave,Math.min(form.lag,Math.floor(bars.length/3))),model:fit(bars.map(b=>b.close))}
}
function MapView({r,kind}){
 const {tf,dates}=r
 const rows=tf[kind],num=tf.centers.length
 const peak=Math.max(...rows.map(x=>Math.max(0,...x.values)))
 const [pos,set]=useState(Math.floor(num/2))
 const best=rows.filter(x=>x.values[pos]>1e-12).sort((a,b)=>b.values[pos]-a.values[pos])[0]
 const height=270/rows.length
 return <><p>橫軸：日期　縱軸：週期（交易日）　灰色：邊界不可靠　深綠：相對功率高</p>
 <svg viewBox="0 0 860 308" role="img" aria-label="時頻功率圖" style={{width:'100%'}}>
 {rows.map(({period,values},i)=><g key={i}>{i%Math.ceil(rows.length/7)===0&&<text x={4} y={20+i*height} fontSize={13}>{fmt(period,1)}</text>}
 {values.map((p,j)=><rect key={j} x={54+j*798/num} y={8+i*height} width={798/num+.25} height={height+.25} fill={p==null?'#e3e7e8':'hsl(164 55% '+(96-78*Math.log1p(100*p/Math.max(peak,1e-12))/Math.log(101))+'%)'}><title>{dates[tf.centers[j]]} · {fmt(period,1)} 日 · {p==null||peak<=1e-12?'—':pc(p/peak)}</title></rect>)}</g>)}
 <path d={'M'+(54+(pos+.5)*798/num)+' 6v274'} stroke="#df812c" strokeWidth={2}/>
 <text x="54" y="302" fontSize="14">{dates[0]}</text><text x="852" textAnchor="end" y="302" fontSize="14">{dates[tf.centers.at(-1)]}</text></svg>
 <input style={{width:'100%'}} type="range" min="0" max={num-1} value={pos} aria-label="檢視中心日期" onChange={e=>set(+e.target.value)}/>
 <p>{dates[tf.centers[pos]]}　最強週期：{best?fmt(best.period,1)+' 個交易日':'無可靠峰值'}　／　約每 {tf.centers[1]??'—'} 日取樣</p>
 <p>{kind==='short'?'每窗 '+tf.L+' 日，窗內再去線性趨勢，使用 Hann 窗。只看每窗至少兩個循環，缺整窗處留灰。':'複數 Morlet，中心角頻率 6，取 ±4s，超出樣本補零。距邊界小於 √2s 的係數遮蔽。週期以對數間距排列。'} 長週期在邊界附近可能無可用估計。色階依本圖最大值做對數壓縮，不可直接跨圖比較。</p></>
}
function Phase({r,Grid}){
 const [idx,set]=useState(Math.floor(r.phase.length/2))
 const z=r.phase[idx]
 return <><p>中心週期 {r.target} 日（最多樣本長度的三分之一），只保留中心頻率 ±25% 的頻帶。兩端各遮去一個週期；振幅低於峰值 5% 或近零時不報相位，非正相位增量不報週期。</p>
 <svg viewBox="0 0 820 176" style={{width:'100%'}} aria-label="相位軌跡" role="img">
 {[0,Math.PI,-Math.PI].map(a=><g key={a}><text x="0" y={92-24*a}>{a===0?'0':a>0?'π':'−π'}</text><path stroke="#cddbd7" d={'M34 '+(87-24*a)+'h780'}/></g>)}
 <path stroke="#117354" fill="none" d={r.phase.map((v,i)=>v?(r.phase[i-1]&&Math.abs(v.phase-r.phase[i-1].phase)<Math.PI?'L':'M')+(34+780*i/r.phase.length)+' '+(87-24*v.phase):'').join(' ')}/>
 <path stroke="#df812c" d={'M'+(34+780*idx/r.phase.length)+' 5v164'}/></svg>
 <input type="range" aria-label="檢視相位日期" style={{width:'100%'}} min="0" max={r.phase.length-1} value={idx} onChange={e=>set(+e.target.value)}/>
 <Grid cols={['日期','振幅','相位（度）','瞬時週期（日）']} rows={[[r.dates[idx],fmt(z?.amp,4),fmt(z?.phase*180/Math.PI),fmt(z?.period)]]}/>
 <p>0° 接近帶通分量的峰，±180° 接近谷。頻帶由你指定，並非獨立發現的週期；全樣本濾波會用到未來資訊。</p></>
}
function Auto({r,Grid,Trace}){
 const c=r.corr
 if(!c.length)return <p>去趨勢後變異不足。</p>
 const p=c.filter((x,i)=>i>0&&i<c.length-1&&x.value>0&&x.value>c[i-1].value&&x.value>=c[i+1].value).sort((a,b)=>b.value-a.value).slice(0,6)
 return <><Trace title="自相關係數" values={c.map(x=>x.value)}/><div className="decrow"><small>延遲 1 日</small><small>延遲 {c.length} 日</small></div>
 {p.length?<Grid cols={['正峰延遲（交易日）','自相關']} rows={p.map(x=>[x.lag,fmt(x.value,3)])}/>:<p>沒有正的局部峰值。</p>}
 <p>最大延遲不超過資料長度三分之一。相近延遲的重複峰可與 FFT 對照；趨勢殘留、平滑與隨機漫步也會造成高相關。</p></>
}
function Regime({r,Grid}){
 const m=r.model
 if(!m)return <p>報酬變異或有效狀態樣本不足。</p>
 const names=m.states.map(x=>x.label)
 return <><p>以日對數報酬擬合三態高斯隱馬可夫模型，按平均報酬由低到高命名，並非固定正負或盤整。色帶為全期平滑機率，使用事後資訊。</p>
 <svg viewBox="0 0 850 132" style={{width:'100%'}} role="img" aria-label="三狀態機率">
 {[2,1,0].map(j=><polygon key={j} fill={['#ad5348','#cdd8d5','#207960'][j]} points={'0,130 '+m.prob.map((g,i)=>[850*i/(m.prob.length-1),130-128*g.slice(0,j+1).reduce((a,b)=>a+b,0)].join(',')).join(' ')+' 850,130'}/>)}</svg>
 <div className="decrow"><small>{r.dates[1]}</small><small>紅：偏空　灰：中間　綠：偏多</small><small>{r.dates.at(-1)}</small></div>
 <Grid cols={['狀態','日均 %','日波動 %','預期持續日','末日機率',...names.map(n=>'轉至'+n)]} rows={m.states.map((x,i)=>[x.label,fmt(x.mu,3),fmt(x.sd,3),fmt(x.days,1),pc(m.prob.at(-1)[i]),...x.p.map(pc)])}/>
 <p>以均等初始機率、35 輪 Baum–Welch 估計，變異下限為整體變異的 1%。轉移機率以列為起點。模型可能主要分出波動率差異，並非明日漲跌機率。</p></>
}
export function Cycles({r,Grid,Trace,children}){
 const [tab,set]=useState(0)
 return <><section className="card">
 <div className="decnav">{tabs.map((s,i)=><button key={s} aria-pressed={tab===i} onClick={()=>set(i)}>{s}</button>)}</div>
 <p>{r.label}　{r.range}　{r.wave.length} 個交易日 · 歷史研究，非即時訊號</p>
 <div style={{background:'#edf6f0',padding:14,borderRadius:10,marginTop:12,lineHeight:1.8}}>{formulas[tab]}</div>
 {tab===1&&<MapView key="stft" r={r} kind="short"/>}
 {tab===2&&<MapView key="cwt" r={r} kind="wavelet"/>}
 {tab===3&&<Phase r={r} Grid={Grid}/>}
 {tab===4&&<Auto r={r} Grid={Grid} Trace={Trace}/>}
 {tab===5&&<Regime r={r} Grid={Grid}/>}
 </section>{tab===0&&children}</>
}
