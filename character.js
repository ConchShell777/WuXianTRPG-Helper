const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const attrs='力量 敏捷 耐力 智力 感知 决心 风度 操控 沉着'.split(' ')
const parts=['基础','内在','增强','修行','基因锁','传奇']
const groups=['运动 肉搏 驾驶 枪械 手上功夫 隐藏 求生 白刃 弓箭','学识 电脑 手艺A 手艺B 手艺C 调查 医学 神秘学 科学','动物沟通 感受 表达A 表达B 表达C 胁迫 交际 掩饰']
const tabs=['技能速查','人物档案','属性与检定','基础技能','强化与装备','轮回记录']
const actions=['标准动作','移动动作','迅捷动作','即时动作','自由动作','整轮动作','被动','其他']
const blank=()=>({fields:{体积:5,...Object.fromEntries(attrs.map(a=>[a+'基础',1]))},skills:[]})
const key='trpg.characters.v1'
let db=JSON.parse(localStorage.getItem(key)||'null')||{cards:[blank()],i:0}
if(!db.exampleAdded){
 db.cards.push(structuredClone(exampleCard))
 db.exampleAdded=true
}
const columns=()=>card.columns||[]
let card=db.cards[db.i], edit=!localStorage.getItem(key),tab=edit?1:0
const val=k=>card.fields[k]??''
const num=k=>Number(val(k))||0
function save(){
  try{localStorage.setItem(key,JSON.stringify(db));$('#status').textContent='已自动保存到浏览器'}
  catch{$('#status').textContent='保存失败，请立即导出备份'}
}
// 跑团临时值按本标签页和角色隔离，不写入人物卡或兑换记录。
const sessionBonuses=JSON.parse(sessionStorage.getItem('trpg.temporary')||'{}')
function delta(a){return edit?0:sessionBonuses[db.i]?.[a]||0}
function attributeName(a){
 if(edit)return a+' '+buyButton(a)
 return `<span class="tempControls"><button data-shift-attr="${a}" data-step="-1" aria-label="临时降低${a==="属性"?"全属性":a}">−</button>${a}<button data-shift-attr="${a}" data-step="1" aria-label="临时提高${a==="属性"?"全属性":a}">＋</button></span>`
}
function total(a){return delta(a)+[...parts.slice(0,5),...columns()].reduce((n,p)=>n+(p==='基因锁'&&!val('开启基因锁')?0:num(a+p)),0)}
function summary(commit=true){
  $('#name').textContent=val('姓名')||'未命名角色'
  $('#cards').innerHTML=db.cards.map((c,i)=>`<option value="${i}" ${i===db.i?'selected':''}>${i+1} · ${esc(c.fields.姓名||'未命名')}</option>`).join('')
  $('#stats').innerHTML=Object.entries(derived()).map(([k,v])=>`<div class="stat">${k}<strong>${stat(k,v)}</strong></div>`).join('')
  showHealth();gauges(commit)
  showBudget();refreshAdjustments();refreshCombat();refreshDefense()
  balance()
  document.querySelectorAll('[data-leg]').forEach(t=>t.textContent=leg(t.dataset.leg))
  document.querySelectorAll('[data-bonus]').forEach(t=>t.textContent='附加成功 +'+skillBonus(t.dataset.bonus))
  document.querySelectorAll('[data-total]').forEach(t=>{
   const a=t.dataset.total,d=delta(a)
   t.textContent=total(a)+(d?`（${d>0?'+':''}${d}）`:'')
   t.style.color=d>0?'#236a53':d<0?'#b42323':''
  })
  if($('#clearTemp'))$('#clearTemp').disabled=!attrs.some(delta)
}
function input(k,type='text',id=-1){
  const v=esc(id<0?val(k):card.skills[id][k])
  if(!edit)return v||'—'
  const data=`data-key="${esc(k)}" data-id="${id}" aria-label="${esc(k)}"`
  if(type==='long'||(tab===4&&type==='text'))return `<textarea ${data}>${v}</textarea>`
  if(Array.isArray(type))return `<select ${data}>${type.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('')}</select>`
  return `<input ${data} type="${type}" placeholder="${k.endsWith('专业')?'专业 / 子项':type==='number'?'0':''}" value="${v}">`
}
function field(k,type='text',id=-1){
  if(!edit&&val(k)==='')return ''
  return `<label data-jump="${esc(k)}" class="${type==='long'?'wide':''}">${k}${edit?input(k,type,id):`<p>${esc(val(k))}</p>`}</label>`
}
function block(title,short='',long=''){
  const rows=[...short.split(' ').filter(Boolean).map(k=>field(k)),...long.split(' ').filter(Boolean).map(k=>field(k,'long'))].join('')
  return rows?`<section><h2>${title}</h2><div class="grid">${rows}</div></section>`:''
}
function attributes(){
 const bonuses=[...parts.slice(0,5),...columns()]
 const types=edit?[...bonuses,'传奇','合计']:['合计','传奇',...bonuses]
 return `<section><h2>属性</h2><p id="budget"></p>${edit?`<label><input style="display:inline;width:auto" type="checkbox" id="gene" ${val('开启基因锁')?'checked':''}> 启用基因锁加值</label>`:val('开启基因锁')?'基因锁已开启':'基因锁关闭'}
 <div class="row"><small>${edit?'横向滑动查看全部加值':'属性两侧 ± 临时调整，每次 1 点'}</small>${edit?'<button id="column" class="push">＋ 新增加值列</button>':'<button class="push" id="clearTemp">清除临时调整</button>'}</div>
 <div class="scroll attrScroll ${edit?'':'compact'}" tabindex="0"><table><tr><th>${edit?"属性":attributeName("属性")}</th>${types.map(p=>`<th>${esc(p)}</th>`).join('')}</tr>
 ${attrs.map(a=>`<tr><th>${attributeName(a)}</th>${types.map(p=>p==='合计'?`<td data-total="${a}"></td>`:p==='传奇'?`<td data-leg="${a}"></td>`:`<td>${input(a+p,'number')}</td>`).join('')}</tr>`).join('')}</table></div>
 <small>RM3.1 · 属性达到 6、11、16… 自动获得传奇。运动和求生的「自我保护」、调查的「侦查」专业自动加 1 DP。其他专长、装备加值请填入修正。</small></section>
 ${adjustmentPanel()}`+
 combatPanel()+defensePanel()+poolEditor()
}
function basic(){
 return '<section id="budget"></section>'+groups.map((g,i)=>`<section><h2>${['生理','心智','互动'][i]}系 · 等级与专业</h2>${g.split(' ').filter(k=>edit||num(k)||val(k+'专业')).map(k=>`<div class="row" style="margin-bottom:8px"><b style="width:86px">${k}</b><div style="width:72px">${input(k,'number')}</div><div style="flex:1">${input(k+'专业')}</div><small data-bonus="${k}"></small>${buyButton(k)}</div>`).join('')||'暂无已学技能'}</section>`).join('')
}
function abilities(){
 return `<section><div class="row"><input id="q" type="search" placeholder="搜索技能、专业、来源或效果"><select id="action">${['全部动作',...actions].map(a=>`<option>${a}</option>`).join('')}</select>
 <label><input style="width:auto;display:inline" type="checkbox" id="ready" ${edit?'':'checked'}> 仅可用</label>
 ${edit?'<button class="on" id="add">＋ 添加能力</button>':''}</div>
 <div id="list"></div></section>`
}
function filter(){
 const words=$('#q').value.toLowerCase().trim().split(/\s+/)
 const match=s=>words.every(w=>s.toLowerCase().includes(w))
 const action=$('#action').selectedIndex
 let html=''
 card.skills.forEach((s,i)=>{
  if(!match(Object.values(s).join(' '))||action&&s.动作!==actions[action-1]||$('#ready').checked&&s.状态==='不可用')return
  html+=edit?`<article><div class="grid">${['名称','来源','动作','消耗','范围','冷却','状态','效果'].map(k=>field(k,k==='动作'?actions:k==='状态'?['可用','不可用']:k==='效果'?'long':'text',i)).join('')}</div><button data-remove="${i}">删除能力</button></article>`:
  `<details><summary>${esc(s.名称||'未命名能力')}<span>${[s.动作,s.消耗&&'消耗 '+s.消耗,s.范围&&'范围 '+s.范围,s.冷却&&'冷却 '+s.冷却,s.状态].filter(Boolean).map(esc).join(' · ')}</span></summary><small>${esc(s.来源)}</small><p>${esc(s.效果||'暂无效果说明')}</p></details>`
 })
 if(!edit&&!action)for(const k of groups.join(' ').split(' ')){
  const text=k+' '+num(k)+' 级　附加成功 +'+skillBonus(k)+'　'+val(k+'专业')
  if((num(k)>0||val(k+'专业'))&&match(text))html+=`<p>${esc(text)}</p>`
 }
 $('#list').innerHTML=html||'<p>暂无匹配技能。开启编辑后可添加能力，或在「基础技能」填写等级和专业。</p>'
 outline()
}
function layout(){
 const single=localStorage.getItem('trpg.single')==='1'
 $('#page').classList.toggle('single',tab===4&&single)
 $('#layout').textContent=single?'切换多列':'每行一件'
}
function render(){
 prepare();initPools();initAdjustments();initDefense()
 $('#mode').textContent=edit?'完成编辑 · 预览':'开启编辑'
 $('#topMode').textContent=$('#mode').textContent
 $('#page').className=tab===4?'gear':''
 $('nav').innerHTML=tabs.map((t,i)=>`<button data-tab="${i}" class="${tab===i?'on':''}">${t}</button>`).join('')
 const pages=[abilities,()=>block('人物档案','姓名 性别 年龄 身高 体重 种族 国籍 语言 阵营 美德 恶德','外貌与特征 性格与个性 背景概述')+block('角色特性','','天赋 缺陷 怪癖 专长')+featCost(),attributes,basic,
 ()=>block('强化','','血统 改造 瞳术 修真功法 魔导书 称号 技艺 心法 施法者职能 轮回者能力')+block('装备与行囊','头盔 护符 腰带 盔甲 手套 左戒指 右戒指 鞋袜','概念武装 手持物品 消耗品 无装备位 负重物品 储物空间'),
 ledger]
 $('#page').innerHTML=pages[tab]()||'<section>此页还没有记录，请开启编辑填写。</section>'
 if(tab===4){
  const heading=[...$('#page').querySelectorAll('h2')].find(h=>h.textContent==='装备与行囊')
  if(heading){
   heading.insertAdjacentHTML('beforebegin','<button id="layout"></button>')
   layout()
   $('#layout').onclick=()=>{
    localStorage.setItem('trpg.single',$('#page').classList.contains('single')?'0':'1')
    layout()
   }
  }
 }
 if(tab===0)filter()
 mobileCards();outline();offsets()
 summary()
}
$('#page').oninput=e=>{
 const t=e.target,{key:k,id}=t.dataset
 if(t.dataset.budget!==undefined)return
 if(edit&&t.dataset.row!==undefined){
  rows()[t.dataset.row][t.dataset.col]=t.value
  balance();save();return
 }
 if(k&&edit){
  const target=id<0?card.fields:card.skills[id]
  target[k]=t.value
  if(tab===4)outline()
  save()
  if(id<0)summary(false)
 }else if(t.id==='gene'){card.fields.开启基因锁=t.checked;commitHealth(health());save();summary()}
 else if(['q','action','ready'].includes(t.id))filter()
}
$('#page').onchange=e=>{
 if(edit&&e.target.dataset.id==='-1'){
  const key=e.target.dataset.key
  const item=items.find(k=>levelKey(k)===key)
  if(item&&rows().some(r=>r.item===item)){
   const bought=rows().filter(r=>r.item===item).reduce((n,r)=>n+r.count,0)
   const next=Math.trunc(num(key))
   card.fields[key]=attrs.includes(item)?next:Math.max(bought,Math.min(15,next))
   e.target.value=card.fields[key]
   reprice(item)
   summary()
  }
  commitHealth(health());gauges();save()
 }
}
$('nav').onclick=e=>{if(e.target.dataset.tab){const deep=$('#page').getBoundingClientRect().top<0;tab=+e.target.dataset.tab;render();if(deep)window.scrollBy(0,$('#page').getBoundingClientRect().top-($('#top').classList.contains('fixed')?$('nav').getBoundingClientRect().bottom:0)-10)}}
$('#page').onclick=e=>{
 const a=e.target.dataset.shiftAttr
 if(!edit&&(a||e.target.id==='clearTemp')){
  if(a){
   const bonuses=sessionBonuses[db.i]??={}
   for(const name of a==="属性"?attrs:[a])bonuses[name]=delta(name)+Number(e.target.dataset.step)
  }else delete sessionBonuses[db.i]
  sessionStorage.setItem('trpg.temporary',JSON.stringify(sessionBonuses))
  commitHealth(health())
  summary();save();return
 }
 if(!edit)return
 if(e.target.id==='add'){
  card.skills.unshift({动作:actions[0],状态:'可用'})
  save();render();$('[data-key="名称"]').focus()
 }
 if(e.target.dataset.remove&&confirm('删除这项能力？')){
  card.skills.splice(+e.target.dataset.remove,1);save();render()
 }
}
$('#topMode').onclick=()=>$('#mode').click()
if(!CSS.supports('field-sizing','content')){
 const fit=t=>{
  t.style.height='auto'
  t.style.height=(t.scrollHeight+2)+'px'
 }
 const resize=()=>document.querySelectorAll('#page textarea').forEach(fit)
 $('#page').addEventListener('input',e=>{if(e.target.matches('textarea'))fit(e.target)})
 new MutationObserver(resize).observe($('#page'),{childList:true,subtree:true,attributes:true,attributeFilter:['class']})
 window.addEventListener('resize',resize)
}
$('#mode').onclick=()=>{edit=!edit;save();render()}
function choose(i,editing){
 db.i=i;card=db.cards[i];edit=editing;tab=edit?1:0;save();render()
}
$('#cards').onchange=e=>choose(+e.target.value,false)
$('#create').onclick=()=>choose(db.cards.push(blank())-1,true)
$('#backup').onclick=()=>{
 if(window.TrpgAndroid)return TrpgAndroid.exportCard(String(val('姓名')||'人物卡'),JSON.stringify(card,null,2))
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(card,null,2)],{type:'application/json'}))
 a.download=(val('姓名')||'人物卡')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('#restore').onclick=()=>$('#file').click()
