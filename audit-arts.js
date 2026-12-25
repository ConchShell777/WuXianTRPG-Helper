'use strict';
// RM3.1 技艺页中的总纲与招式。仅在同页有明确购买/使用限制时建立依赖；
// 像六脉神剑、花神七式这样允许单独购买的合集仍展示单招。
function classifyArts(parent){
 if(parent.type!=='技艺')return;
 const {title,parts}=parent;
 const roots={
  '疯狂的子弹':0,'木叶体术（忍术）':0,'雷电神腿':0,'近战施法者':0,
  '斗流血法':0,'破坏杀':0,'劲柔拳':1,'现代魔法':0,'吕布能力组':0,
  '源石技艺':0,'饕餮盛宴':0,'言灵':1,'波动拳':0,'逍遥剑法':1,'杀威棒':1,
  '泰坦八法':0,'三球法术':0,'BGM':0,'生体自构法':0
 };
 const root=Object.hasOwn(roots,title)?parts[roots[title]]:null;
 const prior=new Map(),chains=new Map();
 const clean=s=>s.normalize('NFKC').replace(/\s*[:(]?\s*[DCBAS]+\+\d+\)?$/,'').trim();
 for(const [i,a] of parts.entries()){
  const name=clean(a.name);
  const req=[...a.text.normalize('NFKC').split(/\n\s*\n/)[0].matchAll(/^(?:需求|前提|要求|前提技能|先决条件):([^\n]+)/gm)].map(m=>m[1]).join(',');
  const deps=new Set();
  let note='',free=false;
  if(root&&i>roots[title]){
   deps.add(root);
   if(title==='斗流血法'&&name==='扎普牌打火机')free=true;
   if(title==='泰坦八法')note='兑换时可免费选两招';
   if(title==='源石技艺'&&a.price==='免费')note='感染条件见原文';
  }
  // 主干等级自身的前置不使它变成附属招式。
  if(req&&!/或者|任选|任意|或|\/|无需/.test(req)&&!['楷覆功','九玄大法','九死邪功','无敌风火轮'].includes(title)){
   for(const [n,p] of prior){
    if(n===name||n.length<2||!req.includes(n)||n===title&&p.source?.includes('入门'))continue;
    if(!req.split(/[,、。;]/).some(x=>x.replace(/^(?:同时|已|习得|学习|掌握|拥有|学会|需求|“)+/,'').startsWith(n)))continue;
    for(const d of chains.get(p)||[])deps.add(d);
    deps.add(p);
   }
  }
  if(!a.hiddenResult&&!a.extra&&deps.size){
   const list=[...deps].map(x=>[x.name,x.price]);
   const total=sumCosts(list);
   a.extra=true;
   a.costText=(total?'技艺 '+total:'前置待核对')+
    (free?' · 随附，无需另购':' ＋ '+(/^(?:体积|分类)[：:]/m.test(a.text)?'物品 ':'技能 ')+(a.price||'待核对'))+
    (note?' · '+note:'');
   a.breakdown=list.map(([n,v])=>clean(n)+' '+(v||'待核对')).join(' ＋ ');
  }
  if(title==='DOTA能力组'&&i>=5){
   const tiers=['D','C','B','A'],end=tiers.indexOf(a.rank);
   const list=end<0?[]:parts.slice(1,end+2).map(p=>[p.stage,p.price]);
   a.extra=true;
   a.costText=list.length?'技艺 '+sumCosts(list)+' ＋ 技能 '+parts[end+1].price+'（当级可免费任选一个）':'能力组等级待核对';
   a.breakdown=list.map(([n,v])=>n+' '+v).join(' ＋ ');
  }
  if(title==='魔炮使者'&&i>=6&&!a.extra){
   a.extra=true;
   const n=Number(a.name.match(/\((\d)/)?.[1]||1);
   const list=parts.slice(1,n+1).map(p=>[p.name,p.price]);
   a.costText='技艺 '+sumCosts(list)+' ＋ '+(a.price||'费用待核对')+' · 咒字及专长前提见原文';
   a.breakdown=list.map(([n,v])=>n+' '+v).join(' ＋ ');
  }
  if(a.extra&&a.costText)a.search=(a.search||'')+' '+a.costText.toLowerCase();
  chains.set(a,deps);
  if(!a.hiddenResult&&a.price&&name)prior.set(name,a);
 }
}
