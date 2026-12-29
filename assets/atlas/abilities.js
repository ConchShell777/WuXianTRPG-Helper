'use strict';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const key='trpg.rm31.abilities.v1';
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const db=read(key)||{stars:{},hidden:{},edits:{}},heroes=read('trpg.characters.v1')?.cards||[];
function save(){try{localStorage.setItem(key,JSON.stringify(db))}catch{alert('本机存储不足，无法保存')}}
const groups='辅助功能 能力类型 共存限制 支线等级 规则特例 功能效果 免疫对象 防护程度 倾向属性 战斗方式 武器倾向 启动动作 消耗资源 持续时间 使用限制'.split(' ');
const cats=['全部','称号','流派','技艺'],modes=['紧凑','摘要','能力','详细'];
let pages=[],rules=[],results=[],chosen,cat=0,mode=1,page=0,negative=false,timer;
const selections=new Map(),all=new Set(),opened=new Set([3,8,9,1]);
const displayName=g=>g==='免疫对象'?'伤害与特殊效果抵抗':g;
const attributes='力量 敏捷 耐力 智力 感知 决心 风度 操控 沉着'.split(' ');
const palettes={
 辅助功能:[
  ['调查与感知','blue','侦查与搜索 特殊感知 追踪定位 情报与读心 知识与鉴定 预知与占卜'],
  ['潜入与伪装','purple','隐匿潜行 伪装欺骗 开锁与陷阱'],
  ['社交与表达','gold','社交交涉 表演艺术 语言与沟通'],
  ['医疗与技术','green','医疗救援 制作与修理 科技与电脑'],
  ['旅行与探索','red','驾驶与载具 野外生存 地形探索']],
 免疫对象:[
  ['伤害防护','green','伤害吸收 伤害减免 火焰 寒冰 雷电 腐蚀'],
  ['不良点数','red',/点数$|^(恐惧|魅惑|麻痹|眩晕)$/],
  ['属性损伤','gold',/属性损伤|属性伤害|属性吸取/],
  ['特殊影响','purple',/空间|心灵|因果|时间|精神控制/],
  ['战斗通用效果','blue',/.+/]]
};
function band(g,v){
 return palettes[g]?.find(([, ,rule])=>typeof rule==='string'?rule.split(' ').includes(v):rule.test(v))
}
function tone(g,v){
 if(g==='倾向属性')return ['red','blue','gold'][Math.floor(attributes.indexOf(v)/3)]||'';
 return band(g,v)?.[1]||''
}
const btn=(action,value,label,on=false)=>'<button data-'+action+'="'+esc(value)+'" class="'+(on?'on':'')+'">'+esc(label)+'</button>';
const words=s=>s.trim().toLowerCase().split(/\s+/).filter(Boolean);
function indexPart(p){
 const edit=db.edits[p.id];
 p.tags=edit?.tags||p.base;
 if(edit?.tags){
  const moved=edit.tags.防护程度.filter(v=>['伤害吸收','伤害减免'].includes(v));
  p.tags={...edit.tags,免疫对象:[...new Set([...edit.tags.免疫对象,...moved])],防护程度:edit.tags.防护程度.filter(v=>!moved.includes(v))}
 }
 p.note=edit?.note||'';
 if(p.features&&!edit?.combined){
  const sets=[p.tags,...p.features.map(x=>x.tags)];
  p.tags=Object.fromEntries(groups.map(g=>[g,[...new Set(sets.flatMap(tags=>tags[g]))]]));
  p.note=[p.note,...p.features.filter(x=>x.note).map(x=>x.name+'：'+x.note)].filter(Boolean).join('\n')
 }
 p.search=null
}
function searchText(p){
 if(p.search!=null)return p.search;
 const searchable=p.text.replace(/(?:升级[：:])?(?:支付|花费)\s*[DCBAS]+\s*[+＋]\s*\d+\s*升级[：:]?\s*$/,'');
 return p.search=[p.parent.title,p.name,p.stage,p.price,p.source,p.costText,searchable,p.note,...Object.values(p.tags).flat()].join(' ').toLowerCase()
}
// RM3.1 撰写规则。总纲与称号同价，技能树中的独立技能使用技艺表。
const titleCosts={D:1000,C:2000,B:4000,A:8000,AA:12000,S:16000};
const artCosts={D:500,C:1000,B:2000,A:4000,S:8000};
function priceParts(file,pieces,type){
 let owner,series,upgrade;
 for(const p of pieces){
  if(p.kind==='reviewed')continue;
  if(p.kind==='training'||file.title==='枪械充能术'&&/^[1-4]级$/.test(p.name)){
   const n=p.level||parseInt(p.name);
   if(!p.level)p.name='枪械充能术 · '+p.name;
   p.feat=true;p.rank='XP';p.price=2*n+'XP';p.source='专长 · 累计 '+n*(n+1)+'XP';continue
  }
  if(file.title==='源石技艺'&&p.name==='粗糙的源石法杖'){
   p.price='100点 + 任意非溶液源石';p.rank='无支线';p.source='材料另计';continue
  }
  if(file.title==='总纲'&&file.dir.endsWith('/操控以太者')&&p.name==='以太'){
   p.price='1000';p.rank='无支线';p.source='资源附带 · 学徒级入门价';continue
  }
  const s=file.content.slice(p.start,p.end).normalize('NFKC');
  const field=s.match(/^(?:兑换价格|价格|费用|兑换价|定价)[ \t]*[:;][ \t?]*(?:\s*(?=[DCBAS]*\s*\+?\d))?([^\n]*)/m);
  const firstLine=s.trim().split('\n')[0];
  if(file.title==='牧师专长'){
   p.rank='无支线';
   if(!p.levels){p.price='按专长类型计费';continue}
   const [lo,hi]=p.levels;
   if(p.stage==='背景专长'){
    p.price=(lo+hi)*(hi-lo+1)+'XP';
    p.source=lo===hi?'直接购买'+lo+'级':'逐级累计'
   }else p.price=(lo===hi?lo:lo+'～'+hi)+'点'+(p.stage==='传奇专长'?'高级':'')+'专精点';
   continue
  }
  const before=file.content.slice(Math.max(0,p.start-60),p.start).normalize('NFKC');
  const cost=before.match(/(?:支付|花费)\s*([DCBAS]+)\s*\+\s*(\d+)\s*升级:?\s*$/);
  const pair=file.title==='半分虚幻的庭师'&&/^(白楼剑|楼观剑)$/.test(p.name);
  if(cost)upgrade=cost[1]+'+'+cost[2];
  else if(!pair)upgrade=null;
  if(upgrade&&(pair||/^分类:.*剑/m.test(s))){
   p.price=upgrade;p.rank=upgrade.split('+')[0];p.stage='';
   p.source=pair?'双剑共同升级价':'升级价';continue
  }
  const evolution=field?.[1]==='见下'&&s.match(/可以花费([DCBAS]+\+\d+)或者(\d+XP)/);
  if(evolution){p.price=evolution[1];p.rank=p.price.split('+')[0];p.source='或 '+evolution[2];continue}
  if(file.title==='武僧专长'){p.price='专长等级 × 12XP';p.rank='无支线';continue}
  if(file.title==='名咏式'&&field?.[1].includes('每级价格等同称号模板')){
   p.price='D+1000';p.rank='D';p.source='入门，每级按称号模板';continue
  }
  if(s.includes('太玄镶华剑技《一级》每招需要花费D+600')){
   p.price='D+600';p.rank='D';p.source='一级每招，整套 CC+3000';continue
  }
  if(file.title==='黑暗修罗道'&&s.includes('九天轮回锁(招式)D+500')){
   p.price='D+500';p.rank='D';p.source='第一道 · 九天轮回锁';continue
  }
  if(p.kind==='series')series=firstLine.replace('系列','');
  const heading=firstLine.match(/^.{1,20}:([DCBAS]+\+\d+)$/)?.[1]||
   firstLine.match(/^([DCBAS]+):.{1,15}\(\+(\d+)\)$/)?.slice(1).join('+')||
   firstLine.match(/^([DCBAS]+):(\d+)分$/)?.slice(1).join('+');
  const amount=heading||(field?field[1].match(/^(?:每式均为)?((?:[DCBAS]{1,3}\s*\+?\s*)?\d+(?:\s*\+\s*\d+XP|XP)?)/i)?.[1]:
   s.match(/^(?:基础枪术掌握 )(\d+)$/m)?.[1]||
   s.match(/^(?:初识重剑|形态:青魔 |一共有八种不同的剑印,加上总纲在内每个都是)([DCBAS]+\+\d+)/m)?.[1]||
   firstLine.match(/^(?:.{1,32}?[ :(-])?([DCBAS]{1,3}\s*\+\s*\d+(?:\+\d+xp)?)(?=\s|[()前需]|$)/i)?.[1]||
   firstLine.match(/^.{1,18}:([DCBAS]\d{3,5})$/)?.[1]||
   firstLine.match(/^(?:.{1,20}-)?(\d{2,6}分|\d+XP)$/i)?.[1]||
   s.match(/^([DCBAS]{1,2})级?\s*[:(]?\s*\+(\d{3,6})/m)?.slice(1).join('+')||
   s.match(/^(?:以下技能每个|.{1,12}:所有技能均为|每一项的价格为)([DCBAS]+\+\d+)/m)?.[1]||
   s.match(/^([DCBAS]\d{3,5}|\d{3,5})$/m)?.[1]||
   s.match(/^(?:[^\n]{1,35}[( :,])?([DCBAS]{1,3}\s*\+\s*\d+)\s*[分)]?\s*:?\s*$/m)?.[1]||
   s.match(/^[^\n。]{1,30}?([DCBAS]{1,3}\s*\+\s*\d+)(?=\s*(?:\)|\n|$))/)?.[1]||
   (p.name.startsWith(file.title)&&p.name.match(/\D(\d{2,6})$/)?.[1]||undefined));
  const explicit=amount?.replace(/\s/g,'').toUpperCase().replace(/^([DCBAS]+)(\d)/,'$1+$2')||
   (field&&/^(免费|无(?:\(|$)|成为.+免费获取)/.test(field[1])?'免费':'');
  if(file.title==='嗑药士兵'&&/分类:药剂/.test(s)){
   p.price='颈环合成';p.rank='无支线';continue
  }
  if(file.title==='魔炮使者'&&/\([\d~]+\)$/.test(p.name)&&!explicit){
   p.rank='无支线';p.price='普通专长经验消耗的两倍';continue
  }
  if(file.title==='花神七式'&&p.name.startsWith('【')){
   p.rank='D';p.price='D+1000';p.source='单招，男性 DD+1200';continue
  }
  if(series&&!explicit&&!field){p.price=series;p.rank=series.split('+')[0];p.source='系列价';continue}
  const rank=explicit?.match(/^[DCBAS]+/)?.[0]||p.stage?.match(/^[DCBAS]+/)?.[0]||
   s.match(/^(?:支线等级|等级|支线|价格)\s*:\s*([DCBAS]{1,3})级?\s*$/m)?.[1]||
   s.split('\n')[0].match(/(?:^|\()([DCBAS]{1,3})级(?:\)|[ :·]|$)/)?.[1];
  if((p.kind==='trait'||['创作术式-睦月','墨子剑法','天位力量'].includes(file.title))&&!field&&!explicit&&owner?.price){
   p.price=owner.price;p.rank=owner.rank;p.source='随该级获得';continue
  }
  const table=type==='技艺'||p.inTree?artCosts:titleCosts;
  const canDefault=!field||/^(?:未注明|默认|见撰写规则|[DCBAS]{1,3}级?)?$/.test(field[1].trim());
  p.price=explicit||(canDefault&&table[rank]?rank+'+'+table[rank]:'');
  p.source=explicit?'':p.price?'默认':'';
  p.rank=explicit&&/^\d|^免费/.test(explicit)?'无支线':rank;
  if(p.kind!=='trait')owner=p
 }
 // 章节导言没有单独的兑换成本，显示首个明确的入门阶段。
 const first=pieces[0],entry=pieces.find(p=>p.price&&!p.inTree&&p.kind!=='trait');
 const lowest=pieces.filter(p=>p.price&&titleCosts[p.rank]&&!p.inTree&&p.kind!=='trait')
  .sort((a,b)=>titleCosts[a.rank]-titleCosts[b.rank])[0];
 if(lowest)for(const p of pieces){
  if(file.title==='驱魔人'&&p.name==='圣经'){
   p.price=lowest.price;p.rank=lowest.rank;p.source='随称号附送';p.gift=true
  }
  if(file.title==='太阳骑士'&&p.name==='核能'||p.kind==='choice'){
   p.price=lowest.price;p.rank=lowest.rank;p.stage='';
   p.source=p.kind==='choice'?'称号入门价 · 升级任选':'资源附带 · 称号入门价';
  }
 }
 if(first&&!first.price&&!first.rank&&entry&&
    !first.inTree&&!/^(?:价格|定价)[：:]/m.test(file.content.slice(0,first.end))){
  first.price=entry.price;first.rank=entry.rank;first.source=entry.source?'入门默认':'入门'
 }
 for(let i=0;i<pieces.length-1;i++){
  const p=pieces[i],next=pieces[i+1];
  if(p.kind==='tree'&&!p.price&&!p.rank&&next.price&&next.inTree){
   p.rank=next.rank;p.price=next.price;p.source='首项'+(next.source||'')
  }
 }
}
function sumCosts(lines){
 let branches='',points=0,xp=0;
 for(const [,value] of lines){
  if(value==='免费')continue;
  const m=value.match(/^(?:([SABCD]+)\+)?(\d+)(分|XP)?(?:\+(\d+)XP)?$/i);
  if(!m)return '';
  branches+=m[1]||'';
  if(m[3]?.toUpperCase()==='XP')xp+=+m[2];else points+=+m[2];
  xp+=Number(m[4]||0)
 }
 const order='SABCD';
 branches=[...branches].sort((a,b)=>order.indexOf(a)-order.indexOf(b)).join('');
 return [branches,points,xp&&xp+'XP'].filter(Boolean).join('+')
}
// 保留原始标价和等级。累计费用仅用于展示，不回写原文或角色卡。
function unlockCosts(parent){
 const parts=parent.parts;
 const main=parent.type==='称号'||parent.type==='流派';
 const stages=parts.filter(a=>!a.inTree&&a.price&&(
  a.kind==='level'||/^(?:技能树[：:]|能量池[：:])/m.test(a.text)&&a.kind==='entry'&&!/入门/.test(a.source||'')
 ));
 const ladder=[];
 for(const a of stages){
  if(!ladder.some(x=>x.rank===a.rank))ladder.push(a)
 }
 const separateTree=parent.dir.endsWith('/操控以太者')&&!parent.title.endsWith('总纲')||
  parent.dir.endsWith('/牧师')&&parent.title==='技能树';
 if(separateTree){
  const root=pages.find(p=>p.title===(parent.title==='技能树'?'牧师':'以太操纵者：总纲'));
  ladder.splice(0,ladder.length,...(root?.ladder||[]))
 }
 parent.ladder=ladder;
 const skills=new Map();
 let level,tree,inside=false;
 for(const a of parts){
  if(stages.includes(a)){level=a;inside=false;tree=null;continue}
  if(a.kind==='tree'){
   inside=true;tree=a.stage?.replace('级','')||a.name.match(/([DCBAS]+)级/)?.[1];
   if(a.text.trim().split('\n').length<3){a.hiddenResult=true;continue}
  }
  const given=a.gift||a.kind==='choice'||/附带|随该级获得|随技艺获得/.test(a.source||'');
  const item=/^(?:分类|种类)[:：]/m.test(a.text)&&/^(?:体积|基本属性|武器基本属性)[:：]/m.test(a.text);
  const independent=parent.title==='玲珑骰'&&a.source==='另购骰子';
  const training=parent.title==='枪械充能术'&&!a.feat&&a.kind==='entry';
  const artTree=parent.type==='技艺'&&a.inTree&&!a.feat&&!training&&
   !(parent.title==='焚城枪法'&&/^(强化:|掌握|精通)/.test(a.name));
  const taichi=parent.title==='太极拳'&&parts.indexOf(a)>=4;
  const extra=given||independent||training||taichi||artTree||separateTree||
   main&&a!==parts[0]&&(inside||a.inTree||item||level&&a.kind==='entry'||a.kind==='training');
  if(!extra)continue;
  a.extra=true;
  const lines=[];
  let uncertain=false;
  if(main){
   const target=given&&a.kind!=='trait'?ladder[0]:
    a.kind==='trait'?level:
    ladder.find(x=>x.rank===tree||x.name.length>1&&a.inTree&&a.text.includes('前提：'+x.name))||
    ladder.find(x=>x.rank===a.text.match(/(?:拥有|需求)([DCBAS]+)级/)?.[1])||
    ladder.find(x=>x.rank===a.name.match(/([DCBAS]+)级/)?.[1])||
    (item?ladder[0]:ladder.find(x=>x.rank===a.rank))||ladder[0];
   if(target){
    const end=ladder.findIndex(x=>x.rank===target.rank);
    for(const x of ladder.slice(0,end+1))lines.push([parent.type+(x.rank==='无支线'?'入门':x.rank+'级'),x.price])
   }else if(parts[0].price&&parts[0].source?.includes('入门'))lines.push([parent.type+'入门',parts[0].price]);
   else uncertain=true
  }else if(independent||given)lines.push(['技艺',parts[0].price]);
  else if(artTree){
   const prices={'铁球回转':['D+500','C+2000','B+4000','A+8000'],'焚城枪法':['D+800','C+1600','B+3200','A+6400']}[parent.title];
   const n='DCBA'.indexOf(a.rank?.[0]);
   if(parent.title==='太玄镶华剑谱')lines.push(['剑谱',parts[0].price]);
   else if(prices&&n>=0)prices.slice(0,n+1).forEach((price,i)=>lines.push(['DCBA'[i]+'级技艺',price]));
   else uncertain=true
  }else if(training){
   const n=Number(a.text.match(/枪械充能术(\d)级|(\d)级基础枪械充能术/)?.slice(1).find(Boolean));
   if(n)lines.push(['枪械充能术专长',n*(n+1)+'XP']);else uncertain=true;
   if(a.text.includes('能量弹射击技巧'))uncertain=true
  }
  if(taichi){
   const index=parts.slice(0,4).findIndex(x=>a.text.includes(x.name));
   if(index<0)uncertain=true;
   else for(const x of parts.slice(0,index+1))lines.push([x.name,x.price])
  }
  const unlock=lines.splice(0);
  const rootCost=sumCosts(unlock);
  const rootLabel=main?parent.type:training?'专长':'技艺';
  if(unlock.length)lines.push([rootLabel,rootCost||'待核对']);
  const prereqs=new Set();
  for(const line of a.text.match(/^(?:前提|需求|前置)[：:].+/gm)||[]){
   if(/或|任选/.test(line)){uncertain=true;continue}
   for(const token of line.slice(3).split(/[，,、；。]/)){
    const dep=skills.get(token.trim().replace(/^(?:需求|拥有|习得|学会)+/,''));
    if(dep){
     for(const prev of dep.prereqs)prereqs.add(prev);
     prereqs.add(dep)
    }
   }
  }
  a.prereqs=prereqs;
  for(const dep of prereqs)lines.push(['前置·'+dep.name,dep.price]);
  if(a.source==='双剑共同升级价'){
   lines.push(['白楼剑','D+1000'],['楼观剑','D+1000']);
   if(a.rank==='BC')lines.push(['首次共同升级','CD+2000'])
  }
  if(a.source==='升级价'){
   for(const prev of parts.slice(0,parts.indexOf(a)).reverse()){
    lines.unshift([prev.name,prev.price]);
    if(prev.source!=='升级价')break
   }
  }
  if(!given)lines.push([item||independent?'物品':a.kind==='training'?'专长累计':'技能',a.kind==='training'?a.level*(a.level+1)+'XP':a.price]);
  a.costText=lines.map(([k,v])=>k+' '+(v||'待核对')).join(' ＋ ')+(given?' · 无需另购':'');
  if(uncertain)a.costText+=(lines.length?' · ':'')+'前置待核对';
  a.breakdown=unlock.length>1?unlock.map(([k,v])=>k+' '+v).join(' ＋ '):'';
  a.search+=' '+a.costText.toLowerCase();
  if(!given)skills.set(a.name.replace(/\([DCBAS]+\+\d+\)$/,''),a)
 }
}
// 保留原始段落 ID 以兼容旧收藏和编辑，仅在展示层合并同级特性。
function groupTitleFeatures(parent){
 if(parent.type!=='称号')return;
 const rows=[];
 for(const part of parent.parts){
  const level=rows.at(-1);
  if(part.kind==='trait'&&part.source==='随该级获得'&&level?.kind==='level'&&
     !level.extra&&!level.hiddenResult&&level.stage===part.stage){
   (level.features??=[]).push(part);
   level.end=part.end;
  }else rows.push(part)
 }
 for(const level of rows)if(level.features){
  level.text=parent.content.slice(level.start,level.end);
  indexPart(level)
 }
 parent.parts=rows
}
function visible(a){return !a.hiddenResult&&(!a.extra||$('includeExtras').checked)}
function build(file,notice=''){
 const [section,type]=file.dir.split('/');
 if(section!=='资源部分'||cats.indexOf(type)<1||!file.content)return;
 const prefix=file.dir.split('/').at(-1);
 const title=file.title==='总纲'?(prefix==='操控以太者'?'以太操纵者':prefix)+'：总纲':file.title;
 const parent={...file,title,notice,type,id:file.path,parts:[]};
 const pieces=splitAbilities(file);
 priceParts(file,pieces,type);
 const req=s=>s.match(/^(?:兑换前提|学习前提|前提|需求|前置|要求)[：:].+/gm)||[];
 const baseline=req(file.content.slice(0,pieces[1]?.start));
 for(const part of pieces){
  const text=file.content.slice(part.start,part.end);
  const traits=abilityTraits(text,file);
  const raw={...traits,...abilityTags(text)};
  if(part.feat||file.title==='牧师专长'||file.title==='武僧专长')raw.能力类型=[...new Set([...raw.能力类型,'专长'])];
  if(part.gift)raw.能力类型.unshift('随称号附送');
  if(part.source==='随技艺获得')raw.能力类型.unshift('随技艺获得');
  const {price,rank}=part;
  raw.支线等级=[rank||(/^\d/.test(price)?'无支线':'未注明')];
  if(/XP/i.test(price+' '+(part.source||''))){
   if(rank==='无支线'||!rank)raw.支线等级=['XP'];
   else if(rank!=='XP')raw.支线等级.push('XP')
  }
  const hiddenResult=file.title==='死灵法师'&&part.name==='造物'||
   file.title==='葵花宝典/辟邪剑法'&&part.name==='辟邪剑谱'||
   file.title==='少林七十二绝技'&&part.name==='少林七十二艺'||
   file.title==='枪械充能术'&&pieces.indexOf(part)<2||
   file.title==='牧师专长'&&!part.levels;
  const p={...part,text,parent,price,hiddenResult,id:file.path+'#'+part.start,req:[...new Set([...baseline,...req(text)])],base:Object.fromEntries(groups.map(g=>[g,raw[g]||[]]))};
  indexPart(p);parent.parts.push(p)
 }
 if(parent.parts.length){
  unlockCosts(parent);
  if(type==='称号')classifyTitles(parent);
  if(type==='流派')classifySchools(parent);
  if(type==='技艺')classifyArts(parent);
  pages.push(parent)
 }
}
function filters(){
 const box=$('facets'),y=box.scrollTop;
 const onlyIgnored=$('status').selectedIndex===3;
 const renderGroup=i=>{
  const g=groups[i];
  const counts=new Map();
  const dynamic=all.has(i);
  for(const p of dynamic?results:pages){
   const inCategory=(!cat||p.type===cats[cat])&&!Favorites.hidden('art',p.id,onlyIgnored);
   for(const a of dynamic?p.hits:p.parts){
    const include=dynamic||inCategory&&visible(a);
    for(const v of new Set(a.tags[g]))counts.set(v,(counts.get(v)||0)+Number(include))
   }
  }
  const option=([v,n])=>{
   const k=i+':'+v;
   return '<button class="'+tone(g,v)+(selections.has(k)?' on':'')+'" data-pick="'+esc(k)+'">'+(selections.get(k)===false?'排除 ':'')+esc(v)+'<i>'+n+'</i></button>'
  };
  const rows=[...counts].sort((a,b)=>b[1]-a[1]);
  let html='';
  if(g==='倾向属性'){
   html='<small>生理 · 心智 · 社交（按行）</small><div class="matrix">'+attributes.map((v,j)=>counts.has(v)?option([v,counts.get(v)]).replace('<button ','<button style="grid-column:'+(j%3+1)+';grid-row:'+(Math.floor(j/3)+1)+'" '):'').join('')+'</div>'+rows.filter(([v])=>!attributes.includes(v)).map(option).join('')
  }else if(palettes[g]){
   for(const section of [...palettes[g],undefined]){
    const entries=rows.filter(([v])=>band(g,v)===section);
    if(entries.length)html+='<small class="band">'+(section?.[0]||'其他')+'</small>'+entries.map(option).join('')
   }
  }else{
   if(g==='支线等级'){
    const order=['无支线','XP','D','C','B','A','AA','S','未注明'];
    rows.sort(([a],[b])=>order.indexOf(a)-order.indexOf(b))
   }
   html=rows.map(option).join('')
  }
  const child=g==='战斗方式'?renderGroup(10):g==='免疫对象'?renderGroup(7):'';
  if(!counts.size&&!child&&!dynamic)return '';
  return '<details data-group="'+i+'" '+(opened.has(i)?'open':'')+'><summary>'+displayName(g)+'<small>'+counts.size+'</small></summary>'+atlasMatchMode(i,all.has(i))+'<div class="options">'+html+'</div>'+child+'</details>'
 };
 box.innerHTML=[3,8,9,1,0,2,4,5,6,11,12,13,14].map(renderGroup).join('');
 box.querySelectorAll('details').forEach(d=>d.ontoggle=()=>{
  const i=+d.dataset.group;if(d.isConnected)d.open?opened.add(i):opened.delete(i)
 });box.scrollTop=y
}
function apply(){
 Favorites.newQuery();
 const q=words($('q').value),status=$('status').selectedIndex,hero=heroes[$('hero').value],fit=$('fit').value;
 $('fit').hidden=!hero;
 const tests=groups.map((g,i)=>{
  const list=[...selections].filter(([k])=>k.startsWith(i+':'));
  const pos=list.filter(x=>x[1]).map(x=>x[0].slice((''+i).length+1)),neg=list.filter(x=>!x[1]).map(x=>x[0].slice((''+i).length+1));
  if(list.length)return a=>!neg.some(v=>a.tags[g].includes(v))&&(!pos.length||pos[all.has(i)?'every':'some'](v=>a.tags[g].includes(v)))
 }).filter(Boolean);
 results=[];
 for(const p of pages){
  if(cat&&p.type!==cats[cat]||Favorites.hidden('art',p.id,status===3)||status===1&&!db.stars[p.id])continue;
  p.hits=p.parts.filter(a=>{
   if(!visible(a))return false;
   if(status===2||status>=4){
    const saved=[db.stars[a.id],...(a.features||[]).map(f=>db.stars[f.id])];
    if(status===2?!saved.some(Boolean):![db.stars[p.id],...saved].flat().includes($('status').value.slice(7)))return false
   }
   if(!tests.every(t=>t(a))||!q.every(w=>w.startsWith('-')?!searchText(a).includes(w.slice(1)):searchText(a).includes(w)))return false;
   a.fit=hero?assess(a.req,hero):null;
   return !hero||!fit||(fit==='possible'?a.fit.state!=='数值不足':a.fit.state===fit)
  });
  if(q.length)p.hits.sort((a,b)=>Number(q.includes(b.name.toLowerCase()))-Number(q.includes(a.name.toLowerCase())));
  if(p.hits.length)results.push(p)
 }
 $('cats').innerHTML=cats.map((v,i)=>btn('cat',i,v,i===cat)).join('');
 $('chips').innerHTML=[...selections].map(([k,on])=>btn('pick',k,(on?'':'排除 ')+k.slice(k.indexOf(':')+1)+' ×')).join('');
 $('costHint').hidden=!$('includeExtras').checked;
 $('extraState').textContent=$('includeExtras').checked?'已开启':'已关闭';
 $('count').textContent=results.length+' 项 · '+results.reduce((n,p)=>n+p.hits.length,0)+' 段';
 $('done').textContent='查看 '+results.length+' 项';
 filters();page=0;chosen=results[0]?.hits[0];draw();reader()
}
function label(a){
 const cost=a.extra?a.costText:a.price&&!a.name.includes(a.price)&&a.price;
 return [...new Set([a.stage,a.name,cost&&cost+(a.source?'（'+a.source+'）':'')].filter(Boolean))].join(' · ')||a.parent.title
}
function tags(a){
 return groups.flatMap((g,i)=>a.tags[g].filter(v=>v!=='未注明').map(v=>'<i class="tag '+(tone(g,v)||(i===5?'combat':''))+'">'+esc(v)+'</i>')).slice(0,10).join('')
}
function intro(p){return p.notice?'<div class="fitInfo">'+esc(p.notice)+'</div>':''}
function draw(){
 $('modes').innerHTML=modes.map((v,i)=>btn('mode',i,v,i===mode)).join('');
 const size=mode===3?5:20;
 const list=$('list');
 list.innerHTML=results.slice(page*size,(page+1)*size).map(p=>{
  const hits=p.hits.slice(0,mode===2?undefined:mode===1?2:1);
  return '<div class="card '+(chosen?.parent===p?'selected':'')+'" data-parent="'+esc(p.id)+'"><div class="row"><button class="name" data-open="'+p.hits[0].id+'">'+esc(p.title)+'</button><small>'+esc(p.dir.split('/').slice(1).join(' · '))+'</small>'+Favorites.buttons('art',p.id,p.title,true,p.path,p.type)+Favorites.ignoreButton('art',p.id,p.title)+'</div>'+
   hits.map(a=>'<button class="hit" data-open="'+a.id+'"><b>'+esc(label(a))+'</b> '+esc(a.fit?.state||'')+(mode===1||mode===2?'<span>'+esc(a.note||a.text.trim().slice(0,135)+(a.text.trim().length>135?'…':''))+'</span>':'')+tags(a)+'</button>').join('')+
   (mode===3?intro(p)+'<div class="original">'+esc(p.parts.filter(visible).map(a=>a.text).join(''))+'</div>':p.hits.length>hits.length?btn('expand',p.id,'查看全部 '+p.hits.length+' 段'):'')+'</div>'
 }).join('')+(results.length?'<div class="page">'+(page?btn('page',page-1,'上一页'):'')+(page+1)+' / '+Math.ceil(results.length/size)+(results.length>(page+1)*size?btn('page',page+1,'下一页'):'')+'</div>':'<div class="empty">没有匹配的能力 '+btn('reset',1,'重置')+'</div>');
 list.scrollTop=0
}
function reader(){
 const root=$('reader'),a=chosen;
 if(!a){resourceFind();root.innerHTML='';return}
 const p=a.parent,hero=heroes[$('hero').value],fit=hero?assess(a.req,hero):null;
 root.innerHTML='<div class="top"><div class="row"><button class="back">‹ 返回</button><b>'+esc(p.title)+'</b>'+Favorites.ignoreButton('art',p.id,p.title)+'</div><details id="toc"><summary>能力目录 · '+p.parts.length+' 段</summary>'+
 p.parts.map(x=>'<button data-open="'+x.id+'" class="'+(x===a?'on ':'' )+(p.hits.includes(x)?'match':'')+'">'+esc(label(x))+'</button>').join('')+'</details>'+
 '<div class="meta">'+esc(label(a))+'</div>'+(a.breakdown?'<small>'+esc(a.breakdown)+'</small>':'')+(fit?'<small>前提初筛 · '+esc(fit.state+' '+fit.info)+'</small>':'')+'</div>'+
 intro(p)+'<div class="reading"><div class="original">'+esc(p.content.slice(0,a.start))+'<span class="activeText">'+esc(a.text)+'</span>'+esc(p.content.slice(a.end))+'</div></div>'+
 '<div class="actions">'+Favorites.buttons('art',p.id,p.title,false,p.path,p.type)+btn('edit',1,'编辑摘要与标签')+'<a target="_blank" rel="noopener" href="books/rm31/'+encodeURI(p.path)+'">查看原文 ↗</a></div>';
 linkRuleTerms(root.querySelector('.original'),rules);
 const r=root.querySelector('.reading');
 r.scrollTop=root.querySelector('.activeText').getBoundingClientRect().top-r.getBoundingClientRect().top-30
 resourceFind(r.querySelector('.original'),r,root.querySelector('#toc'))
}
let artGroups=[];
function statusOptions(){
 const s=$('status'),old=s.value;s.options.length=4;
 for(const name of artGroups)s.add(new Option('收藏 · '+name,'folder:'+name));
 s.value=old;if(s.selectedIndex<0)s.selectedIndex=0
}
function reset(){
 $('includeExtras').checked=false;
 cat=0;selections.clear();all.clear();negative=false;$('negative').classList.remove('on');
 $('status').selectedIndex=$('hero').selectedIndex=$('fit').selectedIndex=0;$('q').value='';apply()
}
function edit(){
 $('note').value=chosen.note;
 $('fields').innerHTML=groups.map(g=>'<label>'+displayName(g)+'<input value="'+esc(chosen.tags[g].join(' '))+'"></label>').join('');
 $('editor').showModal()
}
function commit(value){
 if(value)db.edits[chosen.id]={...value,combined:!!chosen.features};else delete db.edits[chosen.id];
 save();indexPart(chosen);$('editor').close();const y=$('list').scrollTop;draw();$('list').scrollTop=y;reader()
}
if(typeof document!=='undefined'){
Favorites.onIgnore(apply);
$('editForm').onsubmit=e=>{e.preventDefault();commit({note:$('note').value.trim(),tags:Object.fromEntries([...$('fields').querySelectorAll('input')].map((el,i)=>[groups[i],[...new Set(el.value.split(/[\s、，,]+/).filter(Boolean))]]))})};
$('restore').onclick=()=>commit(null);$('cancel').onclick=()=>$('editor').close();
$('filtersBtn').onclick=()=>document.body.classList.add('filtering');
$('done').onclick=()=>document.body.classList.remove('filtering');
$('negative').onclick=()=>{negative=!negative;$('negative').classList.toggle('on',negative)};
$('includeExtras').onchange=apply;
$('reset').onclick=reset;
$('q').oninput=()=>{clearTimeout(timer);timer=setTimeout(apply,180)};
$('fit').onchange=$('hero').onchange=$('status').onchange=apply;
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(b.classList.contains('back'))document.body.classList.remove('readingItem');
 if(d.reset)reset();
 if(d.cat!=null){cat=+d.cat;apply()}
 if(d.mode!=null){mode=+d.mode;page=0;draw()}
 if(d.page!=null){page=+d.page;draw()}
 if(d.pick){if(!selections.delete(d.pick))selections.set(d.pick,!negative);apply()}
 if(d.all!=null){if(all.has(+d.all)===(d.match==='all'))return;d.match==='all'?all.add(+d.all):all.delete(+d.all);apply()}
 if(d.open||d.expand){
  const p=pages.find(x=>x.id===(d.expand||d.open.split('#')[0]));
  chosen=p.parts.find(x=>x.id===d.open)||p.hits[0];
  document.body.classList.toggle('readingItem',matchMedia('(max-width:1050px)').matches);reader();
  $('toc').open=!!d.expand||!!b.closest('#toc');
  document.querySelectorAll('.card').forEach(c=>c.classList.toggle('selected',c.dataset.parent===p.id))
 }
 if(d.edit)edit()
});

Favorites.connect((state,initial)=>{
 artGroups=state.groups;
 db.stars=Object.fromEntries(Object.entries(state.entries).filter(([id])=>id.startsWith('art:')).map(([id,e])=>[id.slice(4),e.groups]));
 statusOptions();
 if(!initial&&$('status').selectedIndex)apply()
});
init().catch(e=>{
 console.error(e);
 $('list').textContent='技法图鉴加载失败，请检查本地服务。';
 const retry=document.createElement('button');
 retry.textContent='重新加载';retry.className='primary';
 retry.onclick=()=>location.reload();$('list').append(retry)
});
}
function buildIndex(files){
 pages=[];
 rules=files.filter(f=>/^n(699|700)\.htm$/.test(f.path)).map(f=>({...f,path:'books/rm31/'+f.path}));
 const notice=files.find(f=>f.dir==='资源部分/技艺'&&f.title==='乐子能力组');
 for(const f of files)if(f!==notice)build(f,f.dir.startsWith('资源部分/技艺/乐子能力组')?notice?.content:'');
 for(const p of pages)for(const a of p.parts)a.search=null;
 return {pages,rules}
}
function restoreIndex(data){
 if(data.version!==1||!data.pages?.length||!data.rules)throw Error('技法索引版本不匹配');
 for(const parent of data.pages){
  parent.id=parent.path;
  for(const a of parent.parts){
   a.parent=parent;a.id=parent.path+'#'+a.start;
   a.text=parent.content.slice(a.start,a.end);
   a.base=Object.fromEntries(groups.map(g=>[g,a.base[g]||[]]));
   indexPart(a)
  }
 }
 pages=data.pages;rules=data.rules
}
async function loadBookJSON(name,timeout){
 const controller=new AbortController();
 const deadline=setTimeout(()=>controller.abort(),timeout);
 try{
  const res=await fetch('books/rm31/'+name+'.json',{signal:controller.signal});
  if(!res.ok)throw Error(res.status);
  return await res.json()
 }finally{clearTimeout(deadline)}
}
async function init(){
 heroes.forEach((c,i)=>$('hero').add(new Option(c.fields.姓名||'未命名角色',String(i))));
 statusOptions();
 try{
  restoreIndex(await loadBookJSON('abilities',8000))
 }catch(e){
  console.warn('技法索引不可用，改用规则书原文解析',e);
  $('list').textContent='技法索引未能载入，正在从规则书恢复…';
  buildIndex((await loadBookJSON('index',15000)).files)
 }
 pages.forEach(groupTitleFeatures);
 window.keepAtlasQuery(()=>({cat,mode,negative,selections,all,opened}),s=>{
  ;({cat,mode,negative}=s)
  $('negative').classList.toggle('on',negative)
  s.selections.forEach(([k,v])=>selections.set(k,v))
  all.clear();opened.clear()
  s.all.forEach(v=>all.add(v));s.opened.forEach(v=>opened.add(v))
 })
 apply()
}
