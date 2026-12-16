import fs from 'node:fs';
import assert from 'node:assert/strict';
const bridge=`
export function signals(b:Bar[],id:string,p:Record<string,number>){
 if(id==='buyhold')return b.map(()=>true);
 if(!b.length)return [];
 const idx=strategies.findIndex(s=>s.id===id);
 if(idx<0||b.length>20000)throw Error('請選擇有效的策略及兩萬筆以內的行情');
 const {n=20,m=60,l=9,k=2,a=0,b:upper=70}=p;
 const data=[idx,n,m,l,k,a,upper];
 for(const row of b)data.push(row.close,row.high,row.low,row.volume);
 const result=window.prompt('ql.native.v1',JSON.stringify(data));
 if(!result||result.length!==b.length||/[^01]/.test(result))throw Error('原生引擎未回應，請使用最新 Mac App');
 return Array.from(result,x=>x==='1');
}
`;
export const nativeEngine={name:'native-engine',setup(build){
 build.onLoad({filter:/[\\/]lib[\\/]engine\.ts$/},({path})=>{
  const src=fs.readFileSync(path,'utf8');
  const start=src.indexOf('const sma='),end=src.indexOf('export type Config');
  assert(start>0&&end>start);
  let removed=0;
  const prefix=src.slice(0,start).replace(/^(\['[^']+','[^']+','[^']+',)'[^']+',/gm,(_,head)=>{
   removed++;return head+"'以原生引擎計算。參數範圍與預設值請見下方。',";
  });
  assert.equal(removed,30);
  return {contents:prefix+bridge+src.slice(end),loader:'ts'};
 });
}};
