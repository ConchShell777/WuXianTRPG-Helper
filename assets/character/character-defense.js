const defenseKeys=['基础防御','闪避防御','全力防御','洞察防御','白刃格挡','盾牌防御','肉搏格挡','盔甲防御','天生防御','防御附加成功']
const defenseTypes={
 '伤害豁免':['伤害豁免','意志豁免','反射豁免','强韧豁免'],
 '伤害吸收':['物理伤害吸收','全伤害吸收'],
 '伤害减免':['DR/-','DR/魔法','DR/神兵','DR/银','DR/精金','DR/穿刺','DR/钝击','DR/挥砍'],
 '能量抗力':['全能量','火焰','寒冰','雷电','腐蚀','音波','光能','光明','黑暗'].map(k=>k+'抗力'),
 '其他':['伤害转化','硬度','伤害抵消','伤害忽略','伤害免疫','快速医疗','自定义']
}
function initDefense(){
 if(card.defenses)return
 card.defenses=[]
 if(val('姓名')!=='桓武 +15'||val('防御预设')!==exampleCard.fields.防御预设)return
 const configured=new Set(card.mods.map(m=>m.key))
 for(const [key,source,value] of [['基础防御','精通先攻',3],['基础防御','300英雄',3],['盔甲防御','原卡盔甲',8],['天生防御','原卡来源一',3],['天生防御','原卡来源二',3]]){
  if(!configured.has(key)&&!val(key+'公式'))card.mods.push({key,source,value})
 }
 for(const [type,formula] of [['火焰抗力','8'],['雷电抗力','4'],['光能抗力','4'],['腐蚀抗力','4'],['硬度','2'],['快速医疗','1+2']])
  card.defenses.push({type,formula,source:'原卡记录',note:''})
}
function specialRow(r,i){
 const name=r.type==='自定义'?r.name:r.type
 const control=(k,title)=>`<label>${title}<input data-defense-field="${k}" value="${esc(r[k])}"></label>`
 return `<article data-special="${i}">${edit?`<div class="grid">
 <label>防御类型<select data-defense-field="type">${Object.entries(defenseTypes).map(([group,list])=>`<optgroup label="${group}">${list.map(k=>`<option ${r.type===k?'selected':''}>${k}</option>`).join('')}</optgroup>`).join('')}</select></label>
 ${r.type==='自定义'?control('name','名称'):''}${control('formula','数值或公式')}${control('source','来源')}${control('note','适用条件 / 说明')}
 </div><div class="row"><output></output><button class="push" data-delete-special>移除</button></div>`:
 `<div class="row"><b>${esc(name||'自定义防御')}</b><output></output><small>${esc(r.source)}</small></div><p>${esc(r.note)}</p>`}</article>`
}
function defensePanel(){
 return `<section id="defense"><h2>防御预设</h2>
 <small>全力防御显示采取该动作时的额外闪避加值。格挡和盾牌数值按实际装备及动作选用。</small>
 ${adjustmentRows(defenseKeys)}
 <div class="row"><h3>防御特殊属性</h3>${edit?'<button id="addSpecial" class="push">＋ 添加特殊属性</button>':''}</div>
 <small>分条记录，按伤害类型和适用条件选用。同类抗力、减免与吸收不直接相加。</small>
 <div id="specialList">${card.defenses.map(specialRow).join('')}</div>
 ${field('其他防御模式','long')}
 ${val('防御预设')?`<details><summary>旧版防御预设原文（不参与计算）</summary><p>${esc(val('防御预设'))}</p></details>`:''}
 </section>`
}
function refreshDefense(){
 if(tab!==2||!card.defenses.length)return
 const v=variables()
 for(const el of page.querySelectorAll('[data-special]')){
  const r=card.defenses[el.dataset.special],n=calculate(String(r.formula),v,true)
  el.querySelector('output').textContent=!r.formula?'':Number.isFinite(n)?`${edit?'结果 ':''}${Math.floor(n)}`:'请检查公式'
 }
}
function redrawSpecial(){
 $('#specialList').innerHTML=card.defenses.map(specialRow).join('')
 refreshDefense();save()
}
page.addEventListener('input',e=>{
 const k=e.target.dataset.defenseField
 if(!edit||!k)return
 const r=card.defenses[e.target.closest('[data-special]').dataset.special]
 r[k]=e.target.value
 if(k==='type')redrawSpecial()
 else{refreshDefense();save()}
})
page.addEventListener('click',e=>{
 if(!edit)return
 if(e.target.id==='addSpecial'){
  card.defenses.push({type:'火焰抗力',formula:'',source:'',note:''})
  redrawSpecial()
  $('#specialList article:last-child select').focus()
 }else if(e.target.hasAttribute('data-delete-special')&&confirm('确定移除这条防御特殊属性？')){
  card.defenses.splice(+e.target.closest('[data-special]').dataset.special,1)
  redrawSpecial()
 }
})