$('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
  const data=JSON.parse(await file.text())
  const valid=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.values(o).every(v=>['string','number','boolean'].includes(typeof v))
  if(data.columns!==undefined&&(!Array.isArray(data.columns)||!data.columns.every(k=>typeof k==='string'&&k.trim()&&!parts.includes(k))||new Set(data.columns).size!==data.columns.length))throw Error()
  if(data.purchases!==undefined&&(!Array.isArray(data.purchases)||!data.purchases.every(valid)))throw Error()
  if(data.defenses!==undefined&&(!Array.isArray(data.defenses)||!data.defenses.every(valid)))throw Error()
  if(data.mods!==undefined&&(!Array.isArray(data.mods)||!data.mods.every(m=>valid(m)&&Object.hasOwn(defaults,m.key)&&typeof m.source==='string'&&Number.isFinite(Number(m.value)))))throw Error()
  if(data.attacks!==undefined&&(!Array.isArray(data.attacks)||!data.attacks.every(a=>a&&Array.isArray(a.parts)&&a.parts.every(valid)&&typeof a.mode==='string'&&['8','9','10'].includes(String(a.die)))))throw Error()
  if(data.pools!==undefined&&(!Array.isArray(data.pools)||!data.pools.every(p=>valid(p)&&['能量池','刻度'].includes(p.kind)&&[p.name,p.formula,p.desc].every(x=>typeof x==='string'))))throw Error()
  if(data.sessions!==undefined&&(!Array.isArray(data.sessions)||!data.sessions.length||!data.sessions.every(valid)||(data.purchases||[]).some(r=>!Number.isInteger(r.stage)||!data.sessions[r.stage]||(r.item&&(!items.includes(r.item)||!Number.isSafeInteger(r.count)||r.count<1||(!attrs.includes(r.item)&&r.count>15))))))throw Error()
  if(!valid(data.fields)||!Array.isArray(data.skills)||!data.skills.every(valid))throw Error()
  choose(db.cards.push(data)-1,false)
 }catch{alert('请使用本页保存或导出的人物卡 JSON 文件。')}
 e.target.value=''
}


