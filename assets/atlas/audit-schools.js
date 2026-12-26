'use strict';
// RM3.1 流派的特殊排版。保留原文坐标；沿用原坐标的编辑和收藏。
function classifySchools(parent){
 if(parent.type!=='流派')return;
 const {title,parts}=parent;
 const root=parts[0].price;
 function mark(a,cost){
  a.extra=true;
  a.costText=cost;
  a.search+=' '+cost.toLowerCase()
 }
 // 法术的价格字段常在关键字、专业、威力值之后，也有技能夹在特性描述里。
 if(title==='蛆虫魔法'||title==='能量射击术'||parts.some(x=>x.kind==='tree'&&x.text.includes('威力值'))){
  const names=title==='蛆虫魔法'
   ?'虫群之手 虫寄生 传声虫 虫噬 集群噬咬 祭取术 虫爆术 羽化术 变形记 虫尸术 拜帕的驭船术 斯伯纳克的城建术 蛹转生 虫群召唤术'.split(' ')
   :title==='能量射击术'?['基础能量弹']:[];
  for(let i=parts.length-1;i>=0;i--){
   const original=parts[i];
   const headings=original.kind==='tree'
    ?[...original.text.matchAll(/^(?!关键)([^\n：:。]{1,20})\n(?=(?:(?:关键字|关键词|专业|前提).*\n)*威力值：.*\n价格：)/gm)]
    :[...original.text.matchAll(/^([^\n\r]+)\r?$/gm)].filter(m=>m.index>0&&names.includes(m[1].trim()));
   if(!headings.length)continue;
   const offsets=[original.start,...headings.map(m=>original.start+m.index),original.end];
   const revised=offsets.slice(0,-1).map((start,j)=>{
    const end=offsets[j+1],text=parent.content.slice(start,end);
    const name=j?headings[j-1][1].trim():original.name;
    const price=text.match(/^(?:价格|等级)[:：]\s*([DCBAS]*\+?\d+)/m)?.[1]||root;
    const rank=price.match(/^[DCBAS]+/)?.[0]||'无支线';
    const raw={...abilityTraits(text,parent),...abilityTags(text),支线等级:[rank]};
    const a={...original,id:parent.path+'#'+start,name,start,end,text,price,rank,stage:'',source:'',
     base:Object.fromEntries(groups.map(g=>[g,raw[g]||[]])),
     req:[...new Set([...(parts[0].req||[]),...(text.match(/^(?:前提|需求|前置)[：:].+/gm)||[])])]};
    indexPart(a);
    if(j){
     a.kind='entry';a.hiddenResult=false;
     mark(a,'流派 '+root+' ＋ 技能 '+price)
    }
    return a
   });
   parts.splice(i,1,...revised)
  }
 }
 for(const [i,a] of parts.entries()){
  if(i===0||a.hiddenResult)continue;
  if(a.kind==='tree'){a.hiddenResult=true;continue}
  switch(title){
   case '符咒术':
    mark(a,'流派 '+root+' ＋ '+(/^(丹砂|符纸)/.test(a.name)?'材料 ':'图纸 ')+a.price);
    break;
   case '能量射击术':
    if(a.name==='能量强化')mark(a,'流派 '+root+' · 无需另购');
    if(a.name==='基础能量弹')mark(a,'流派 '+root+' ＋ 技能 '+a.price);
    break;
   case '蛆虫魔法':
    if(a.name==='魔宠')mark(a,'流派 '+root+' · 无需另购');
    else if(i>4)mark(a,'流派 '+root+(a.name==='虫控术'?' ＋ 前置·虫寄生 D+500':'')+' ＋ 技能 '+a.price);
    break;
   case '降龙十八掌':
   case '古典盗贼训练':
    if(a.extra)mark(a,'流派 '+root+(a.kind==='trait'?' · 无需另购':(a.name==='化尸水'?' ＋ 物品 ':' ＋ 技能 ')+a.price));
    break;
   case '六道轮回拳':
    // 六个架势均可独立兑换，全部学会后才可选择升华。
    if(a.price==='免费')mark(a,'六种架势全部习得 ＋ 升华 A+4000 或等值XP · 另有血统和修真前提');
    break;
   case '完美的女仆小姐':
    if(!a.price&&a.extra)mark(a,'流派 D+1000 ＋ 女仆分支 D+500 · 任选一项');
    break;
   case '海军六式':{
    const req=a.text.match(/^前提：掌握“([^”]+)”/m)?.[1];
    const dep=req&&parts.find(x=>x.name===req);
    if(dep)mark(a,'流派 '+root+' ＋ 前置·'+dep.name+' '+dep.price+' ＋ 技能 '+a.price);
    break
   }
   case '时雨苍燕流':
    if(a.name.startsWith('以下所有招式')){a.name='时雨苍燕流总纲';indexPart(a)}
    break
  }
 }
}
