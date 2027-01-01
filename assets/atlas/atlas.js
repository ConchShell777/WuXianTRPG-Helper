'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uniq=xs=>[...new Set(xs.filter(Boolean))];
const split=s=>uniq(s.trim().split(/[\s，,、]+/));
const storeKey='trpg.rm31.atlas.v1';
let saved={};
try{saved=JSON.parse(localStorage.getItem(storeKey))||{}}catch{}
const stars=new Set(saved.stars),ignored=new Set(saved.ignored),seen=new Set(saved.seen),edits=saved.edits||{};
const categories=['全部物品','武器','防具','辅助物品','消耗品'],modes=['紧凑','摘要','详细'],sorts=['默认','价格','体积','伤害'];
const groups=['支线等级','物品本质','物品分类','属性加成','功能效果','倾向属性','特殊属性','关联技能','伤害类型','关联方式','装备位'];
const slotGroup=groups.indexOf('装备位');
// 保持原筛选编号，装备位显示在物品分类前。
const facetOrder=groups.map((_,i)=>i);
facetOrder.splice(2,0,facetOrder.pop());
const filters=groups.map(()=>new Set()),allOf=new Set(),opened=new Set([0,1]),terms=[];
const excluded=groups.map(()=>new Set());
const ability='力量 敏捷 耐力 智力 感知 决心 风度 操控 沉着'.split(' ');
const skills='白刃 肉搏 枪械 弓箭 运动 驾驶 操纵 隐藏 生存 求生 侦查 调查 手艺 医疗 神秘学 学识 科学 电脑 表达 交际 胁迫 威吓 察言观色 虚招 掩饰'.split(' ');
const ranks=['无支线','D','C','B','A','S','其他','未注明'];
let items=[],rules=[],found=[],category=0,mode=saved.mode??1,sort=0,direction=1,current=null,page=0,words=[],timer,notice;
const sources=new Map();
const size=()=>mode===2?15:50;
function save(){
 try{localStorage.setItem(storeKey,JSON.stringify({stars:[...stars],ignored:[...ignored],seen:[...seen],edits,mode,folders}))}
 catch{message('浏览器无法保存，请检查存储空间')}
}
function message(text,undo){
 clearTimeout(notice);const el=$('toast');el.hidden=false;el.textContent=text;
 if(undo){const btn=document.createElement('button');btn.textContent='撤销';btn.onclick=()=>{el.hidden=true;undo()};el.append(btn)}
 notice=setTimeout(()=>el.hidden=true,4500)
}
function priceInfo(raw){
 const p=raw.toUpperCase().replace(/[（(].*$/,'').replace(/分(?:=|\s*\d+发).*$/,'').replace(/^(\d+)\/公斤$/,'$1').replace(/[\s分点奖励＋+，,]/g,'');
 const m=p.match(/^([DCBAS]*)(\d*)$/);
 if(!m||!p)return [raw?'其他':'未注明',null,null];
 const rank=[...m[1]].sort((a,b)=>ranks.indexOf(b)-ranks.indexOf(a))[0]||ranks[0];
 return [rank,[...m[1]].reduce((s,v)=>s+10**(ranks.indexOf(v)-1),0),Number(m[2])];
}
// RM3.1 战斗规则「远程相关」n1380。按原书各形态的分类判断，避免把长枪、骑枪当枪械。
function rangedAttributes(b,body){
 if(b.categoryHint!=='武器')return null;
 const types=new Set((b.fields['分类']||[]).flatMap(t=>t.split(/[、，,\/（）()\s]+/)));
 const has=(...names)=>names.some(n=>types.has(n));
 const attrs=new Set();
 if(has('手枪','步枪','机枪','冲锋枪','散弹枪','霰弹枪','喷射器','弩','手弩','弓','长弓')||
    b.name==='龙铳')attrs.add('敏捷');
 if(has('炮')||/^种类：炮\s*$/m.test(body))attrs.add('智力');
 // 仅认攻击替代，威吓、修理、目标豁免和已有替代能力时的奖励都不算。
 if(attrs.size){
  for(const [,alt,base] of body.matchAll(/用(..)(?:代替|替代|取代)(..)进行(?:枪械)?攻击/g)){
   if(ability.includes(alt)&&ability.includes(base)){attrs.add(alt);attrs.add(base)}
  }
 }
 if(b.name==='哨箭')return ['决心'];
 if(b.name==='原力法杖')return ['力量','敏捷','智力','感知'];
 if(has('镜片')&&body.includes('攻击检定为智力+科技'))attrs.add('智力');
 if(body.includes('智力/敏捷取低+枪械')){attrs.add('智力');attrs.add('敏捷')}
 if(body.includes('使用者的智力+枪械（炮台）'))attrs.add('智力');
 const heavy=/重投掷|重武器投掷/.test(body);
 if(heavy)attrs.add('力量');
 if(has('投掷武器')||/轻投掷|【投掷|作为投掷武器|^投掷武器：|在投掷时的基础射程|攻击检定为敏捷\+白刃（飞盘）/m.test(body)||
    (!heavy&&/基础投掷射程|使用本武器进行投掷攻击时/.test(body)))attrs.add('敏捷');
 return attrs.size?ability.filter(a=>attrs.has(a)):null
}
// RM3.1「物品与装备位规则」：只查本条目的占位说明，避免引入关联物品的装备位。
function equipmentSlots(b,types,body){
 const slots=new Set(),type=types.join(' ');
 const mapping=[
  ['头盔位',/头盔|头饰|头巾|面具|帽子|魔法帽|头冠/],
  ['护符位',/护符|项链|项圈|颈饰/],
  ['披风位',/披风|斗篷|斗蓬/],
  ['腰带位',/腰带|腰封/],
  ['盔甲位',/轻甲|重甲|盔甲|铠甲|装甲/],
  ['手套位',/手套|拳套|手甲|臂铠|护腕|臂环|手环/],
  ['戒指位',/戒指|指环/],
  ['鞋袜位',/鞋|靴|绑腿|护腿/]
 ];
 for(const [slot,re] of mapping)if(re.test(type))slots.add(slot);
 if(/概念武装/.test(type))slots.add('概念武装');
 for(const [,list] of body.matchAll(/(?<!不)占[用据](?:了?你[的]?|了)?((?:(?:头盔|护符|披风|腰带|盔甲|手套|戒指|鞋袜)位[、和]?)+)/g)){
  for(const [slot] of mapping)if(list.includes(slot))slots.add(slot)
 }
 if(body.includes('盔甲位、头盔位、手套位和鞋部位'))for(const slot of ['盔甲位','头盔位','手套位','鞋袜位'])slots.add(slot);
 if((!type||/^(未注明|见下|特异本质)$/.test(type))&&/盔甲防御/.test(body)&&b.cat==='防具')slots.add('盔甲位');
 if(/(^| )[轻重大中小]?盾牌?( |$)|占用一只手/.test(type)||b.name==='“钢剑”奥马')slots.add('手持');
 if(!slots.size&&b.cat==='武器'&&!/装置|插件|镜片|炮台|天生武器|未注明/.test(type))slots.add('手持');
 if(!slots.size&&(/携带即生效|无需占用装备位|不占用任何装备位/.test(body)||b.cat==='消耗品'))slots.add('无装备位');
 return slots.size?[...slots]:['未注明']
}
function prepare(b){
 const e=edits[b.id]||{},f=b.fields,field=k=>f[k]?.[0]||'';
 b.cat=e.cat||b.categoryHint;b.labels=e.labels||b.tags;b.preview=e.summary||b.summary||b.originalPreview;
 if(b.group==='基础冷兵器模板'&&!e.summary){
  b.preview='专业：'+field('专业')+' · '+field('伤害类型')+'\n'+(field('特殊属性')||field('基本属性'))
 }
 b.price=field('价格');const [rank,tier,points]=priceInfo(b.price);
 b.points=points;b.volume=field('体积');
 b.damage=(field('基本属性')+' '+b.text.match(/^武器伤害[：:].+/m)?.[0]).match(/武器伤害[：:\s]*(\d+\s*[BLA])/i)?.[1]||'';
 const body=b.text.slice(0,b.relatedStart).split('\n').filter(l=>!/^描述[：:]/.test(l)).slice(1).join('\n');
 const req=b.requirements.join(' '),check=b.checkHints.join(' ')+' '+(body.match(/.{0,12}[+＋].{0,12}(?=检定|对抗)/g)||[]).join(' ');
 const gain=ability.filter(a=>b.labels.includes(a+'加成')||new RegExp(a+'(?:值|上|属性|和..|、..){0,2}(?:增加|提升|提高|获得|[+＋])').test(body));
 const benefit=ability.filter(a=>new RegExp('(?:等同于|等于|依据|每有|取决于|相当于).{0,6}'+a+'|'+a+'(?:值|附加成功)?[×*]').test(body));
 const att=rangedAttributes(b,body)||ability.filter(a=>req.includes(a)||check.includes(a)||benefit.includes(a));
 const prop=uniq([...b.traits,...(f['特殊属性']||[]).flatMap(s=>[...s.matchAll(/【([^】]+)】/g)].map(m=>m[1])),...(field('基本属性').match(/高速|破甲|破魔|加骰|射程/g)||[]),...(b.page.dir+'/'+b.page.title).match(/概念武装|帝具|成长|升级|合成/g)||[]]);
 const dmg=uniq([b.damage.slice(-1).toUpperCase(),field('伤害类型'),...(body.match(/火焰|寒冰|雷电|光能|音波|腐蚀|纯能量|力场|元素|酸蚀/g)||[]).filter(t=>new RegExp(t+'(?:属性|型|类|严重|冲击|恶性|能量|物理){0,3}伤害').test(body)),...b.labels.filter(t=>/伤害$/.test(t))]);
 b.facets=[[rank],uniq(field('本质').split(/[、，,\/＋+]/).map(s=>s.trim()).filter(Boolean).map(s=>s.replace(/本质$/,'')+'本质').concat(field('本质')?[]:['未注明'])),
 e.types||uniq(field('分类').split(/[、，,\/（）()\s]+/).filter(s=>s&&s!=='见下').concat(field('分类')?[]:['未注明'])),
 e.bonus||gain,b.labels,e.attrs||att,prop.map(s=>s.replace(/\d+$/,'')).filter(Boolean),
 skills.filter(s=>(req+check).includes(s)),dmg,[req&&'使用前提',check.trim()&&'效果检定',benefit.length&&'属性收益'].filter(Boolean)];
 b.facets[1]=b.facets[1].map(v=>v.replace('本质?本质','本质').replace('特异品质本质','特异本质'));
 b.values=[b.n,tier,/^(?:体积)?\s*\d+(\.\d+)?$/.test(b.volume)?Number(b.volume.replace('体积','')):null,b.damage?parseInt(b.damage):null];
 b.facets.push(equipmentSlots(b,b.facets[2],body));
 b.search=[b.text,b.preview,b.cat,b.page.title,b.parent,...b.facets.flat()].join(' ').toLowerCase()
}
function buttons(id,labels,selected,attr){
 $(id).innerHTML=labels.map((x,i)=>'<button data-'+attr+'="'+i+'" class="'+(i===selected?'on':'')+'" aria-pressed="'+(i===selected)+'">'+x+'</button>').join('')
}
// 仅重新应用查询条件时清除。翻页、排序、切换视图不应丢失刚编辑的条目。
const pendingEdits=new Map();
const folders=saved.folders||[];

function folderOptions(){
 const select=$('status'),old=select.value;
 select.options.length=4;
 select.add(new Option('收藏 · 默认收藏夹','loose'));
 folders.forEach(f=>select.add(new Option('收藏 · '+f.name,'group:'+f.name)));
 select.value=old;
 if(select.selectedIndex<0)select.selectedIndex=1
}
Favorites.connect((state,initial)=>{
 stars.clear();
 for(const id of Object.keys(state.entries))if(id.startsWith('item:'))stars.add(id.slice(5));
 folders.splice(0,folders.length,...state.groups.map(name=>({name,ids:[...stars].filter(id=>state.entries['item:'+id].groups.includes(name))})));
 folderOptions();
 if(!initial&&$('status').selectedIndex!==0)render(true,false)
});

// 只读人物卡的常驻属性，计算口径与 character.js 的 total 一致。
let heroes=[],hero=null;
function loadHeroes(){
 try{heroes=(JSON.parse(localStorage.getItem('trpg.characters.v1'))?.cards||[]).filter(c=>c?.fields)}
 catch{heroes=[]}
 $('hero').options.length=1;
 heroes.forEach((c,i)=>$('hero').add(new Option((i+1)+' · '+(c.fields.姓名||'未命名'),String(i))));
 $('fitHint').textContent=heroes.length?'按已保存属性和基础技能核对，不含临时加值。专业、血统及复杂条件请查看原文。':'尚无本机人物卡。可直接浏览，或到人物卡页保存角色。'
}
function chooseHero(){
 hero=heroes[$('hero').value]||null;
 $('fitName').textContent=hero?hero.fields.姓名||'未命名':'未启用';
 $('fitMode').disabled=!hero;
 if(!hero)$('fitMode').value='';
 for(const b of items)b.fit=hero?assess(b.requirements,hero):null
}
loadHeroes();
window.addEventListener('storage',e=>{
 if(e.key==='trpg.characters.v1'||e.key===null){loadHeroes();chooseHero();render(true,false)}
});
$('hero').onchange=()=>{chooseHero();render(true)};
$('fitMode').onchange=()=>render(true);
function fitText(b,detail=false){
 if(!b.fit)return '';
 return '<div class="fit'+(detail?' fitInfo':'')+'" data-state="'+b.fit.state+'">'+b.fit.state+(detail&&b.fit.info?' · 当前 / 要求<br>'+esc(b.fit.info):'')+'</div>'
}
function filterItems(){
 words=$('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const status=$('status').selectedIndex;
 const membership=status>4?new Set(folders[status-5].ids):status===4?new Set(folders.flatMap(f=>f.ids)):null;
 const fit=$('fitMode').value;
 const counts=groups.map(()=>new Map());
 found=[];
 for(const b of items){
  const match=pendingEdits.get(b.id)||b;
  const inCategory=(!category||match.cat===categories[category])&&!Favorites.hidden('item',b.id,status===3);
  match.facets.forEach((values,g)=>{
   if(!allOf.has(g))for(const v of new Set(values))counts[g].set(v,(counts[g].get(v)||0)+Number(inCategory))
  });
  if(!inCategory)continue;
  if($('budget').value!==''&&(b.points==null||b.points>Number($('budget').value)))continue;
  if($('noReq').checked&&b.requirements.length)continue;
  if($('maxVolume').value!==''&&(b.values[2]==null||b.values[2]>Number($('maxVolume').value)))continue;
  if($('minDamage').value!==''&&(b.values[3]==null||b.values[3]<Number($('minDamage').value)))continue;
  if(fit&&(fit==='possible'?b.fit?.state==='数值不足':b.fit?.state!==fit))continue;
  if(membership&&membership.has(b.id)!==(status>4))continue;
  if((status===1||status>=4)&&!stars.has(b.id)||status===2&&seen.has(b.id)&&match===b)continue;
  const hay=$('scope').selectedIndex?b.name.toLowerCase():match.search;
  if(!words.every(w=>w.startsWith('-')&&w.length>1?!hay.includes(w.slice(1)):hay.includes(w)))continue;
  let miss=-1;
  for(let g=0;g<groups.length;g++){
   if(!filters[g].size&&!excluded[g].size)continue;
   if(match.facets[g].some(v=>excluded[g].has(v))||(filters[g].size&&![...filters[g]][allOf.has(g)?'every':'some'](v=>match.facets[g].includes(v)))){
    if(miss>=0){miss=-2;break}miss=g
   }
  }
  if(miss===-2)continue;
  if(miss===-1)found.push(b);
  match.facets.forEach((values,g)=>{
   if(!allOf.has(g)||miss!==-1)return;
   for(const v of new Set(values))counts[g].set(v,(counts[g].get(v)||0)+1)
  })
 }
 if(sort)found.sort((a,b)=>{
  const x=a.values[sort],y=b.values[sort];
  if(x==null||y==null)return (x==null)-(y==null);
  return direction*(x-y||(sort===1?a.points-b.points:0))||a.n-b.n
 });
 return counts
}
function options(g,map){
 const values=uniq([...map.keys(),...filters[g],...excluded[g]]).filter(v=>!terms[g]||v.toLowerCase().includes(terms[g]));
 values.sort((a,b)=>g===0?ranks.indexOf(a)-ranks.indexOf(b):Number(filters[g].has(b))-Number(filters[g].has(a))||(map.get(b)||0)-(map.get(a)||0)||a.localeCompare(b,'zh'));
 return values.map(v=>'<button class="'+(filters[g].has(v)?'on':excluded[g].has(v)?'excluded':'')+'" data-f="'+g+'" data-v="'+esc(v)+'">'+esc(v)+'<i>'+(map.get(v)||0)+'</i></button>').join('')||'<small>暂无匹配</small>'
}
function drawFilters(counts){
 const container=$('facets'),top=container.scrollTop;
 container.innerHTML=facetOrder.map(g=>'<details '+(opened.has(g)?'open':'')+'><summary data-g="'+g+'">'+groups[g]+'<small>'+(filters[g].size?'已选 '+filters[g].size:counts[g].size+' 项')+'</small></summary>'+
 (g===slotGroup?'<small>按类型和原文归类，含不同形态。手持不占装备位，实际生效条件见原文。</small>':'')+
 (g>1?atlasMatchMode(g,allOf.has(g)):'')+
 (counts[g].size>15||terms[g]?'<input aria-label="查找'+name+'" placeholder="查找'+name+'" value="'+esc(terms[g])+'" data-term="'+g+'">':'')+
 '<div class="options">'+(opened.has(g)?options(g,counts[g]):'')+'</div></details>').join('');
 container.scrollTop=top;
 container.querySelectorAll('summary').forEach(el=>el.onclick=()=>{
  const g=+el.dataset.g;
  if(el.parentElement.open)opened.delete(g);
  else{opened.add(g);el.parentElement.lastElementChild.innerHTML=options(g,counts[g])}
 });
 container.oninput=ev=>{
  const el=ev.target,g=+el.dataset.term;
  terms[g]=el.value.toLowerCase();el.nextElementSibling.innerHTML=options(g,counts[g])
 };
 $('chips').innerHTML=filters.flatMap((set,g)=>[...set].map(v=>'<button data-f="'+g+'" data-v="'+esc(v)+'">'+groups[g]+' · '+esc(v)+' ×</button>')).join('');
 $('chips').innerHTML+=excluded.flatMap((set,g)=>[...set].map(v=>'<button data-f="'+g+'" data-v="'+esc(v)+'">排除'+groups[g]+' · '+esc(v)+' ×</button>')).join('');
 for(const [id,name] of [['budget','奖励点 ≤ '],['maxVolume','体积 ≤ '],['minDamage','伤害 ≥ '],['noReq','未注明前提'],['hero','角色 · '],['fitMode','']]){
  const el=$(id);
  if(id==='noReq'?!el.checked:!el.value)continue;
  const chip=document.createElement('button');
  chip.textContent=name+(el.selectedOptions?el.selectedOptions[0].text:id==='noReq'?'':el.value)+' ×';
  chip.onclick=()=>{if(id==='noReq')el.checked=false;else el.value='';if(id==='hero')chooseHero();render(true)};
  $('chips').append(chip)
 }
 const count=$('chips').childElementCount;
 $('filtersBtn').textContent='筛选'+(count?' '+count:'')
}

function tone(v){
 return 1+[/攻击|伤害$|破甲|击飞|追击|射击|火焰|爆炸|连射/,/治疗|恢复|医疗|复活|再生|免死|回能/,/防御|抗力|格挡|护盾|吸收|免疫|减免/,/控制|眩晕|诅咒|束缚|魔法|封印|召唤|隐身|伪装/,/移动|飞行|速度|传送|加速|闪避|跳跃|瞬移|穿墙/,/侦查|探测|视觉|追踪|感知|加成|强化/].findIndex(re=>re.test(v))
}
function labels(b,limit=false){
 const tags=[...b.labels].sort((a,c)=>Number(filters[4].has(c))-Number(filters[4].has(a)));
 return tags.slice(0,limit?5:undefined).map(t=>'<button title="按此效果筛选" data-f="4" data-v="'+esc(t)+'" class="tag c'+tone(t)+'">'+esc(t)+'</button>').join('')+
 (limit&&tags.length>5?'<small title="'+esc(tags.slice(5).join('、'))+'">+'+(tags.length-5)+'</small>':'')
}
function meta(b){
 return '<div class="meta">'+esc(uniq([...b.facets[1],...b.facets[2],...b.facets[slotGroup].filter(v=>v!=='未注明'),b.damage&&'伤害 '+b.damage,b.volume&&'体积 '+b.volume.replace(/^体积/,'')]).join(' · '))+'</div>'
}
function star(b,compact=true){
 Favorites.remember('item:'+b.id,b.name,b.text);
 return Favorites.buttons('item',b.id,b.name,compact)
}
function card(b){
 return '<div data-n="'+b.n+'" class="card '+(current===b?'selected':'')+'"><div class="row"><button class="name">'+esc(b.name)+'</button><span class="price">'+esc(b.price||'未标价')+'</span>'+star(b)+Favorites.ignoreButton('item',b.id,b.name)+'</div>'+meta(b)+
 fitText(b)+(mode===1?'<p class="preview">'+esc(b.preview)+'</p>':'')+labels(b,true)+'</div>'
}
function detail(b,full=false){
 const notes=b.page.blocks.filter(x=>x.kind==='说明'&&(x.group?x.group===b.group:x.start<b.start));
 const source='books/rm31/'+b.page.path+'#:~:text='+encodeURIComponent(b.name).replace(/-/g,'%2D');
 const original=b.group==='基础冷兵器模板'
  ? '<dl>'+b.text.split(/\n\n/).map((v,i)=>'<dt>'+(['武器','伤害','专业','分类','伤害类型','体积','属性与特性'][i]||'')+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'
  : esc(b.text).replace(/^([^：:\n]{1,16}[：:])/gm,'<b>$1</b>');
 const index=found.indexOf(b);
 const jump='<span class="jump"><button data-jump="-1" title="上一件" '+(!index?'disabled':'')+'>‹</button>'+(index+1)+' / '+found.length+'<button data-jump="1" title="下一件" '+(index===found.length-1?'disabled':'')+'>›</button></span>';
 const content='<div class="source"><span>'+esc(b.page.dir+' / '+b.page.title+(b.parent?' / '+b.parent:''))+'</span>'+jump+'</div>'+
 '<div class="row"><h1 style="flex:1">'+esc(b.name)+'</h1><b class="price">'+esc(b.price||'未标价')+'</b></div>'+meta(b)+labels(b)+fitText(b,true)+
 (full?'':'<div class="caption">'+(edits[b.id]?.summary||b.summary?'物品摘要':'原文摘录')+'<button title="编辑摘要与标签" data-act="edit">✎</button></div><p class="preview">'+esc(b.preview)+'</p>')+
 (notes.length?'<details><summary>所属章节与套装说明</summary>'+notes.map(x=>'<p class="original">'+esc(x.text)+'</p>').join('')+'</details>':'')+
 '<div class="caption">完整原文</div><div class="original">'+original+'</div>';
 const actions='<div class="actions">'+(full?'<button data-act="edit" title="编辑摘要与标签">✎ 编辑</button>':'')+
 star(b,false)+Favorites.ignoreButton('item',b.id,b.name)+'<button data-act="copy">复制</button><a target="_blank" rel="noopener" href="'+source+'">查看原文 ↗</a></div>';
 return full?'<div data-n="'+b.n+'" class="card full"><details open><summary>'+esc(b.name)+' · 展开或折叠</summary>'+content+actions+'</details></div>':'<button class="back" data-act="back">‹ 返回</button><div class="reading" data-n="'+b.n+'">'+content+'</div>'+actions
}
function decorate(root){
 if(rules.length||window.atlasTermPages)linkRuleTerms(root,rules);
 const keys=words.filter(w=>!w.startsWith('-')).map(w=>w.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'));
 if(!keys.length)return;
 const pattern=new RegExp(keys.join('|'),'gi');
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 const nodes=[];while(walk.nextNode())nodes.push(walk.currentNode);
 for(const n of nodes){
  if(!n.parentElement.closest('.original,.preview,.name,h1'))continue;
  let start=0;const frag=document.createDocumentFragment();
  for(const m of n.data.matchAll(pattern)){
   const mark=document.createElement('mark');mark.textContent=m[0];
   frag.append(n.data.slice(start,m.index),mark);start=m.index+m[0].length
  }
  if(start){frag.append(n.data.slice(start));n.replaceWith(frag)}
 }
}
function drawReader(){
 $('reader').innerHTML=current&&mode!==2?detail(current):'';
 if(current&&mode!==2)decorate($('reader'))
 const reading=$('reader').querySelector('.reading');
 resourceFind(reading?.querySelector(':scope > .original'),reading)
}
function drawPage(anchor){
 const list=$('list'),total=Math.ceil(found.length/size());
 page=Math.max(0,Math.min(page,total-1));
 const rows=found.slice(page*size(),(page+1)*size());
 if(!rows.includes(current))current=rows[0];
 list.innerHTML=rows.map(b=>mode===2?detail(b,true):card(b)).join('')+(total>1?
 '<div class="page"><button data-step="-1" '+(!page?'disabled':'')+'>上一页</button>'+(page+1)+' / '+total+'<button data-step="1" '+(page===total-1?'disabled':'')+'>下一页</button></div>':'');
 if(!rows.length)list.innerHTML='<div class="empty">没有符合条件的物品<br><button data-act="reset">清空筛选</button></div>';
 decorate(list);drawReader();list.scrollTop=0;
 if(anchor&&current)list.querySelector('[data-n="'+current.n+'"]')?.scrollIntoView({block:'nearest'});
}
Favorites.onIgnore(()=>render(true));
function render(keep=false,reapply=true){
 if(reapply)Favorites.newQuery();
 if(reapply)pendingEdits.clear();
 const counts=filterItems();
 document.body.classList.toggle('continuous',mode===2);
 document.body.classList.remove('readingItem');
 buttons('cats',categories,category,'cat');buttons('modes',modes,mode,'mode');
 buttons('sorts',sorts.map((s,i)=>s+(sort===i&&i?(direction>0?' ↑':' ↓'):'')),sort,'sort');
 $('count').textContent=found.length+' 件';
 $('done').textContent='查看 '+found.length+' 件';
 drawFilters(counts);
 if(!keep||!found.includes(current))current=found[0];
 page=Math.floor(found.indexOf(current)/size());drawPage(keep)
}
function reset(){
 category=0;sort=0;direction=1;
 $('maxVolume').value=$('minDamage').value=$('hero').value='';chooseHero();
 $('q').value=$('budget').value='';$('noReq').checked=false;$('status').selectedIndex=$('scope').selectedIndex=0;
 terms.length=0;[...filters,...excluded].forEach(s=>s.clear());allOf.clear();
 if($('negative').classList.contains('on'))$('negative').click();
 render()
}
function selectItem(b){
 current=b;
 seen.add(b.id);save();
 if(mode===2)return;
 document.querySelectorAll('.card.selected').forEach(el=>el.classList.remove('selected'));
 $('list').querySelector('[data-n="'+b.n+'"]')?.classList.add('selected');
 drawReader();document.body.classList.add('readingItem')
}
let editing;
function edit(b){
 editing=b;
 $('summary').value=edits[b.id]?.summary||b.summary||'';
 $('tags').value=b.labels.join(' ');$('category').value=b.cat;
 for(const [k,g] of [['types',2],['bonus',3],['attrs',5]])$(k).value=b.facets[g].join(' ');
 $('editor').showModal()
}
function commit(value){
 if(value)edits[editing.id]=value;else delete edits[editing.id];
 if(!pendingEdits.has(editing.id)){
  const {cat,facets,search}=editing;
  pendingEdits.set(editing.id,{cat,facets,search});
 }
 prepare(editing);save();$('editor').close();current=editing;
 const row=$('list').querySelector('[data-n="'+editing.n+'"]');
 const top=$('list').scrollTop,readingTop=$('reader').querySelector('.reading')?.scrollTop;
 row.outerHTML=mode===2?detail(editing,true):card(editing);
 decorate($('list').querySelector('[data-n="'+editing.n+'"]'));
 $('list').scrollTop=top;
 drawReader();
 if(readingTop)$('reader').querySelector('.reading').scrollTop=readingTop;
}
$('edform').onsubmit=e=>{
 e.preventDefault();
 if(!split($('tags').value).length)return;
 commit({summary:$('summary').value.trim(),cat:$('category').value,labels:split($('tags').value),types:split($('types').value),bonus:split($('bonus').value),attrs:split($('attrs').value)})
};
$('cancel').onclick=()=>$('editor').close();
$('restore').onclick=()=>commit(null);
$('category').innerHTML=categories.slice(1).map(c=>'<option>'+c+'</option>').join('');
$('reset').onclick=reset;
$('negative').onclick=function(){
 const on=this.classList.toggle('on');this.setAttribute('aria-pressed',on);this.textContent=on?'排除中':'排除'
};
$('budget').oninput=$('maxVolume').oninput=$('minDamage').oninput=$('noReq').onchange=()=>render();
$('filtersBtn').onclick=()=>document.body.classList.add('filtering');
$('done').onclick=()=>document.body.classList.remove('filtering');
$('q').oninput=()=>{clearTimeout(timer);timer=setTimeout(render,180)};
$('scope').onchange=$('status').onchange=()=>render();
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
 document.body.classList.remove('filtering','readingItem')
});
document.addEventListener('click',async ev=>{
 const row=ev.target.closest('[data-n]'),b=row?items[+row.dataset.n]:current;
 const button=ev.target.closest('button');
 if(!button){
  if(row&&row.classList.contains('card')&&mode!==2&&!getSelection().toString())selectItem(b);
  if(row&&mode===2)selectItem(b);
  return
 }
 const d=button.dataset;
 if(d.jump){
  const pos=found.indexOf(b)+Number(d.jump),next=found[pos];
  if(!next)return;
  if(page!==Math.floor(pos/size())){page=Math.floor(pos/size());drawPage()}
  selectItem(next);
  const card=$('list').querySelector('[data-n="'+next.n+'"]');
  if(mode===2)card.querySelector('details').open=true;
  card.scrollIntoView({block:mode===2?'start':'nearest'});
  return
 }
 if(button.classList.contains('name'))return selectItem(b);
 if(d.cat!=null){category=+d.cat;filters[2].clear();excluded[2].clear();terms[2]='';return render()}
 if(d.f!=null){
  const g=d.f,v=d.v;
  if(!filters[g].delete(v)&&!excluded[g].delete(v)){
   const omit=button.closest('aside')&&$('negative').classList.contains('on');
   (omit?excluded:filters)[g].add(v)
  }
  return render()
 }
 if(d.all!=null){const g=+d.all;if(allOf.has(g)===(d.match==='all'))return;d.match==='all'?allOf.add(g):allOf.delete(g);return render()}
 if(d.mode!=null){
  if(mode===2){
   const top=$('list').getBoundingClientRect().top;
   const first=[...$('list').querySelectorAll('.full')].find(el=>el.getBoundingClientRect().bottom>top+20);
   if(first)current=items[+first.dataset.n]
  }
  mode=+d.mode;save();return render(true,false)
 }
 if(d.step){page+=+d.step;return drawPage()}
 if(d.sort!=null){direction=sort===+d.sort?-direction:1;sort=+d.sort;return render(true,false)}
 switch(d.act){
 case 'back':document.body.classList.remove('readingItem');if($('status').selectedIndex===2)render(false,false);break;
 case 'reset':reset();break;
 case 'edit':edit(b);break;
 case 'copy':
  try{await navigator.clipboard.writeText(b.text);message('已复制完整原文')}catch{message('复制失败，请选择原文手动复制')}break;

 }
});
for(const bar of document.querySelectorAll('.grip')){
 bar.onpointerdown=e=>bar.setPointerCapture(e.pointerId);
 bar.onpointermove=e=>{
  if(!bar.hasPointerCapture(e.pointerId))return;
  const left=bar.dataset.side==='left',w=innerWidth;
  const other=left?(mode===2?0:$('reader').offsetWidth):document.querySelector('aside').offsetWidth;
  const n=Math.max(left?195:300,Math.min(w-other-335,left?e.clientX:w-e.clientX));
  document.body.style.setProperty('--'+bar.dataset.side,n/w*100+'%')
 }
}
async function init(){
 const res=await fetch('books/rm31/atlas.json');
 if(!res.ok)throw Error(res.status);
 const data=await res.json();
 for(const p of data.pages){
  if(['物品附魔与改造','载具','智能神器','剧情物品'].some(x=>p.dir.includes('/'+x))||['手表插件','物品改造'].includes(p.title))continue;
  for(const b of p.blocks)if(b.kind==='候选物品'){
   b.n=items.length;b.page=p;prepare(b);items.push(b)
  }
 }
 window.keepAtlasQuery(()=>({category,mode,sort,direction,filters,excluded,allOf,opened,terms,negative:$('negative').classList.contains('on')}),s=>{
  ;({category,mode,sort,direction}=s)
  for(const [key,target] of Object.entries({filters,excluded}))target.forEach((set,i)=>s[key][i]?.forEach(v=>set.add(v)))
  for(const [key,target] of Object.entries({allOf,opened})){target.clear();s[key].forEach(v=>target.add(v))}
  Object.assign(terms,s.terms)
  if(s.negative)$('negative').click()
  chooseHero()
 })
 render();
 const index=await (await fetch('books/rm31/index.json')).json();
 for(const x of index.files)if(x.dir.startsWith('资源部分/物品'))sources.set(x.path,x.content);
 rules=index.files.filter(x=>/^n(699|700)\.htm$/.test(x.path)).map(x=>({...x,path:'books/rm31/'+x.path}));
 if(mode===2)linkRuleTerms($('list'),rules);else linkRuleTerms($('reader'),rules)
}
init().catch(err=>{
 console.error(err);
 if(!items.length)$('list').textContent='加载失败，请通过 TRPG典籍检索.exe 启动并确认 RM3.1 图鉴数据存在。';
 else message('部分内容加载失败，请刷新重试')
});



// 用编制索引时的字符偏移定位，避免同名物品或页面内交叉引用指向错误段落。
document.addEventListener('click',ev=>{
 const link=ev.target.closest('.actions a');
 if(!link)return;
 const row=link.closest('[data-n]'),b=row?items[+row.dataset.n]:current;
 const text=sources.get(b.page.path);
 if(!text?.startsWith(b.text,b.start))return;
 ev.preventDefault();
 const box=document.createElement('dialog');
 box.className='sourceBox';
 box.innerHTML='<form method="dialog"><button class="primary">关闭</button><strong></strong><a target="_blank" rel="noopener">打开原始网页 ↗</a></form><div class="original"></div>';
 box.querySelector('strong').textContent=b.page.title;
 const raw=box.querySelector('a');raw.href=link.href;raw.hidden=!!window.TrpgAndroid;
 const target=document.createElement('div');target.className='target';target.textContent=b.text;
 const area=box.querySelector('.original');area.append(text.slice(0,b.start),target,text.slice(b.start+b.text.length));
 linkRuleTerms(area,rules);box.onclose=()=>box.remove();document.body.append(box);box.showModal();
 area.scrollTop=target.offsetTop-20
});

