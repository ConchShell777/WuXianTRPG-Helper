// Run node build-abilities.cjs after updating RM3.1 or the parsing rules.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'books','rm31');
const context=vm.createContext({});
for(const file of ['ability-split','ability-tags','ability-traits','audit-titles','audit-schools','audit-arts','abilities']){
 const filename=path.join(__dirname,file+'.js');
 vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}
const {files}=JSON.parse(fs.readFileSync(path.join(root,'index.json'),'utf8'));
const {pages,rules}=context.buildIndex(files);
const output={version:1,rules,pages:pages.map(({title,path,dir,type,content,notice,parts})=>{
 if(parts.map(a=>a.text).join('')!==content)throw Error('原文分段不完整 '+title);
 return {title,path,dir,type,content,notice,parts:parts.map(a=>{
  const {start,end,name,stage,price,rank,source,req,extra,hiddenResult,costText,breakdown}=a;
  const base=Object.fromEntries(Object.entries(a.tags).filter(([,values])=>values.length));
  return {start,end,name,kind:a.kind,stage,price,rank,source,req,extra,hiddenResult,costText,breakdown,base};
 })};
})};
const data=JSON.stringify(output),dest=path.join(root,'abilities.json');
if(process.argv.includes('--check')){
 if(fs.readFileSync(dest,'utf8')!==data)throw Error('请运行 node build-abilities.cjs 更新技法索引');
}else fs.writeFileSync(dest,data);
console.log(pages.length,'pages,',pages.reduce((s,p)=>s+p.parts.length,0),'parts,',Buffer.byteLength(data),'bytes');
