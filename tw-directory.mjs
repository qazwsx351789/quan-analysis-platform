import {snapshot,snapshotDate} from './tw-snapshot.mjs';
export const builtin={rows:snapshot,date:snapshotDate,source:'內建快照'};
export const listKey='quantlab-tw-directory-v1',starsKey='quantlab-tw-stars-v1';
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160|#12288|#x3000);/gi,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const norm=s=>s.normalize('NFKC').toUpperCase().replaceAll('臺','台').replace(/\s/g,'');
export function parseISIN(html,market){
 const rows=[];
 for(const block of html.split(/<tr\b[^>]*>/i)){
  const cells=block.split(/<td\b[^>]*>/i).slice(1).map(x=>clean(x.split(/<\/td>/i)[0]));
  if(cells.length<6)continue;
  const match=cells[0].match(/^([0-9A-Z]+)\s+(.+)$/);
  if(!match||!cells[1].match(/^[A-Z]{2}[A-Z0-9]{10}$/)||!cells[3].includes(market))continue;
  const [,code,name]=match;
  let type;
  if(/^00\d{2,4}[A-Z]?$/.test(code))type='ETF';
  else if(/^[1-9]\d{3}$/.test(code)&&!/^91/.test(code)&&!/-DR$/i.test(name))type='普通股';
  else if(/^[1-9]\d{3}[A-Z]\d?$/.test(code)&&(!cells[5]||/^E/.test(cells[5])))type='特別股';
  else continue;
  rows.push([code,name,market,type,type==='ETF'?'ETF':cells[4]||'待分類']);
 }
 return rows;
}
export function checked(rows,previous=snapshot){
 if(!Array.isArray(rows)||rows.some(r=>!Array.isArray(r)||r.length!==5||!r.every(v=>typeof v==='string'&&v.length>0&&v.length<90)||!/^\d{4,6}([A-Z]\d?)?$/.test(r[0])||!['上市','上櫃'].includes(r[2])||!['普通股','特別股','ETF'].includes(r[3])))throw Error('名錄格式不符');
 if(new Set(rows.map(r=>r[0])).size!==rows.length)throw Error('名錄含重複代號');
 for(const market of ['上市','上櫃'])for(const type of ['普通股','特別股','ETF']){
  const count=a=>a.filter(x=>x[2]===market&&x[3]===type).length;
  if(count(rows)<Math.floor(.95*count(previous)))throw Error(market+type+' 名錄疑似不完整');
 }
 const known=new Map(previous.map(r=>[r[0],r[4]]));
 return rows.map(r=>r[4]==='待分類'&&known.has(r[0])?[...r.slice(0,4),known.get(r[0])]:r).sort((a,b)=>a[0].localeCompare(b[0]));
}
export function readList(){
 try{
  const cache=JSON.parse(localStorage.getItem(listKey));
  if(cache?.date>=snapshotDate)return {...cache,rows:checked(cache.rows)};
 }catch{}
 return builtin;
}
export function readStars(){
 try{
  const v=JSON.parse(localStorage.getItem(starsKey));
  if(Array.isArray(v))return [...new Set(v.filter(x=>typeof x==='string'&&/^[0-9A-Z]{4,8}$/.test(x)))];
 }catch{}
 return [];
}
export const toggleStar=(ids,id)=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];
export function searchTW(rows,{text='',market='',type='',sector='',favorites=false},ids=[]){
 const q=norm(text),stars=new Set(ids);
 return rows.filter(([code,name,m,t,s])=>(!favorites||stars.has(code))&&(!market||market===m)&&
  (!type||type===t)&&(!sector||sector===s)&&(!q||norm(code+' '+name).includes(q)));
}
export async function refreshTW(bridge,previous){
 const rows=[];
 for(const [mode,market] of [['2','上市'],['4','上櫃']]){
  let html;
  if(bridge)html=await bridge.postMessage({op:'twDirectory',symbol:mode});
  else{
   const res=await fetch('https://isin.twse.com.tw/isin/C_public.jsp?strMode='+mode,{credentials:'omit',signal:AbortSignal.timeout(25000)});
   if(!res.ok)throw Error('名錄下載失敗');
   const data=await res.arrayBuffer();
   try{html=new TextDecoder('utf-8',{fatal:true}).decode(data)}catch{html=new TextDecoder('big5').decode(data)}
  }
  rows.push(...parseISIN(html,market));
 }
 const date=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 return {rows:checked(rows,previous),date,source:'證交所 ISIN 查詢'};
}
