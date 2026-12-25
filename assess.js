function assess(lines,c){
 const ability='力量 敏捷 耐力 智力 感知 决心 风度 操控 沉着'.split(' ');
 if(!lines.length)return {state:'未注明前提',info:''};
 const fields=c.fields,num=k=>Number(fields[k])||0,info=[];
 let low=false,unknown=false;
 for(const line of lines){
  const raw=line.replace(/^[^：:]*[：:]/,'').trim();
  if(!raw||/或|任选|任一|满足其一|\/|否则/.test(raw)){unknown=true;info.push(line);continue}
  for(const part of raw.split(/[，,、；;。]/).map(x=>x.trim()).filter(Boolean)){
   const m=part.match(/^(?:技能需求|需求|需要|要求|技能)?([\u4e00-\u9fa5]{2,4}?)(?:技能|需求|等级)?\s*(\d+)(?:点|级|以上|\+|才能使用|\.)?$/);
   const key=m?.[1];
   let value;
   if(ability.includes(key)){
    value=['基础','内在','增强','修行',...(fields.开启基因锁?['基因锁']:[]),...(c.columns||[])].reduce((n,p)=>n+num(key+p),0)
   }else if('运动 肉搏 驾驶 枪械 手上功夫 隐藏 求生 白刃 弓箭 学识 电脑 调查 医学 神秘学 科学 动物沟通 感受 胁迫 交际 掩饰'.split(' ').includes(key))value=num(key);
   else{unknown=true;info.push('待核对 '+part);continue}
   const fail=value<Number(m[2]);low||=fail;
   info.push(key+' '+value+' / '+m[2]+(fail?'（不足）':' ✓'))
  }
 }
 return {state:low?'数值不足':unknown||!info.length?'需核对':'数值满足',info:info.join(' · ')}
}
