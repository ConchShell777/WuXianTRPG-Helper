const metrics=['攻击 DP','攻击附加成功','伤害上限','破甲','破魔','高速']
const modes={
 肉搏攻击:['力量','肉搏'],白刃攻击:['力量','白刃'],
 投掷攻击:['敏捷','运动'],重投掷攻击:['力量','运动'],
 弓箭攻击:['敏捷','弓箭'],枪械攻击:['敏捷','枪械'],弩攻击:['敏捷','枪械'],
 火炮攻击:['智力','枪械'],法术攻击:['智力','神秘学'],自定义:[]
}
function attackDefaults(mode){
 const [attr,skill]=modes[mode]||[]
 if(!attr)return []
 const power=skill==='神秘学'?'威力值':'武器伤害'
 const dp=[attr,skill,power]
 if(attr==='力量')dp.push('传奇力量')
 dp.push('-目标防御')
 if(['运动','枪械'].includes(skill))dp.push('-距离减值')
 const successes=['传奇'+attr,skill+'附加成功']
 if(skill!=='神秘学')successes.push('未受训修正')
 const cap=skill==='枪械'?['武器伤害*2',skill]:[skill==='运动'?'力量':attr,skill,power]
 if(attr==='力量')cap.push('传奇力量*(传奇力量+1)/2')
 if(skill==='弓箭')cap.push('弓的力量要求')
 if(attr==='敏捷'&&['弓箭','运动'].includes(skill))cap.push('传奇敏捷*3')
 return [dp,successes,cap].flatMap((list,metric)=>list.map(formula=>({metric,formula,base:true})))
}
function attackField(a,key,label,type='text'){
 const v=esc(a[key]??(type==='number'?0:''))
 if(!edit)return v?`<label>${label}<p>${v}</p></label>`:''
 const prop=`data-atk-key="${key}"`
 return `<label>${label}${type==='long'?`<textarea ${prop}>${v}</textarea>`:`<input ${prop} type="${type}" value="${v}">`}</label>`
}
function attackLine(a,m){
 return `<div class="attackLine" data-metric="${m}"><div class="row"><b>${metrics[m]}</b><output></output>${edit?`<button class="push" data-add-part="${m}">＋ 加值</button>`:''}</div>
 <div class="terms">${a.parts.map((p,j)=>{
  if(p.metric!==m)return ''
  return `<div class="term ${p.base?'':'bonus'}" data-piece-id="${j}">${edit?
  `${p.base?'':`<input placeholder="来源" aria-label="来源" data-piece="source" value="${esc(p.source)}">`}<input aria-label="公式或数值" data-piece="formula" value="${esc(p.formula)}" placeholder="公式或数值">`:
  `<span>${esc(p.source?p.source+' · ':'')}${esc(p.formula)}</span>`}
  <strong></strong>${edit?'<button data-cut title="移除" aria-label="移除">−</button>':''}</div>`
 }).join('')}</div></div>`
}
function attackMarkup(a,i){
 const field=(...args)=>attackField(a,...args)
 const spell=a.mode==='法术攻击'
 return `<article data-attack="${i}"><div class="row"><h3>${esc(a.title||(a.mode==='自定义'&&a.custom)||a.mode)}</h3>${edit?'<button class="push" data-delete-attack>删除预设</button>':''}</div>
 <div class="grid">${edit?field('title','标题')+`<label>攻击方式<select data-atk-key="mode">${Object.keys(modes).map(k=>`<option ${a.mode===k?'selected':''}>${k}</option>`).join('')}</select></label>`:`<span>攻击方式　${esc(a.mode==='自定义'?a.custom:a.mode)}</span>`}
 ${a.mode==='自定义'&&edit?field('custom','自定义方式'):''}
 ${field('power',spell?'威力值':a.mode==='肉搏攻击'?'天生武器伤害':'武器伤害','number')}
 ${field('defense','目标有效防御','number')}
 ${['运动','枪械'].includes(modes[a.mode]?.[1])?field('distance','距离减值','number'):''}
 ${a.mode==='弓箭攻击'?field('bow','弓的力量要求','number'):''}</div>
 ${edit?'<small>蓝色为方式自带的公式，金色为额外加值。切换方式会替换蓝色项。专业、装备和特殊效果请按实际情况添加。无需扣防御时填 0。</small>':''}
 ${[0,1,2].map(m=>attackLine(a,m)).join('')}
 <h4>攻击特殊属性</h4><div class="attackMini">${[3,4,5].map(m=>attackLine(a,m)).join('')}</div>
 <div class="grid">${edit?`<label>加骰<select data-atk-key="die">${[10,9,8].map(n=>`<option ${n===+a.die?'selected':''}>${n}</option>`).join('')}</select></label>`:`<b>${a.die} 加骰</b>`}
 ${+a.die<10?field('origin','加骰来源')+(a.origin?'':'<small class="red">请补充加骰来源</small>'):''}</div>
 ${field('effect','命中额外特效','long')}</article>`
}
function combatPanel(){
 return `<section id="combat"><div class="row"><h2>战斗预设</h2>${edit?'<button class="push on" id="addAttack">＋ 添加攻击预设</button>':''}</div>
 ${(card.attacks||[]).map(attackMarkup).join('')||'<p>暂无攻击预设</p>'}
 ${val('攻击预设')?field('攻击预设','long'):''}</section>`
}
function attackVariables(a,vars){
 const skill=modes[a.mode]?.[1]
 return {...vars,武器伤害:+a.power||0,威力值:+a.power||0,目标防御:+a.defense||0,距离减值:+a.distance||0,弓的力量要求:+a.bow||0,未受训修正:skill&&!num(skill)?-1:0}
}
function refreshCombat(){
 if(tab!==2||!card.attacks?.length)return
 const vars=variables()
 for(const box of page.querySelectorAll('[data-attack]')){
  const a=card.attacks[box.dataset.attack],skill=modes[a.mode]?.[1]
  const v=attackVariables(a,vars)
  for(const line of box.querySelectorAll('[data-metric]')){
   let sum=0
   for(const tile of line.querySelectorAll('[data-piece-id]')){
    const n=calculate(String(a.parts[tile.dataset.pieceId].formula),v,true)
    tile.querySelector('strong').textContent=Number.isFinite(n)?+n.toFixed(4):'？'
    sum+=Number.isFinite(n)?n:NaN
   }
   line.querySelector('output').textContent=!Number.isFinite(sum)?'请检查公式':skill==='神秘学'&&!num(skill)&&line.dataset.metric==='0'?'未受训 · 自动失败':Math.floor(sum)
  }
 }
}
function redrawAttack(box,a){
 const i=box.dataset.attack
 box.outerHTML=attackMarkup(a,i)
 refreshCombat();outline();save()
}
page.addEventListener('input',e=>{
 const t=e.target,box=t.closest('[data-attack]')
 if(!edit||!box)return
 const a=card.attacks[box.dataset.attack],key=t.dataset.atkKey
 if(t.dataset.piece)a.parts[t.closest('[data-piece-id]').dataset.pieceId][t.dataset.piece]=t.value
 else if(key){
  a[key]=t.value
  if(key==='die'&&+a.die<10)a.origin??='武器'
  if(key==='mode')a.parts=[...attackDefaults(a.mode),...a.parts.filter(p=>!p.base)]
  if(key==='mode'||key==='die')return redrawAttack(box,a)
  if(key==='title'||key==='custom'){
   box.querySelector('h3').textContent=a.title||(a.mode==='自定义'&&a.custom)||a.mode
   outline()
  }
  if(key==='origin')box.querySelector('.red')?.remove()
 }
 refreshCombat();save()
})
page.addEventListener('click',e=>{
 if(!edit)return
 const t=e.target,d=t.dataset,box=t.closest('[data-attack]')
 if(t.id==='addAttack'){
  const mode='肉搏攻击'
  ;(card.attacks??=[]).push({mode,die:10,origin:'武器',parts:attackDefaults(mode)})
  $('#combat').outerHTML=combatPanel()
  refreshCombat();outline();save()
  $(`[data-attack="${card.attacks.length-1}"] input`).focus()
  return
 }
 if(!box)return
 const a=card.attacks[box.dataset.attack]
 if('deleteAttack' in d){
  if(!confirm('确定删除整个攻击预设？'))return
  card.attacks.splice(+box.dataset.attack,1);render();save();return
 }
 if('addPart' in d){
  a.parts.push({metric:+d.addPart,source:+d.addPart>=3?'武器':'',formula:'0'})
  const i=box.dataset.attack
  redrawAttack(box,a)
  $(`[data-attack="${i}"] [data-piece-id="${a.parts.length-1}"] input`).focus()
 }else if('cut' in d&&confirm('确定移除这个分项？')){
  a.parts.splice(+t.closest('[data-piece-id]').dataset.pieceId,1)
  redrawAttack(box,a)
 }
})

