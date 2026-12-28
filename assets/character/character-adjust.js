const defaults={
 体积:'基础体积',
 生命上限:'耐力+体积+传奇耐力*(传奇耐力+1)/2',
 意志值:'决心+沉着+传奇决心+传奇沉着',
 先攻:'敏捷+沉着+传奇沉着',
 基础防御:'取低(敏捷,感知)',
 闪避防御:'传奇敏捷',全力防御:'基础防御',洞察防御:'传奇感知',
 白刃格挡:'白刃',盾牌防御:'装备体积',肉搏格挡:'肉搏',盔甲防御:'0',天生防御:'0',
 防御附加成功:'传奇敏捷+传奇感知',
 基础速度:'体积+敏捷+力量+3*传奇敏捷',
 '敏感范围（米）':'感知*10+10*传奇感知*(传奇感知+1)',
 '模糊视距（米）':'10*敏感范围',
 意志检定:'意志值+传奇决心',意志豁免:'意志值+传奇决心',
 反射豁免:'敏捷+运动+运动自我保护',强韧豁免:'耐力+求生+求生自我保护',侦查:'感知+调查+调查侦查'
}
const aliases={体积:['体型'],生命上限:['生命值','生命池','最大生命值','生命值上限'],意志值:['意志','意志力','意志力上限'],基础速度:['基础移动速度']}
const sources=['血统','改造','瞳术','装备','修真','能量池','心法']
const labelFor=k=>k==='生命上限'?'生命值':k
function initAdjustments(){
 if(card.mods)return
 card.mods=[]
 for(const key of Object.keys(defaults)){
  if(num(key+'修正'))card.mods.push({key,source:'原卡修正',value:num(key+'修正')})
  delete card.fields[key+'修正']
 }
}
function resolveStats(testKey,testFormula){
 const values=variables(true),results={},bases={},errors=[]
 for(const [k,s] of [['运动','自我保护'],['求生','自我保护'],['调查','侦查']])
  values[k+s]=Number(String(val(k+'专业')).includes(s))
 for(const [k,original] of Object.entries(defaults)){
  const formula=k===testKey?testFormula:val(k+'公式')||original
  let n=calculate(String(formula),values)
  if(!Number.isFinite(n)){
   errors.push(k)
   n=calculate(original,values)
  }
  bases[k]=n
  const extra=card.mods.reduce((sum,m)=>m.key===k&&!m.success?sum+Number(m.value):sum,0)
  const result=k==='生命上限'?Math.max(0,Math.floor(n+extra)):n+extra
  if(k!=='体积'&&(!defenseKeys.includes(k)||k==='基础防御'||k==='防御附加成功'))results[k]=result
  values[k.split('（')[0]]=result
  for(const alias of aliases[k]||[])values[alias]=result
 }
 return {values,results,bases,errors}
}
function derived(){return resolveStats().results}
function splitTerms(formula){
 const parts=[]
 let level=0,start=0
 for(let i=0;i<formula.length;i++){
  const c=formula[i]
  if('（('.includes(c))level++
  if('）)'.includes(c))level--
  if(!level&&'+＋'.includes(c)&&/[^+＋−*/×÷-]$/.test(formula.slice(start,i).trim())){
   parts.push(formula.slice(start,i).trim())
   start=i+1
  }
 }
 return [...parts,formula.slice(start).trim()]
}
function termsFor(k){return splitTerms(String(val(k+'公式')||defaults[k]))}
const quick=['意志检定','意志豁免','反射豁免','强韧豁免','侦查']
function adjustmentPanel(){
 const general=Object.keys(defaults).filter(k=>!defenseKeys.includes(k)&&!quick.includes(k))
 return `<section><h2>衍生属性</h2>
 <small>蓝色为基础公式各项，金色为额外修正。基础值在各项相加后向下取整。</small>
 <datalist id="sourceOptions">${sources.map(s=>`<option value="${s}"></option>`).join('')}</datalist>
 ${adjustmentRows(general)}
 <div class="grid">${field('陆行速度')}${field('飞行速度')}</div></section>
 <section><h2>检定速查</h2><datalist id="checkTypes">${[...new Set(["无",...parts.slice(0,5),...columns(),"内在","士气","器械"])].map(t=>`<option value="${esc(t)}"></option>`).join("")}</datalist>${adjustmentRows(quick)}</section>`
}
function checkBonusType(m){return String(m.bonusType??'').trim()||'无'}
function modLabel(m){
 const type=quick.includes(m.key)&&!m.success&&checkBonusType(m)
 return (m.source||'未注明来源')+(type?' · '+type:'')
}
function adjustmentRows(keys){
 return keys.map(k=>`<div class="adjustment" data-stat="${k}">
 <div class="row"><h3>${labelFor(k)}</h3><output></output></div>
 <div class="terms">
 ${termsFor(k).map((term,i)=>term==='(0)'?(edit?`<button data-restore="${i}">恢复 ${esc(splitTerms(defaults[k])[i]||'默认项')}</button>`:''):`<div class="term" data-term="${i}"><span>${esc(term)}</span><strong></strong>${edit?`<button data-edit-term="${i}" title="修改公式" aria-label="修改公式">🔧</button>${term!==splitTerms(defaults[k])[i]?`<button data-restore="${i}">重置</button>`:''}`:''}</div>`).join('')}
 ${card.mods.map((m,i)=>{
  if(m.key!==k)return ''
  const typed=quick.includes(k)&&!m.success
  const label=m.success?'附加成功':'加值'
  return `<div class="term bonus" data-mod="${i}" style="flex-wrap:wrap;max-width:100%">
   ${m.success?'<b>附加成功</b>':''}
   ${edit?`<input list="sourceOptions" aria-label="来源" placeholder="选择或填写来源" data-part="source" value="${esc(m.source)}">
   ${typed?`<input list="checkTypes" aria-label="加值类型" placeholder="加值类型" data-part="bonusType" value="${esc(checkBonusType(m))}">`:''}
   <input data-part="value" type="number" aria-label="${label}" value="${esc(m.value)}"><button data-minus title="移除修正" aria-label="移除修正">−</button>`:
   `<span>${esc(modLabel(m))}</span><strong>${+m.value>=0?'+':''}${esc(m.value)}</strong>`}
  </div>`
 }).join('')}
 </div>
 ${edit?`<div class="row"><button data-plus>＋ 添加修正</button>${quick.includes(k)?'<button data-plus="success">＋ 添加附加成功</button>':''}${k==='体积'?`基础体积 ${input('体积','number')}`:k==='盾牌防御'?`装备体积 ${input('装备体积','number')}`:''}${val(k+'公式')?'<button class="push" data-reset>重置整栏公式</button>':''}</div>
 <div hidden class="termEditor"><div class="row"><input class="expression" aria-label="${labelFor(k)}分项公式"><button data-drop-term>移除</button></div>
 <div class="row"><button data-apply>应用</button><button data-cancel>取消</button>
 ${k==='基础防御'?'<button data-high>取高（敏捷，感知）</button>':''}
 <small class="red"></small></div></div>`:''}
 </div>`).join('')
}
function refreshAdjustments(){
 if(tab!==2)return
 const {values,bases,errors}=resolveStats()
 for(const box of page.querySelectorAll('[data-stat]')){
  const k=box.dataset.stat,n=values[k.split('（')[0]],b=bases[k]
  box.querySelectorAll('[data-term]').forEach(tile=>{
   const n=calculate(tile.querySelector('span').textContent,values,true)
   tile.querySelector('strong').textContent=Number.isFinite(n)?Number(n.toFixed(4)):'—'
  })
  box.querySelector('output').textContent=`${quick.includes(k)?checkResult(k,n):n}　（基础 ${b}，修正 ${n-b>=0?'+':''}${n-b}）${errors.includes(k)?' 公式无效，使用默认值':''}`
 }
}
page.addEventListener('input',e=>{
 const t=e.target
 if(!edit||!t.dataset.part)return
 const m=card.mods[t.closest('[data-mod]').dataset.mod]
 m[t.dataset.part]=t.value
 if(t.dataset.part==='value')summary(false)
 save()
})
page.addEventListener('change',e=>{
 if(e.target.dataset.part==='bonusType'&&!e.target.value.trim()){
  const m=card.mods[e.target.closest('[data-mod]').dataset.mod]
  m.bonusType=e.target.value='无'
  save()
 }
 if(e.target.dataset.part==='value'){commitHealth(health());summary();save()}
})
page.addEventListener('click',e=>{
 const box=e.target.closest('[data-stat]')
 if(!edit||!box||!e.target.matches('button'))return
 const k=box.dataset.stat,d=e.target.dataset
 const editor=box.querySelector('.termEditor'),t=editor.querySelector('input'),msg=editor.querySelector('.red')
 if('editTerm' in d){
  editor.hidden=false
  editor.dataset.index=d.editTerm
  t.value=termsFor(k)[d.editTerm]
  msg.textContent=''
  t.select()
  return
 }
 if('cancel' in d){editor.hidden=true;return}
 if('high' in d){t.value='取高(敏捷,感知)';t.focus();return}
 if(('minus' in d||'dropTerm' in d)&&!confirm('确定移除此项？相关数值将重新计算。'))return
 if(('reset' in d||'restore' in d)&&!confirm('确定恢复默认公式？额外修正会保留。'))return
 if('dropTerm' in d||'restore' in d){
  const terms=termsFor(k),i=Number(d.restore??editor.dataset.index)
  const original=splitTerms(defaults[k])
  terms[i]='dropTerm' in d?'(0)':original[i]??'0'
  if(terms.join('+')===defaults[k])delete card.fields[k+'公式']
  else card.fields[k+'公式']=terms.join('+')
 }else if('plus' in d)card.mods.push({key:k,source:'',value:0,success:d.plus==='success'})
 else if('minus' in d)card.mods.splice(+e.target.closest('[data-mod]').dataset.mod,1)
 else if('reset' in d)delete card.fields[k+'公式']
 else if('apply' in d){
  const terms=termsFor(k),value=t.value.trim()
  terms[editor.dataset.index]=value==='(0)'?'0':splitTerms(value).length>1?'('+value+')':value
  const formula=terms.join('+')
  if(!value||!Number.isFinite(calculate(value,resolveStats().values,true))||resolveStats(k,formula).errors.includes(k)){
   msg.textContent='无法计算，请检查关键词、括号和除数。';return
  }
  if(formula===defaults[k])delete card.fields[k+'公式']
  else card.fields[k+'公式']=formula
 }else return
 const temp=document.createElement('div')
 temp.innerHTML=adjustmentRows([k])
 const replacement=temp.querySelector('[data-stat="'+k+'"]')
 box.replaceWith(replacement)
 if('plus' in d)replacement.querySelector('[data-mod="'+(card.mods.length-1)+'"] input').focus()
 outline()
 commitHealth(health());summary();save()
})


