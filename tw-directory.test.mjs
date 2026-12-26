import assert from 'node:assert/strict';
import {test} from 'node:test';
import {builtin,checked,parseISIN,searchTW,toggleStar,starsKey,listKey,readStars,readList,refreshTW} from './tw-directory.mjs';
const {rows}=builtin;
test('offline snapshot covers both boards, common, preferred and funds',()=>{
 assert.equal(checked(rows).length,2399);
 for(const [market,counts] of [['上市',[1092,27,258]],['上櫃',[903,1,118]]]){
  ['普通股','特別股','ETF'].forEach((type,i)=>assert.equal(searchTW(rows,{market,type}).length,counts[i]));
 }
 assert.ok(!rows.some(x=>x[4]==='待分類'));
 assert.equal(searchTW(rows,{sector:'半導體業',text:'臺積電'})[0][0],'2330');
 assert.equal(searchTW(rows,{market:'上櫃',text:'鈊象'})[0][0],'3293');
 assert.equal(searchTW(rows,{type:'ETF',text:'００５０'})[0][0],'0050');
 assert.equal(searchTW(rows,{text:'00400a'})[0][0],'00400A');
 assert.equal(searchTW(rows,{market:'上櫃',text:'2330'}).length,0);
});
test('favorites reload, no duplicates, removals and stale entries',()=>{
 const data=new Map();
 globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 try{
  let ids=toggleStar(toggleStar([],'0050'),'2330');
  data.set(starsKey,JSON.stringify([...ids,'0050','9999']));
  assert.deepEqual(readStars(),['0050','2330','9999']);
  assert.equal(searchTW(rows,{favorites:true},readStars()).length,2);
  assert.deepEqual(toggleStar(ids,'0050'),['2330']);
  data.set(listKey,JSON.stringify({...builtin,source:'cache'}));
  assert.equal(readList().source,'cache');
  data.set(listKey,JSON.stringify({...builtin,rows:rows.slice(10,20)}));
  assert.equal(readList().source,builtin.source);
  data.set(starsKey,'bad');
  assert.deepEqual(readStars(),[]);
 }finally{delete globalThis.localStorage}
});
const table=r=>r.map(([id,name,board,type,sector])=>'<TR><td bgcolor="#fff">'+id+'　'+name+'</td><td>TW0001101004</td><td>2020/01/01</td><td>'+board+'</td><td>'+sector+'</td><td>'+(type==='ETF'?'CEOGEU':'ESVUFR')+'</td></TR>').join('');
test('ISIN ignores other boards, DR, warrants, ETN and REIT',()=>{
 const entries=['9103','030011','020000','01001T','0050','2887Z1'].map(k=>[k,'測試','上市','普通股','其他業']);
 assert.deepEqual(parseISIN(table(entries),'上市').map(r=>r[0]),['0050','2887Z1']);
 assert.equal(parseISIN(table(entries),'上櫃').length,0);
});
test('only replace after validating both complete responses',async()=>{
 const get=async({op,symbol})=>{
  assert.equal(op,'twDirectory');
  return table(rows.filter(x=>x[2]===(symbol==='2'?'上市':'上櫃')));
 };
 const result=await refreshTW({postMessage:get},rows);
 assert.equal(result.rows.length,rows.length);
 await assert.rejects(refreshTW({postMessage:m=>m.symbol==='2'?get(m):''},rows));
 assert.throws(()=>checked([...rows,rows[0]]));
});
