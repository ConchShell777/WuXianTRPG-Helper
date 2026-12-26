// Only normalize the text used to recognize headings. Offsets always refer to the original JS string.
function splitAbilities(file){
 const text=file.content,rows=[],out=[];
 for(const m of text.matchAll(/[^\r\n]+/g)){
  const s=m[0].normalize('NFKC').trim();
  if(s&&!/^[-=_—─*·]{3,}$/.test(s))rows.push({s,start:m.index});
 }
 let stage='',treeStage='',traits='',inTree=false;
 // 特殊排版按本页原文定位，保留包括导言在内的全部字符。
 if(['友情破颜拳','太极拳','玲珑骰'].includes(file.title)){
  const add=(start,name,price,source='',stage='')=>{
   if(out.length)out.at(-1).end=start;
   out.push({start:out.length?start:0,end:text.length,name,stage,kind:'reviewed',price,source,rank:price.split('+').length>1?price.split('+')[0]:'无支线'})
  };
  for(const [i,{s,start}] of rows.entries()){
   if(file.title==='友情破颜拳'){
    const m=s.match(/^(第.层)\(/);
    if(m)add(start,m[1],['500','D+1000','D+1500','C+2000','C+2500','B+3000','B+4000','A+5000','A+6000'][out.length]);
   }else if(file.title==='太极拳'){
    if(/^[DCBA]\+\d+$/.test(s))add(start,rows[i+1].s,s);
    const skill=s.match(/^(.+?)\(([DCBA]+\+\d+)\)前提:/);
    const jin=s.match(/^([掤捋挤按采挒肘靠])(?:\(([DCBA]+\+\d+)\))?:/);
    if(skill)add(start,skill[1],skill[2]);
    if(jin)add(start,jin[1],jin[2]||'D+600',jin[2]?'':'八劲通价','太极八劲')
   }else{
    if(!i)add(0,'玲珑骰','C+3000','技艺入门，骰子另购');
    const dice={'普通玲珑骰':'1','玄铁玲珑骰':'100','精金玲珑骰':'150','作弊玲珑骰':'500'};
    if(Object.hasOwn(dice,s))add(start,s,dice[s],'另购骰子');
    if(/^【(贵人|板凳|地虎|梅花|长三|天王)】$/.test(s))add(start,s,'C+3000','随技艺获得')
   }
  }
  if(out.length)return out
 }
 function begin(start,name,kind='intro'){
  if(out.length)out[out.length-1].end=start;
  out.push({name:name||file.title,stage,start:out.length?start:0,end:text.length,kind,inTree});
 }
 const fields=/^(?:前提|前置|价格|动作|能耗|消耗|本质|特性|发动动作|使用动作|兑换价格|需求|启动动作|使用条件|属性|类别|分类)\s*:/;
 const reserved=/^(?:前提|前置|价格|动作|能耗|消耗|本质|特性|技能树|需求|属性|类别|分类|射程|目标|范围|持续|持续时间|特殊|描述|效果|说明|能量池|例|备注|作者|注|限制|代价|使用条件|使用前提|注意|等级|伤害)$/;
 for(let i=0;i<rows.length;i++){
  const {s,start}=rows[i],next=rows[i+1]?.s||'';
  if(file.dir?.endsWith('/操控以太者')&&file.title==='总纲'&&/^[DCBAS]-/.test(s)){
   stage=treeStage=s[0]+'级';traits='';begin(start,s.slice(2),'level');continue
  }
  if(file.title==='猎人'&&/^猎杀训练\(/.test(s)){
   const levels=rows.slice(i).filter(r=>/^[1-5]级:/.test(r.s));
   if(levels.length===5){
    levels.forEach((r,j)=>{
     begin(j?r.start:start,'猎杀训练 · '+r.s,'training');
     out.at(-1).stage='';out.at(-1).level=j+1
    });
    break
   }
  }
  if(file.title==='牧师专长'){
   if(!out.length)begin(0,file.title);
   if(/^(背景|高等|传奇)专长:/.test(s))stage=s.split(':')[0];
   const feat=s.match(/^(.+)\((\d)(?:~(\d))?\):?$/);
   if(feat&&/^\d级:/.test(next)){
    begin(start,feat[1],'feat');
    out.at(-1).levels=[+feat[2],+(feat[3]||feat[2])];
   }
   continue
  }
  if(file.title==='FLAG'){
   if(/^模因成分:/.test(next)){begin(start,s,'choice');continue}
   if(out.at(-1)?.kind==='choice')continue;
  }
  if(file.title==='半分虚幻的庭师'&&/^(白楼剑|楼观剑)$/.test(s)&&next.startsWith('基本属性:')){
   begin(start,s,'entry');continue
  }
  const soldier=file.title==='嗑药士兵'&&s.match(/^第([一二三四])级:?$/);
  const special=file.title==='居合拳'?s.match(/^([cba])级:启动时/):
   file.title==='欺诈师'?s.match(/^([DCBAS])级:([^;。]+)/):
   file.title==='名侦探'?s.match(/^名侦探\s+([DCBAS])级$/):null;
  const level=soldier?[s,'DCBA'['一二三四'.indexOf(soldier[1])],s.replace(/:$/,'')]:
   special?[s,special[1].toUpperCase(),special[2]||file.title]:
   s.match(/^([DCBAS]{1,3})(?:级|阶|等级)?(?:\s*:\s*(.{0,30})|\s*(.{0,22}技能树):?|)$/)||
   (/^(能量池|特性|前提|本质|技能树):/.test(next)&&s.match(/^([DCBAS]{1,2})(?:级\s*|\/)([^。,:]{1,26})$/));
  const series=s.match(/^([DCBAS]+\+\d+)系列$/);
  if(series){begin(start,s,'series');continue}
  if(file.title==='魔炮使者'&&/^.{2,10}:[DCBAS]\d{3,5}$/.test(s)){
   stage=s.split(':')[1][0]+'级';begin(start,s.split(':')[0],'entry');continue
  }
  const skillTree=s.length<=32&& !s.includes('开启')&&/技能树:?$/.test(s)&&!s.startsWith('技能树:');
  const name=s.replace(/:$/,'').trim();
  const prefix=name.split(':')[0].trim();
  const named=(fields.test(next)||/^[DCBAS]{1,3}\+\d+$/.test(next))&&name.length<=36&&!/[。!?,;，]/.test(name)&&!reserved.test(prefix)&&!/^([DCBAS]+\+)?\d+(\+\d+xp)?$/i.test(name)&&
   (!name.includes(':')||name.length<=20&&(/第.+式|之.|^招式/.test(prefix)||name===file.title.normalize('NFKC')));
  const cost=!reserved.test(prefix)&&name.match(/^[^。,:]{1,28}?(?:[:(\s]|(?<=[\u4e00-\u9fff]))\s*([DCBAS]{1,3})\s*\+\s*\d+\s*\)?$/);
  const points=name.startsWith(file.title)&&/\D\d{2,6}$/.test(name)&&/^(?:要求|前提|效果):/.test(next);
  const listed=s.match(/^(?:特性|能力|获得特性|特性列表)\s*:\s*(.*)/);
  const ability=prefix.replace(/^[一二三四五六七八九十\d]+[、.]/,'').replace(/\(.*\)$/,'').trim();
  if(level||skillTree||named||cost||points){
   if(skillTree)inTree=true;
   else if(level&&/^(?:特性|能量池):/.test(next))inTree=false;
   const price=next.match(/^(?:(?:兑换)?价格:\s*)?([DCBAS]{1,3})\s*(?:\+|$)/);
   const rank=level?.[1]||name.match(/([DCBAS]{1,3})级.*技能树/)?.[1]||cost?.[1]||price?.[1];
   if(level||skillTree)treeStage=rank?rank+'级':'';
   stage=rank?rank+'级':treeStage;
   traits='';
   begin(start,level?(level[2]||level[3]||file.title):name,skillTree?'tree':level?'level':'entry');
  }else if(/^(?:兑换)?价格:\s*[DCBAS]{1,3}\s*\+/.test(s)&&out.length&&!out.at(-1).stage){
   stage=out.at(-1).stage=s.match(/[DCBAS]{1,3}/)[0]+'级';
  }else if(listed){
   traits=listed[1];
  }else if(ability.length>=2&&ability.length<=18&&!reserved.test(prefix)&&
   (traits.includes(ability)&&(/:/.test(s)||s===prefix)||/^【[^】]{1,15}】$/.test(s)||
    /^.{2,14}:\s*(?:这是一个身法|这是一个心法|这是一个护身劲)/.test(s))){
   begin(start,ability,'trait');
  }
  if(!out.length)begin(0,file.title);
 }
 if(!out.length)begin(0,file.title);
 // 衍生物说明与制作技能共用一个原文范围，标签也从整个范围提取。
 if(file.title==='青莲剑歌'||file.title==='结界师'){
  const i=out.findIndex((p,j)=>p.name===(file.title==='结界师'?'式神':'剑气莲花')&&out[j-1]?.name===p.name);
  if(i>0){out[i-1].end=out[i].end;out.splice(i,1)}
 }
 return out;
}
