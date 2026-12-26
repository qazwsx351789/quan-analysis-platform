import {build} from 'esbuild';
import fs from 'node:fs';
import {nativeEngine} from './public-engine.mjs';
const guarded=process.argv.includes('--public');
const files={};
if(!process.argv.includes('--public')){
for(const s of ['2330','2454','2303','2412','3008','2395','2603','3037']){
 const path='/data/seasonal/'+s+'.json';
 files[path]=JSON.parse(fs.readFileSync('public'+path));
}
files['/data/2330.json']=JSON.parse(fs.readFileSync('public/data/2330.json'));
}
const result=await build({entryPoints:['main.tsx'],plugins:guarded?[nativeEngine]:[],loader:{'.html':'text'},bundle:true,write:false,minify:true,sourcemap:false,jsx:'automatic',target:'safari16',define:{'process.env.NODE_ENV':'"production"'}});
if(guarded){
 const code=result.outputFiles[0].text;
 if(!code.includes('ql.native.v1')||/sourceMappingURL|未知策略|短期 SMA > 長期 SMA|case ["']donchian["']|github_pat_|BEGIN PRIVATE KEY/.test(code)||Object.keys(files).length)throw Error('Public bundle check failed');
}
const css=fs.readFileSync('app/globals.css','utf8').replace(/^@import.*$/gm,'');
const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
fs.writeFileSync('QuantLab.html','<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>台美股策略研究室</title><style>button,summary{cursor:pointer}body{line-height:1.5}svg{display:inline-block}fieldset{min-width:0}'+css+'</style><div id="root"></div><script>window.snapshots='+JSON.stringify(files).replaceAll('<','\\u003c')+';</script><script>'+js+'</script></html>');

