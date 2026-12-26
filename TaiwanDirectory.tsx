import {useState} from 'react';
import {bridge} from './Market';
import {refreshTW,searchTW,listKey} from './tw-directory.mjs';
const empty={text:'',market:'',type:'',sector:'',favorites:false};
const pageSize=40;
const btn={padding:'7px 12px',borderRadius:7,border:'1px solid #ccdcd6',background:'white',color:'#165d50',fontWeight:600};
export default function TaiwanDirectory({directory,setDirectory,stars,toggle,pick,disabled}){
 const [filters,setFilters]=useState(empty),[page,setPage]=useState(0),[sync,setSync]=useState(false),[notice,setNotice]=useState('');
 const {rows,date,source}=directory;
 const filtered=searchTW(rows,filters,stars),pages=Math.max(1,Math.ceil(filtered.length/pageSize)),p=Math.min(page,pages-1);
 const sectors=[...new Set(rows.map(r=>r[4]))].sort((a,b)=>a.localeCompare(b,'zh-TW'));
 const codes=new Set(rows.map(r=>r[0])),missing=stars.filter(id=>!codes.has(id));
 const change=patch=>{setFilters({...filters,...patch});setPage(0)};
 async function refresh(){
  setSync(true);setNotice('');
  try{
   const next=await refreshTW(bridge,rows);
   setDirectory(next);setPage(0);
   try{localStorage.setItem(listKey,JSON.stringify(next));setNotice('名單已更新並儲存。')}
   catch{setNotice('名單已更新，但無法儲存，僅供本次使用。')}
  }catch{setNotice('無法取得完整的上市與上櫃名錄，已保留原名單。')}
  finally{setSync(false)}
 }
 const dropdown=(key,title,options)=><label>{title}<select value={filters[key]} onChange={e=>change({[key]:e.target.value})}>
  <option value="">全部</option>{options.map(x=><option key={x}>{x}</option>)}</select></label>;
 return <section className="card padded">
  <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
   <button style={btn} aria-pressed={!filters.favorites} onClick={()=>change({favorites:false})}>全市場 {rows.length}</button>
   <button style={{...btn,background:filters.favorites?'#e1f4eb':'white'}} aria-pressed={filters.favorites} onClick={()=>change({favorites:true})}>★ 自選股 {stars.length}</button>
   <small style={{marginLeft:'auto'}}>{source} · {date}</small>
   <button style={btn} disabled={sync} onClick={refresh}>{sync?'更新中…':'更新名單'}</button>
  </div>
  <p role="status" className="strategyhelp">{notice} 點星號加入或移除自選股。點「回測」帶入工作台，再設定日期並載入行情。</p>
  <div className="controls" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:12,position:'static',padding:0}}>
   <label>代號或名稱<input type="search" value={filters.text} placeholder="2330、台積電、元大" onChange={e=>change({text:e.target.value})}/></label>
   {dropdown('market','市場',['上市','上櫃'])}
   {dropdown('type','類別',['普通股','特別股','ETF'])}
   {dropdown('sector','產業',sectors)}
  </div>
  <div style={{display:'flex',gap:12,alignItems:'center',margin:'12px 0',flexWrap:'wrap'}}>
   <strong>{filters.favorites?'自選股':'全市場'} · {filtered.length} 檔</strong>
   <button style={btn} onClick={()=>change({...empty,favorites:filters.favorites})}>清除篩選</button>
   <button style={{...btn,marginLeft:'auto'}} disabled={!p} onClick={()=>setPage(p-1)}>上一頁</button>
   {p+1} / {pages}
   <button style={btn} disabled={p+1>=pages} onClick={()=>setPage(p+1)}>下一頁</button>
  </div>
  {filters.favorites&&missing.map(id=><button key={id} style={btn} onClick={()=>toggle(id)}>{id} 已不在名單 · 移除</button>)}
  {!filtered.length?<p className="empty">{filters.favorites&&!stars.length?'尚未加入自選股，請到全市場點選 ☆。':'沒有符合的標的，請調整篩選條件。'}</p>:
  <div className="tablewrap"><table><thead><tr>{['自選','代號','名稱','市場','類別','產業','操作'].map(x=><th key={x}>{x}</th>)}</tr></thead>
  <tbody>{filtered.slice(p*pageSize,(p+1)*pageSize).map(([id,name,m,t,s])=><tr key={id}>
   <td><button aria-label={id+' 自選股'} aria-pressed={stars.includes(id)} style={{...btn,fontSize:18,color:stars.includes(id)?'#a86400':'#496660'}} onClick={()=>toggle(id)}>{stars.includes(id)?'★':'☆'}</button></td>
   <td>{id}</td><td>{name}</td><td>{m}</td><td>{t}</td><td>{s}</td><td><button style={btn} disabled={disabled} onClick={()=>pick(id)}>回測</button></td>
  </tr>)}</tbody></table></div>}
  <p className="strategyhelp">名單不代表歷史成分或可交易狀態。外幣 ETF 使用原幣報價，工作台不提供匯率換算。資料不足可改用 CSV。</p>
 </section>
}
