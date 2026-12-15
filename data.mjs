import fs from 'node:fs';
fs.mkdirSync('public/data/seasonal',{recursive:true});
for(const symbol of ['2330','2454','2303','2412','3008','2395','2603','3037']){
 const q=new URLSearchParams({dataset:'TaiwanStockPrice',data_id:symbol,start_date:'2010-11-23',end_date:'2026-04-28'});
 const file='public/data/seasonal/'+symbol+'.json';
 if(!fs.existsSync(file)){
 const r=await fetch('https://api.finmindtrade.com/api/v4/data?'+q,{signal:AbortSignal.timeout(60000)});
 const d=await r.json();
 if(d.status!==200||!d.data?.length)throw Error('FinMind unavailable: '+symbol);
 const rows=d.data.filter(x=>x.open>0&&x.close>0).map(x=>({date:x.date,open:x.open,high:x.max,low:x.min,close:x.close,volume:x.Trading_Volume}));
 fs.writeFileSync(file,JSON.stringify({symbol,rows,adjusted:false,source:'FinMind / TaiwanStockPrice',fetchedAt:new Date().toISOString()}));
 }
 if(symbol==='2330'&&!fs.existsSync('public/data/2330.json')){
 const data=JSON.parse(fs.readFileSync(file));data.rows=data.rows.filter(x=>x.date>='2022-01-01'&&x.date<='2025-12-31');fs.writeFileSync('public/data/2330.json',JSON.stringify(data));
 }
}
