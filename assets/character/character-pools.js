function variables(baseOnly=false){
 const v={基础体积:num('体积'),装备体积:num('装备体积')}
 for(const a of attrs){
  v[a]=total(a);v['传奇'+a]=leg(a);v['基础'+a]=num(a+'基础')
 }
 for(const k of groups.join(' ').split(' ')){
  v[k]=num(k);v[k+'附加成功']=skillBonus(k)
 }
 if(!baseOnly){
  Object.assign(v,resolveStats().values)
  v.完好生命值=health()[0]
 }
 for(const a of attrs){
  v[a+'附加成功']=leg(a)
  for(const k of [...parts.slice(0,5),...columns()])v[a+k]=num(a+k)
 }
 for(const line of String(val('公式关键词')).split(/[\n；;]/)){
  const m=/^\s*([\u4e00-\u9fffA-Za-z][\u4e00-\u9fffA-Za-z0-9]*)\s*[=＝]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(line)
  if(m&&!Object.hasOwn(v,m[1]))v[m[1]]=Number(m[2])
 }
 return v
}
// 只解析算术、已登记的数值及取高/取低，不执行输入的代码。
function calculate(text,v,raw=false){
 const s=text.normalize('NFKC').replace(/\s/g,'').replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-')
 if(s==='无上限')return Infinity
 if(!s||s.length>256)return null
 let i=0
 const accept=t=>s.startsWith(t,i)&&(i+=t.length)
 const names=Object.keys(v).sort((a,b)=>b.length-a.length)
 function atom(){
  if(accept('-'))return -atom()
  if(accept('+'))return atom()
  const fn=['取高','取低','max','min','向上取整','向下取整'].find(accept)
  if(accept('(')){
   const a=[expr()]
   while(accept(','))a.push(expr())
   if(!accept(')'))throw Error()
   if(fn==='取高'||fn==='max')return Math.max(...a)
   if(fn==='取低'||fn==='min')return Math.min(...a)
   if(a.length!==1)throw Error()
   return fn==='向上取整'?Math.ceil(a[0]):fn?Math.floor(a[0]):a[0]
  }
  if(fn)throw Error()
  const k=names.find(accept)
  if(k)return v[k]
  const n=/^\d+(?:\.\d+)?/.exec(s.slice(i))
  if(!n)throw Error()
  i+=n[0].length;return +n[0]
 }
 function product(){
  let n=atom()
  while(true){if(accept('*'))n*=atom();else if(accept('/'))n/=atom();else return n}
 }
 function expr(){
  let n=product()
  while(true){if(accept('+'))n+=product();else if(accept('-'))n-=product();else return n}
 }
 try{
  const result=expr()
  if(raw)return i===s.length&&Number.isFinite(result)?result:null
  const n=Math.floor(result)
  return i===s.length&&Number.isSafeInteger(n)?Math.max(0,n):null
 }catch{return null}
}
function initPools(){
 if(card.pools)return
 card.pools=[]
 for(const kind of ['能量池','刻度']){
  const old=val(kind==='刻度'?'计量槽':kind)
  if(old)card.pools.push({kind,name:'旧版'+kind,formula:'',desc:String(old)})
 }
 if(val('姓名')==='桓武 +15'&&val('能量池')){
  for(const name of ['气','法力','气血'])card.pools.push({...poolRules.find(r=>r.name===name),kind:'能量池'})
 }
}
const willPool=()=>({name:'意志力',formula:'意志值',current:card.will})
function isSpirit(p){
 return p.kind==='能量池'&&['灵力','灵力池'].includes(p.name.trim())
}
function spiritStats(p,v){
 const limit=Math.max(0,Math.floor(v.意志值))
 // Existing formulas may already contain an energy-cap bonus.
 const old=calculate(p.formula,v)
 const bonus=Math.max(0,Number(p.spiritBonus)||0)+Math.max(0,(Number.isFinite(old)?old:limit)-limit)
 const legendary=2*(v.传奇决心+v.传奇沉着)
 const cap=Math.floor(limit+legendary+bonus)
 const fatigue=Math.max(0,Math.floor(Number(p.fatigue)||0))
 return {limit,dc:Math.floor(limit/2),bonus,legendary,cap,fatigue}
}
function spiritGauge(p,i,v){
 const {limit,dc,bonus,legendary,cap,fatigue}=spiritStats(p,v)
 const result=$('#result'+(i-1))
 if(result)result.textContent='灵力池 '+limit+' · 疲劳上限 '+cap
 return `<article class="spiritGauge"><div class="row"><b>灵力池</b><strong class="push">意志值 ${limit}</strong></div>
 <p>启动 DC 上限 ${dc}　${fatigue>=cap?'<strong class="red">疲劳已满，无法使用灵力</strong>':'可再承受 '+(cap-fatigue)+' 点疲劳'}</p>
 <small>疲劳上限 = 意志值 ${limit} ＋ 传奇加值 ${legendary} ＋ 额外加值 ${bonus}</small>
 <div class="row" style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border,#e4d5bb)"><b>灵感疲劳</b><strong class="push">${fatigue} / ${cap}</strong></div>
 <progress style="accent-color:#a44832" max="${cap||1}" value="${fatigue}"></progress>
 <div class="row" data-meter="${i}"><button data-stepper="-1">−</button><input type="number" min="1" value="1" aria-label="灵感疲劳调整数量"><button data-stepper="1">＋</button><button class="push" data-shift="1">累积</button><button data-shift="-1">恢复</button><button data-shift="0">清零</button></div>
 <small>实际恢复 1 点意志力时，自动恢复 2 点灵感疲劳。</small></article>`
}
function gauges(commit=true){
 const v=variables()
 const before=[card.will,...card.pools.map(p=>p.current)]
 $('#gauges').innerHTML=[willPool(),...card.pools].map((p,i)=>{
  if(isSpirit(p))return spiritGauge(p,i,v)
  const max=calculate(p.formula,v)
  const out=$('#result'+(i-1))
  if(out)out.textContent=max===null?'请填写有效公式或数值':'＝ '+(max===Infinity?'∞':max)
  if(max===null)return ''
  const current=Math.min(max,p.current??(p.kind==='刻度'||p.name==='范'||max===Infinity?0:max))
  if(commit&&p.current!==current){if(i)p.current=current;else card.will=current}
  return `<article><div class="row"><b>${esc(p.name||p.kind)}</b><strong class="push">${current} / ${max===Infinity?'∞':max}</strong></div>
  <progress max="${max||1}" value="${current}"></progress>
  <div class="row" data-meter="${i}"><button data-stepper="-1">−</button><input type="number" min="1" value="1" aria-label="调整数量"><button data-stepper="1">＋</button><button class="push" data-shift="-1">消耗</button><button data-shift="1">恢复</button>${max===Infinity?'':'<button data-shift="0">回满</button>'}</div></article>`
 }).join('')
 if(commit&&before.some((n,i)=>n!==(i?card.pools[i-1].current:card.will)))save()
}
$('#gauges').onclick=e=>{
 const box=e.target.closest('[data-meter]')
 if(!box||e.target.tagName!=='BUTTON')return
 const input=box.querySelector('input'),n=+input.value,d=e.target.dataset,i=+box.dataset.meter
 if(d.stepper){input.value=Math.max(1,n+Number(d.stepper));return}
 if(!Number.isSafeInteger(n)||n<1)return
 const p=i?card.pools[i-1]:willPool(),max=calculate(p.formula,variables())
 if(isSpirit(p)){
  const {fatigue,cap}=spiritStats(p,variables())
  p.fatigue=+d.shift>0?Math.max(fatigue,Math.min(cap,fatigue+n)):+d.shift<0?Math.max(0,fatigue-n):0
 }else{
  const value=+d.shift?Math.max(0,Math.min(max,(p.current??0)+n*d.shift)):max
  if(i)p.current=value
  else{
   const restored=value-(card.will??max)
   card.will=value
   if(restored>0)for(const pool of card.pools.filter(isSpirit)){
    pool.fatigue=Math.max(0,(Number(pool.fatigue)||0)-2*restored)
   }
  }
 }
 gauges();save()
 $(`[data-meter="${i}"] input`).value=n
}
const primaryFields=[...attrs,...attrs.map(a=>'传奇'+a)]
function listFields(panel){
 const q=panel.querySelector('input').value.trim().toLowerCase()
 panel.querySelector('div').innerHTML=Object.keys(variables())
  .filter(k=>!primaryFields.includes(k)&&k.toLowerCase().includes(q))
  .map(k=>`<button data-insert="${esc(k)}">${esc(k)}</button>`).join('')||'没有匹配字段'
}
function poolEditor(){
 const options=primaryFields.map(k=>`<option>${esc(k)}</option>`).join('')
 return ['能量池','刻度'].map(kind=>{
  const entries=card.pools.map((p,i)=>{
   if(p.kind!==kind)return ''
   const title=esc(p.name||'未命名'+kind)
   return `<article data-pool="${i}"><h3>${title}</h3>${edit?`
   <label>${kind}名称<input autocomplete="off" placeholder="输入中文、拼音或首字母" data-prop="name" value="${esc(p.name)}"></label><div class="suggest"></div>
   <label style="display:${isSpirit(p)?'block':'none'}" data-spirit-bonus ${isSpirit(p)?'':'hidden'}>额外灵力池上限加值（只增加疲劳上限）<input type="number" min="0" data-prop="spiritBonus" value="${esc(p.spiritBonus||0)}"></label>
   <label><span data-formula-label>${isSpirit(p)?'灵力池固定为意志值，公式超出部分转为疲劳上限加值':'上限公式'}</span><span class="poolEquation"><input data-prop="formula" placeholder="例如 （耐力+沉着）/2" value="${esc(p.formula)}"><output id="result${i}"></output></span></label>
   <div class="row formula"><select aria-label="+关键属性"><option value="">+关键属性</option>${options}</select><button data-other aria-expanded="false">+其他字段</button>${['（','）','+','−','×','÷','取高(','取低(', ','].map(k=>`<button data-insert="${k}">${k}</button>`).join('')}</div>
   <div class="otherFields" hidden><input type="search" placeholder="搜索技能、衍生数值或自定义字段" aria-label="搜索其他字段"><div></div></div>
   <small>按 RM3.1 向下取整。多选关键属性、强化和特殊条件请按角色调整。法力默认力量＋决心。</small>
   <label>描述与恢复方式<textarea data-prop="desc">${esc(p.desc)}</textarea></label><button data-remove-pool="${i}">删除条目</button>`:
   `<p class="poolEquation"><span>${esc(p.formula)}</span><output id="result${i}"></output></p><p>${esc(p.desc)}</p>`}</article>`
  }).join('')
  return entries||edit?`<section><h2>${kind}（${card.pools.filter(p=>p.kind===kind).length}）</h2>${entries}${edit?`<button class="addPool" data-new-pool="${kind}">＋ 添加${kind}</button>`:''}</section>`:''
 }).join('')+(edit?'<section><h2>公式关键词</h2><small>补充规则中的特殊数值，每行一个，例如「功法等级=3」。内置关键词优先，输入后可直接在公式中引用。</small>'+field('公式关键词','long')+'</section>':'')
}
function insertKey(box,k){
 const input=box.querySelector('[data-prop=formula]')
 input.setRangeText(k,input.selectionStart,input.selectionEnd,'end')
 input.focus();input.dispatchEvent(new Event('input',{bubbles:true}))
}
page.addEventListener('input',e=>{
 const t=e.target,prop=t.dataset.prop
 if(t.closest('.otherFields'))return listFields(t.closest('.otherFields'))
 if(!edit||!prop)return
 const box=t.closest('[data-pool]'),p=card.pools[box.dataset.pool]
 p[prop]=t.value
 if(prop==='name'){
  box.querySelector('[data-spirit-bonus]').hidden=!isSpirit(p)
  box.querySelector('[data-spirit-bonus]').style.display=isSpirit(p)?'block':'none'
  box.querySelector('[data-formula-label]').textContent=isSpirit(p)?'灵力池固定为意志值，公式超出部分转为疲劳上限加值':'上限公式'
  if(isSpirit(p)&&!p.formula){
   p.formula='意志值'
   box.querySelector('[data-prop=formula]').value=p.formula
  }
  box.querySelector('h3').textContent=t.value||'未命名'+p.kind
  const q=t.value.toLowerCase().replace(/\s/g,'')
  box.querySelector('.suggest').innerHTML=q?poolRules.map((r,i)=>{
   const match=[r.name,r.py.replaceAll(' ',''),r.py.split(' ').map(x=>x[0]).join('')].some(x=>x.includes(q))
   return match?`<button data-rule="${i}">${r.name} · ${r.formula||'自定上限'}</button>`:''
  }).join(''):''
  outline()
 }
 gauges(false);save()
})
page.addEventListener('change',e=>{
 if(e.target.dataset.prop){gauges();save()}
 if(e.target.closest('.formula')&&e.target.value){insertKey(e.target.closest('[data-pool]'),e.target.value);e.target.selectedIndex=0}
})
page.addEventListener('click',e=>{
 if(!edit)return
 const d=e.target.dataset,box=e.target.closest('[data-pool]')
 if(d.other!==undefined){
  const panel=box.querySelector('.otherFields')
  panel.hidden=!panel.hidden
  e.target.setAttribute('aria-expanded',String(!panel.hidden))
  if(!panel.hidden){listFields(panel);panel.querySelector('input').focus()}
  return
 }
 if(d.insert){
  const panel=e.target.closest('.otherFields')
  if(panel){panel.hidden=true;box.querySelector('[data-other]').setAttribute('aria-expanded','false')}
  return insertKey(box,d.insert)
 }
 if(d.newPool)card.pools.push({kind:d.newPool,name:'',formula:'',desc:''})
 else if(d.rule!==undefined)Object.assign(card.pools[box.dataset.pool],poolRules[d.rule])
 else if(d.removePool!==undefined&&confirm('删除这个条目？'))card.pools.splice(+d.removePool,1)
 else return
 render();save()
 if(d.newPool)$(`[data-pool="${card.pools.length-1}"] input`).focus()
})
function offsets(){
 const h=$('#top').classList.contains('fixed')?$('#top').offsetHeight:0
 document.documentElement.style.setProperty('--head',h+'px')
 document.documentElement.style.setProperty('--offset',(h+(h?$('nav').offsetHeight:0)+12)+'px')
}
new ResizeObserver(offsets).observe($('#top'))
new ResizeObserver(offsets).observe($('nav'))
function outline(){
 const side=$('#outline')
 side.replaceChildren()
 const entries=page.querySelectorAll(tab===1||tab===2?'h2':'h2,h3,[data-jump],#list summary,#list article,[data-stage] h2')
 for(const el of entries){
  if(el.matches('[data-jump]')&&el.closest('#list'))continue
  const btn=document.createElement('button')
  btn.textContent=el.dataset.jump||el.querySelector('[data-key="名称"]')?.value||el.firstChild?.textContent?.trim()||'未命名能力'
  if(tab===4&&el.dataset.jump){
   const line=(el.querySelector('textarea,input')?.value??el.querySelector('p')?.textContent??'').trim().split(/\r?\n/)[0]
   if(line&&!['/','无','—','未兑换'].includes(line))btn.textContent+='：'+line
  }
  if(el.tagName!=='H2')btn.className='sub'
  btn.onclick=()=>{
   if(el.tagName==='SUMMARY')el.parentElement.open=true
   offsets()
   el.scrollIntoView({behavior:'smooth',block:'start'})
  }
  side.append(btn)
 }
 side.hidden=!entries.length
}

