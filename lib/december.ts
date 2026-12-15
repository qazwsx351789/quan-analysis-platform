import type {Bar} from './engine';
export const days=['一','二','三','四','五'];
export const wd=(d:string)=>(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;
export const div:Record<string,number>={'2019-12-19':2.5,'2020-12-17':2.5,'2021-12-16':2.75,'2022-12-15':2.75,'2023-12-14':3,'2024-12-12':3.999637,'2025-12-11':5.000011};
export type Prices=Record<string,Bar[]>;
const avg=(a:number[])=>a.reduce((x,y)=>x+y,0)/a.length;
export function scan(data:Prices,from:number,to:number,weekly:boolean,income:boolean){
 const codes=Object.keys(data),calendar=data[codes[0]],out=[];
 const years=Array.from({length:to-from+1},(_,i)=>{const y=from+i;return {y,idx:calendar.flatMap((r,j)=>r.date.startsWith(y+'-12')?[j]:[])}});
 const day=(i:number)=>+calendar[i].date.slice(-2);
 for(let a=weekly?0:1;a<=(weekly?4:30);a++)for(let b=weekly?0:a+1;b<=(weekly?4:31);b++){
 const history=years.map(({y,idx})=>{
 let entry=-1;const pairs:number[][]=[];
 for(const i of idx){
 if(weekly){
 if(entry>=0&&wd(calendar[i].date)===b){pairs.push([entry,i]);entry=-1;continue}
 if(entry<0&&wd(calendar[i].date)===a)entry=i;
 }else if(day(i)>=a&&day(i)<=b){if(entry<0)entry=i;else pairs[0]=[entry,i]}
 }
 const trades=pairs.map(([i,j])=>{
 const start=calendar[i].date,end=calendar[j].date;
 const ret=avg(codes.map(s=>{
 const x=data[s][i].open*1.0005,z=data[s][j].open*.9995;
 const cash=income&&s==='2330'?Object.keys(div).reduce((n,d)=>n+(start<d&&d<=end?div[d]:0),0):0;
 return (z*(1-.001425-.003)+cash)/(x*1.001425)-1;
 }));
 return {start,end,ret}
 });
 return {y,trades,r:trades.reduce((v,t)=>v*(1+t.ret),1)-1};
 });
 const v=history.map(h=>h.r).sort((x,y)=>x-y),n=v.length,active=history.filter(h=>h.trades.length).length;
 out.push({a,b,history,active,mean:avg(v),median:(v[Math.floor(n/2)]+v[Math.floor((n-1)/2)])/2,worst:v[0],win:v.filter(x=>x>0).length/n,count:history.reduce((n,h)=>n+h.trades.length,0),trim:n>1?avg(v.slice(0,-1)):null});
 }
 return out.sort((x,y)=>Number(y.active===years.length)-Number(x.active===years.length)||y.mean-x.mean);
}
