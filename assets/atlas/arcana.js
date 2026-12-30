'use strict';
(async function(){
 const $=id=>document.getElementById(id);
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
// RM3.1 energy names in arcana.json order. Include both readings of 查克拉.
const phonetics={
 仙术查克拉:'xian shu cha ke la',佛力:'fo li',元气:'yuan qi',内力:'nei li',剑气:'jian qi',
 剑魔力:'jian mo li',启示:'qi shi',太一:'tai yi',太白真气:'tai bai zhen qi',妖力:'yao li',
 念力:'nian li',意志值上限:'yi zhi zhi shang xian',斗气:'dou qi',无能耗:'wu neng hao',
 星辰力:'xing chen li',朱雀魔力:'zhu que mo li',杀气:'sha qi',查克拉:'cha ke la',
 死气之火:'si qi zhi huo',气:'qi',气血:'qi xue',法力:'fa li',波纹功法:'bo wen gong fa',
 浩然之气:'hao ran zhi qi',灵力:'ling li',灵能:'ling neng',炁:'qi',犯二能量:'fan er neng liang',
 真元力:'zhen yuan li',真气:'zhen qi',神通力:'shen tong li',精神力:'jing shen li',
 经验值:'jing yan zhi',罪:'zui',罪孽:'zui nie',耻力:'chi li',范:'fan',蛮意:'man yi',
 觉悟真气:'jue wu zhen qi',道力:'dao li',霸气:'ba qi',魔力:'mo li',龙气:'long qi',龙魔力:'long mo li'
};
function poolMatches(name,input){
 const q=input.toLowerCase().replace(/\s/g,'');
 const py=phonetics[name]||'';
 return [name,py,py.replace('cha','zha')].some(s=>{
  let from=0;
  for(const c of q){
   from=s.indexOf(c,from)+1;
   if(!from)return false
  }
  return true
 })
}
function classify(p){
 if(!p.id.includes('#'))return [[],[],[]];
 const field=key=>p.text.match(new RegExp('^(?:'+key+')[：:；](.+)','m'))?.[1]||'';
 const unique=a=>[...new Set(a)];
 const schools=unique(field('专业').match(/变化|塑能|咒法|召唤|结界|附魔|防护|预言|道术|创造|死灵|幻象|精神|诅咒|神学|幻术|幻像|时空|生命|幻想|空间/g)||[]);
 const action=field('动作|施展时间|施法时间|使用时间|激活时间').split(/[,，]/)[0];
 const actions=unique(action.replaceAll('全回合','整轮').match(/标准|迅捷|整轮|移动|反射|自由|被动/g)||[]);
 if(!actions.length&&action)actions.push(/分钟|小时|天|日/.test(action)?'长时间':/结合|包含/.test(action)?'结合动作':'特殊');
 // Prefer rules text over flavor, and stop before optional upgrades.
 const body=(p.text.split(/^效果[：:]/m)[1]||p.text.replace(/^描述[：:].*$/gm,'')).split(/^(?:增幅|研发|神启|升阶)[：:]/m)[0];
 const effects=[];
 const add=(label,test)=>{if(test)effects.push(label)};
 const damage=/(?:造成|受到|承受)[^。；，\n]{0,36}(?:冲击|严重|恶性|点|火焰|寒冷|电击|雷电|物理|能量)伤害|伤害上限为|造成[^。；\n]{0,26}(严重|恶性|冲击)伤害/.test(body);
 add('伤害',damage);
 add('范围伤害',damage&&(/范围内|区域内|爆炸|锥形/.test(body)||/半径|锥形|直线|圆形|球形/.test(field('范围'))));
 add('治疗',/治疗(?:点|目标|量|相当|等同)|(?:恢复|回复|治愈|治疗)[^，。\n]{0,25}(?:伤害|生命值|伤势)|快速医疗|降低一点(?:冲击|严重|恶性)伤害/.test(body)||/^治疗|^疗伤/.test(p.name));
 add('复活',/使.{0,20}复活|目标复活|死者复生/.test(body)||/复活术/.test(p.name));
 add('控制',/(?:造成|受到|陷入|处于|获得|进入).{0,18}(麻痹|眩晕|晕眩|定身|束缚|恐惧|魅惑|冻结|睡眠|昏迷|纠缠)|无法移动|不能行动|控制目标|施法控制了/.test(body));
 add('飞行',/获得.{0,14}飞行|可以飞行|飞行速度/.test(body));
 add('位移',/立刻移动|瞬间移动|瞬移|传送到|传送至|移动到|移动至|击退|拉向|向后移动/.test(body)||/传送术|任意门|瞬间移动/.test(p.name));
 add('移动提升',/移动速度.{0,14}(增加|提升|加值|翻倍)|提高.{0,12}移动速度/.test(body));
 add('额外动作',/额外.{0,12}(动作|攻击一次)|进行两次攻击|再进行一次攻击/.test(body));
 add('召唤',/^召唤/.test(p.name)||/^召唤|(?:你|可以|成功|将|会)召唤(?:出|一|等同)|召唤物|召唤生物/.test(body)||schools.includes('召唤')&&/召唤/.test(p.text));
 add('防护',/(获得|提供|增加).{0,22}(防御|抗力|伤害吸收|伤害减免|护甲)|免疫.{0,10}伤害|防御获得.{0,18}加值|获得\d+dr/i.test(body));
 add('增益',/(?:获得|提供|得到).{0,28}(加值|附加成功|额外成功|防御|抗力|免疫|飞行能力)/.test(body));
 add('削弱',/(?:受到|获得|承受|施加).{0,20}(减值|减益)|防御降低/.test(body));
 add('反制',/反制|反魔法|解除魔法/.test(p.name)||/效果无效化|打断施法|抵消法术|造成.{0,12}解除魔法|使(?:对方|敌方|目标)的法术无效|语言的能力无法成功/.test(body));
 add('净化',/(?:移除|消除|解除|降低一点).{0,22}(不良|中毒|疾病|诅咒|异常状态)/.test(body));
 add('侦测',/侦测|探知|看穿|看破隐形|感知到/.test(p.name+body));
 add('隐蔽',/获得.{0,15}(隐形|隐蔽|隐身)|变得透明|进入隐形/.test(body));
 add('通讯',/心灵通[讯信]|心灵交流|传递信息|传递一段|进行通[讯信]|传递消息/.test(body));
 add('情报获取',/如实回答|询问目标|预知未来|得知目标|获取信息|看见未来|对抗范围内所有目标的隐蔽/.test(body));
 add('攻击强化',/伤害提升|武器伤害增加|获得.{0,10}破甲|攻击检定.{0,16}加值|忽略掩蔽/.test(body));
 add('变形',/变形效果|变形为|变身为|变成一只|体积增加|体积减小/.test(body));
 add('创造物品',/制造出|创造出|造出一|制作一个|创造一个物品/.test(body));
 add('能量恢复',/恢复.{0,14}点(?:魔力|道力|查克拉|能量|灵能)|回复.{0,14}点能量/.test(body));
 add('行动限制',/无法使用.{0,10}动作|无法进行.{0,10}动作|不能使用.{0,10}动作|语言的能力无法成功/.test(body));
 add('即死',/目标立即死亡|即死效果|直接死亡/.test(body));
 add('可选耗能',p.note);
 return [schools,actions,effects]
}
 const groups=['能量池','偏向属性','支线等级','法术专业','施法动作','功能效果','来源'];
 const selected=groups.map(()=>new Map()),all=new Set(),closed=new Set([6]);
 const categories=['能量池技能','魔导书','超魔专长','能量池','规则与总纲'];
 const poolText=new Map();
 let rules=[],entries=[],results=[],chosen,stars={},enabled=new Set(categories.slice(0,3)),negative=false,shown=0,timer;
 const star=(p,compact)=>Favorites.buttons('spell',p.id,p.name,compact,p.page.path,p.kind);
 const ignore=p=>Favorites.ignoreButton('spell',p.id,p.name);
 const tag=(s,c)=>'<span class="tag c'+c+'">'+esc(s)+'</span>';
 function tags(p){
  return (p.rank?tag(p.rank,6):'')+(p.pools.length>3?tag('通用能量 · 心智',3):p.pools.map(x=>tag(x,3)).join(''))+
   p.attrs.map(x=>tag(x,2)).join('')+p.values[5].map(x=>tag(x,/伤害|控制|削弱/.test(x)?1:/治疗|防护|增益/.test(x)?2:5)).join('')
 }
 function facets(counts){
  const chips=[];
  const blocks=groups.map((label,i)=>{
   const map=counts[i],active=selected[i];
   for(const k of active.keys())if(!map.has(k))map.set(k,0);
   if(!map.size&&i&&!all.has(i))return '';
   const keys=[...map.keys()];
   if(i===2)keys.sort((a,b)=>'零级DCBAS'.indexOf(a[0])-'零级DCBAS'.indexOf(b[0])||a.length-b.length);
   else keys.sort((a,b)=>map.get(b)-map.get(a));
   const options=keys.map(k=>{
    const state=active.get(k),data=' data-group="'+i+'" data-value="'+esc(k)+'"';
    if(state)chips.push('<button'+data+'>'+(state<0?'排除 ':'')+esc(k)+' ×</button>');
    return '<button'+data+' class="'+(state<0?'excluded':state?'on':'')+'">'+esc(k)+'<i>'+map.get(k)+'</i></button>'
   }).join('');
   const content=(i===0||i===1||i===3||i===5?atlasMatchMode(i,all.has(i)):'')+'<div class="options">'+options+'</div>';
   if(i===0){$('poolCount').textContent=map.size;$('poolOptions').innerHTML=content;filterPools();return ''}
   return '<details data-index="'+i+'" '+(closed.has(i)?'':'open')+'><summary>'+label+'<small>'+map.size+'</small></summary>'+
    content+'</details>'
  }).join('');
  $('otherGroups').innerHTML=blocks;
  $('chips').innerHTML=chips.join('')
 }
 function filterPools(){
  let n=0;
  for(const b of $('poolOptions').querySelectorAll('[data-value]')){
   b.hidden=!poolMatches(b.dataset.value,$('poolQuery').value);
   if(!b.hidden)n++
  }
  $('poolCount').textContent=n;
  if(document.activeElement===$('poolQuery'))$('pools').open=true
 }
 $('poolQuery').oninput=filterPools;
 $('poolQuery').onclick=e=>e.stopPropagation();
 $('poolQuery').onkeydown=e=>e.stopPropagation();
 function apply(){
  Favorites.newQuery();
  const words=$('q').value.trim().toLowerCase().split(/\s+/).filter(w=>w&&w!=='-');
  const mode=$('status').selectedIndex;
  const counts=groups.map(()=>new Map());
  const tests=selected.map((m,i)=>{
   const positive=[...m.keys()].filter(k=>m.get(k)>0);
   return vals=>!vals.some(v=>m.get(v)<0)&&(!positive.length||(all.has(i)?positive.every(v=>vals.includes(v)):positive.some(v=>vals.includes(v))))
  });
  const totals=new Map();
  results=[];
  for(const p of entries){
   const hidden=Favorites.hidden('spell',p.id,mode===2);
   p.values.forEach((vals,i)=>{
    if(!all.has(i))for(const k of vals)counts[i].set(k,(counts[i].get(k)||0)+Number(!hidden&&enabled.has(p.kind)))
   });
   if(hidden||mode===1&&!stars['spell:'+p.id])continue;
   if(!words.every(w=>w.startsWith('-')?!p.search.includes(w.slice(1)):p.search.includes(w)))continue;
   const failed=[];
   tests.forEach((test,i)=>{if(!test(p.values[i]))failed.push(i)});
   if(!failed.length)totals.set(p.kind,(totals.get(p.kind)||0)+1);
   if(!enabled.has(p.kind))continue;
   if(!failed.length)results.push(p);
   if(!failed.length)p.values.forEach((vals,i)=>{
    if(!all.has(i))return;
    for(const k of vals)counts[i].set(k,(counts[i].get(k)||0)+1)
   })
  }
  if(words.length)results.sort((a,b)=>Number(b.name.toLowerCase()===words[0])-Number(a.name.toLowerCase()===words[0])||
   Number(b.name.toLowerCase().includes(words[0]))-Number(a.name.toLowerCase().includes(words[0])));
  $('types').innerHTML=categories.map(c=>'<button type="button" value="'+c+'" class="'+(enabled.has(c)?'on':'')+'" aria-pressed="'+enabled.has(c)+'">'+c+'<i>'+(totals.get(c)||0)+'</i></button>').join('');
  $('count').textContent=results.length+' 项';
  facets(counts);
  chosen=results[0];shown=0;
  $('list').innerHTML=chosen?'':'<div class="reading">没有命中，试试移除部分条件。</div>';
  $('list').scrollTop=0;
  more();reader()
 }
 function more(){
  const batch=results.slice(shown,shown+50);
  $('list').insertAdjacentHTML('beforeend',batch.map((p,i)=>
   '<div class="card '+(chosen===p?'selected':'')+'" data-index="'+(shown+i)+'"><div class="row"><button class="name">'+esc(p.name)+'</button>'+star(p,true)+ignore(p)+'</div>'+
   '<small>'+esc(p.page.title)+'</small><div>'+tags(p)+'</div><div class="preview">'+esc(p.preview)+'</div></div>').join(''));
  shown+=batch.length
 }
 function reader(tocScroll=null){
  const p=chosen,r=$('reader');
  if(!p){resourceFind();r.replaceChildren();document.body.classList.remove('readingItem');return}
  const pool=p.pools.find(v=>selected[0].get(v)>0)||p.pools[0];
  const outline=(title,text)=>text&&text!==p.text?'<details><summary>'+esc(title)+'</summary><div>'+esc(text)+'</div></details>':'';
  const energyText=v=>poolText.get(v)||p.page.intro;
  const info=p.note?'<details id="poolInfo"><summary><select id="payment" aria-label="消耗能量" title="消耗能量">'+
   p.pools.map(v=>'<option '+(pool===v?'selected':'')+'>'+esc(v)+'</option>').join('')+
   '</select>能量池原文</summary><small>'+esc(p.note)+'</small><div>'+esc(energyText(pool))+'</div></details>':
   outline(pool+' · 能量池原文',poolText.get(pool));
  const {intro,content,parts}=p.page;
  const skills=parts.filter(x=>x.id.includes('#'));
  const toc=skills.length>1?'<details id="toc"><summary>技能目录 · '+skills.length+' 项</summary>'+
   skills.map((x,i)=>'<button data-skill="'+i+'" class="'+(x===p?'on ':'')+(results.includes(x)?'match':'')+'">'+esc(x.name)+(x.rank?' · '+esc(x.rank):'')+'</button>').join('')+'</details>':'';
  // IDs use zero-based source lines, including blank lines and separators.
  const lines=content.split('\n'),start=Number(p.id.split('#')[1]||0);
  // Some skills share a preamble copied into their card text.
  const end=Math.min(start+p.text.split('\n').length,Number(parts[parts.indexOf(p)+1]?.id.split('#')[1]||lines.length));
  const original=esc(lines.slice(0,start).join('\n'))+(start?'\n':'')+
   '<span class="activeText">'+esc(lines.slice(start,end).join('\n'))+'</span>'+
   (end<lines.length?'\n'+esc(lines.slice(end).join('\n')):'');
  r.innerHTML='<div class="top"><div class="row"><button class="back">‹ 返回</button><b>'+esc(p.name)+'</b>'+ignore(p)+'</div></div>'+
   '<div class="context">'+toc+
   info+
   (intro===poolText.get(pool)||p.note&&!poolText.has(p.page.pool)?'':outline(p.page.title+' · '+(pool===p.page.pool&&!poolText.has(pool)?'能量池与总纲':'总纲'),intro))+
   '<div class="source">'+esc(p.kind+' · '+p.page.title)+'</div>'+p.values[3].map(x=>tag(x,3)).join('')+p.values[4].map(x=>tag(x,6)).join('')+p.values[5].map(x=>tag(x,5)).join('')+
   '</div><div class="reading"><div class="original">'+original+'</div></div><div class="actions">'+star(p,false)+'<a target="_blank" rel="noopener" href="books/rm31/'+p.page.path+'">查看原文 ↗</a></div>';
  if($('payment')){
   $('payment').onclick=e=>e.stopPropagation();
   $('payment').onchange=e=>$('poolInfo').querySelector('div').textContent=energyText(e.target.value)
  }
  r.querySelector('.back').onclick=()=>document.body.classList.remove('readingItem');
  linkRuleTerms(r.querySelector('.original'),rules);
  const area=r.querySelector('.reading');
  resourceFind(r.querySelector('.original'),area,r.querySelector('.context'));
  if(tocScroll!==null&&$('toc')){
   $('toc').open=true;
   r.querySelector('.context').scrollTop=tocScroll;
   $('toc').querySelector('.on')?.focus({preventScroll:true})
  }
  const active=area.querySelector('.activeText');
  area.scrollTop+=active.getBoundingClientRect().top-area.getBoundingClientRect().top-12;
  if($('toc'))$('toc').onclick=e=>{
   const b=e.target.closest('[data-skill]');if(!b)return;
   chosen=skills[b.dataset.skill];
   const index=results.indexOf(chosen);
   while(index>=shown)more();
   $('list').querySelector('.selected')?.classList.remove('selected');
   const card=$('list').querySelector('[data-index="'+index+'"]');
   card?.classList.add('selected');
   card?.scrollIntoView({block:'nearest'});
   reader(r.querySelector('.context').scrollTop)
  }
 }
 $('list').onscroll=({target:t})=>{if(shown<results.length&&t.scrollTop+t.clientHeight>t.scrollHeight-400)more()};
 $('list').onclick=e=>{
  const card=e.target.closest('.card');
  if(!card||e.target.closest('[data-act]'))return;
  $('list').querySelector('.selected')?.classList.remove('selected');
  card.classList.add('selected');chosen=results[card.dataset.index];
  document.body.classList.toggle('readingItem',matchMedia('(max-width:1050px)').matches);reader()
 };
 $('facets').addEventListener('toggle',e=>{
  if(!e.target.hasAttribute('data-index'))return;
  const i=Number(e.target.dataset.index);
  if(e.target.open)closed.delete(i);else closed.add(i)
 },true);
 $('facets').onclick=$('chips').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const {group,value,match}=b.dataset;
  if(match){
   const i=Number(b.dataset.all);
   if(match==='all')all.add(i);else all.delete(i)
  }else{
   const m=selected[group];
   if(m.has(value))m.delete(value);else m.set(value,negative?-1:1)
  }
  apply()
 };
 $('types').onclick=e=>{
  e.stopPropagation();
  const b=e.target.closest('button');if(!b)return;
  if(enabled.has(b.value))enabled.delete(b.value);else enabled.add(b.value);
  apply();
  $('types').querySelector('[value="'+b.value+'"]').focus({preventScroll:true})
 };
 function setCompact(on){
  $('list').classList.toggle('compact',on);
  $('compact').classList.toggle('on',on);
  $('compact').setAttribute('aria-pressed',String(on))
 }
 $('compact').onclick=()=>setCompact(!$('list').classList.contains('compact'));
 $('reset').onclick=()=>{
  selected.forEach(m=>m.clear());all.clear();enabled=new Set(categories.slice(0,3));$('poolQuery').value='';$('q').value='';$('status').selectedIndex=0;
  if(negative)$('negative').click();apply()
 };
 $('filtersBtn').onclick=()=>document.body.classList.add('filtering');
 $('done').onclick=()=>document.body.classList.remove('filtering');
 $('q').oninput=()=>{clearTimeout(timer);timer=setTimeout(apply,100)};
 $('status').onchange=apply;
 Favorites.connect((state,initial)=>{stars=state.entries;if(!initial&&$('status').selectedIndex===1)apply()});
 Favorites.onIgnore(apply);
 try{
  const data=await fetch('books/rm31/arcana.json').then(r=>r.json());
  rules=data.rules;
  for(const page of data.pages)for(const p of page.parts){
   if(p.kind==='能量池')poolText.set(page.pool,p.text);
   p.page=page;
   p.values=[p.pools,p.attrs,p.rank?[p.rank]:[],...classify(p),[page.title]];
   p.search=[p.name,p.text,p.kind,...p.values.flat()].join(' ').toLowerCase();
   const brief=p.text.match(/^效果[：:](.+)/m)?.[1]||p.text.split('\n').slice(1).filter(v=>v&&!v.startsWith('===')).join(' · ');
   p.preview=brief.slice(0,76)+(brief.length>76?'…':'');
   entries.push(p)
  }
  poolText.set('仙术查克拉',poolText.get('查克拉'));
  keepAtlasQuery(()=>({enabled,selected,all,compact:$('list').classList.contains('compact')}),state=>{
   if(!state.enabled)return;
   enabled=new Set(state.enabled);
   setCompact(!!state.compact);
   state.selected.forEach((pairs,i)=>selected[i]=new Map(pairs));
   for(const i of state.all)all.add(i)
  });

  entries.sort((a,b)=>categories.indexOf(a.kind)-categories.indexOf(b.kind));
  apply()
 }catch(e){console.error(e);$('list').textContent='秘术图鉴加载失败，请通过典籍启动器重新打开。'}
})();
