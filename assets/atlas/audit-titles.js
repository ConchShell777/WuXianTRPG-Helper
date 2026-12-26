// RM3.1：称号正文与独立的专属技能、职业分支页面分开处理。
function classifyTitles(parent){
 if(parent.type!=='称号')return;
 const {title,parts,dir}=parent;
 const root=dir.split('/').at(-1);
 const ranks=['D','C','B','A','AA','S'];
 const cumulative=(rank,withAA=false)=>{
  if(!ranks.includes(rank))return '';
  const steps=ranks.slice(0,ranks.indexOf(rank)+1).filter(r=>r!=='AA'||withAA||rank==='AA');
  return sumCosts(steps.map(r=>[r,r+'+'+titleCosts[r]]))
 };
 const secondary=root==='紫霄狂雷'&&!title.endsWith('：总纲');
 const variant=root==='武僧'&&!['武师','武僧技能树','武僧专长'].includes(title);
 const route=dir.includes('/卢恩米德加兹冒险者')&&!title.endsWith('：总纲');
 const afterLevels={'灵魂触发者':4,'吟游诗人':5,'药膳师':4,'情报员':4,'未来人':4,'天官':4,'老法师':4,'氙釹宗':5,'拉斯塔万学派法师':3,'宝石工匠':3,'医道武神经':5}[title];
 let levels=0,treeRank='';
 for(const a of parts){
  if(a.kind==='level')levels++;
  if(a.kind==='tree')treeRank=a.stage?.replace('级','')||'';
  if(a.hiddenResult)continue;
  const assign=(cost)=>{
   a.extra=true;a.costText=cost;a.breakdown='';
   a.search+=' '+cost.toLowerCase()
  };
  const rank=(a.inTree&&treeRank)||a.stage?.match(/^([DCBAS]+)级/)?.[1]||a.rank;
  const base=cumulative(rank);
  if(title==='武僧技能树'){
   if(!a.start||a.name.startsWith('以下均价'))a.hiddenResult=true;
   else assign('武僧 '+(base||'待核对')+' ＋ 技能 '+(a.price||'待核对'));
   continue
  }
  if(title==='武僧专长'){assign('武僧 D+1000 ＋ 专长等级 × 12XP');continue}
  if(title==='神术领域'){
   if(!a.start)a.hiddenResult=true;
   else assign('牧师 '+(base||'待核对')+' · 随领域获得，无需另购');
   continue
  }
  if(title==='牧师专长'){
   if(a.stage==='背景专长')continue;
   assign('牧师 '+cumulative(a.stage==='传奇专长'?'B':'C')+' ＋ 专长 '+a.price);
   continue
  }
  if(secondary||variant||route){
   const path=parts.filter(x=>!x.inTree&&(x.kind==='level'||secondary&&x.kind==='entry')&&ranks.indexOf(x.rank)<=ranks.indexOf(rank));
   const branch=sumCosts(path.map(x=>[x.name,x.price]))||'待核对';
   const cost=secondary?'紫霄狂雷总纲 '+(base||'待核对')+' ＋ 分支 '+branch:
    variant?'武僧 D+1000 ＋ 变体 '+branch:'冒险者路线 '+(base||'待核对');
   assign(cost+(a.inTree?' ＋ 技能 '+(a.price||'待核对'):''));
   continue
  }
  if(title==='懒人生存手册'&&a.kind==='entry'&&a.start&&/^特性[：:]/m.test(a.text)){
   a.extra=false;a.costText='';a.breakdown='';continue
  }
  if(a.extra)continue;
  if(a.kind==='trait'){assign('称号 '+(base||'待核对')+' · 随该级获得');continue}
  if(title==='FLAG'&&a.name.startsWith('每个模因')||title==='药剂师'&&a.name.startsWith('范围')||a.kind==='level'&&a.text.trim().length<=4||title==='记忆猎人'&&a.text.trim().endsWith('Rank')){
   a.hiddenResult=true;continue
  }
  if(title==='一拳超人'){
   if(!a.start){a.price='D+1000';a.source='入门';a.tags.支线等级=['D']}
   if(a.name==='光头披风服')assign('称号 D+1000 ＋ 物品 500');
  }
  if(title==='仿术'&&a.start){
   const value=a.text.split(/[：:]/)[1]?.trim();
   if(value){a.name='魂玉';assign('称号 C+4000 ＋ 物品 '+value)}
   continue
  }
  if(a.kind==='level'&&levels>afterLevels){
   const free=title==='吟游诗人';
   assign('称号 '+(base||'待核对')+(free?' · 学院附带':' ＋ 本项 '+(a.source==='默认'?'待核对':a.price||'待核对')));
  }
 }
}
