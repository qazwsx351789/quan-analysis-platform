import {validateBars} from './engine.ts'
import {parse} from './screen.ts'
export async function batch(files,financial){
 const list=new Map()
 for(const file of files){
  try{
   const text=(await file.text()).trim()
   if(financial){
    for(const row of parse(text)){
     if(list.has(row.id))throw Error('重複代號 '+row.id)
     list.set(row.id,row)
    }
   }else{
    const id=file.name.match(/^(\d{4,6})\.csv$/i)?.[1]
    if(!id||list.has(id))throw Error('日線檔名須為代號.csv 且不能重複')
    const [h,...lines]=text.split(/\r?\n/)
    if(h!=='date,open,high,low,close,volume')throw Error('欄位須為 date,open,high,low,close,volume')
    list.set(id,validateBars(lines.map(l=>{
     const [date,...v]=l.split(',')
     if(v.length!==5||v.some(n=>!n.trim()))throw Error('日線資料缺漏')
     const [open,high,low,close,volume]=v.map(Number)
     return {date,open,high,low,close,volume}
    })))
   }
  }catch(e){throw Error(file.name+'：'+e.message)}
 }
 return financial?[...list.values()]:Object.fromEntries(list)
}
