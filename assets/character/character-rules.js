// RM3.1 属性概述、技能概述、建卡
const leg=a=>Math.max(0,Math.floor((total(a)-1)/5))
const triangle=n=>n*(n+1)/2
const skillBonus=k=>[5,10,11,13,15].filter(n=>num(k)>=n).length
const checks={反射豁免:['敏捷','运动'],强韧豁免:['耐力','求生'],侦查:['感知','调查']}
function checkResult(k,n,html=false){
 let extra=card.mods.reduce((sum,m)=>m.key===k&&m.success?sum+Number(m.value):sum,0)
 if(checks[k]){
  const [a,s]=checks[k]
  if(!num(s)&&s==='调查')return '自动失败'
  extra+=leg(a)+skillBonus(s)-(num(s)?0:1)
 }else extra+=leg('决心')+leg('沉着')
 const signed=(extra>=0?'+':'')+extra
 return html?`${n} DP<small style="display:block">成功 ${signed}</small>`:n+signed
}
function stat(k,n){
 if(quick.includes(k))return checkResult(k,n,true)
 return k==='生命上限'?capacity():n
}
function capacity(){return Math.max(0,Math.floor(derived().生命上限))}
const damageKeys=['冲击','严重','恶性']
function health(){
 const max=capacity()
 let free=max
 const wounds=damageKeys.map(k=>Math.max(0,Math.floor(num(k+'伤害'))))
 for(let i=2;i>=0;i--){
  wounds[i]=Math.min(free,wounds[i])
  free-=wounds[i]
 }
 return [free,...wounds]
}
function commitHealth(h){
 damageKeys.forEach((k,i)=>card.fields[k+'伤害']=h[i+1])
}
function hurt(kind,amount){
 const h=health()
 // 逐层处理，优先使用完好格，满格后先升级 B 再升级 L。
 for(let i=0;i<3&&amount>0;i++){
  const count=Math.min(h[i],amount)
  h[i]-=count
  h[Math.max(kind,i+1)]+=count
  amount-=count
 }
 commitHealth(h)
}
function showHealth(){
 const h=health(),[free,b,l,a]=h,max=capacity(),severity=b+2*l+3*a
 const state=a===max?'死亡（无特殊能力时）':!free?(a?'昏迷 · 每轮末恶化':'昏迷'):!severity?'毫发无损':severity<=max?'轻微受伤':severity<=2*max?'中度受伤':'严重受伤'
 $('#life').innerHTML=`<div class="row"><b>完好 ${free} / ${max}</b>　${state}<small class="push">可选伤势减值 −${Math.max(0,3-free)} DP / 防御</small></div>
 <div class="meter">${h.map((n,i)=>n?`<div class="tone${i}" style="flex:${n};background-size:${100/n}% 100%"></div>`:'').join('')}</div>
 <div class="row">${['完好','冲击 B','严重 L','恶性 A'].map((k,i)=>`<span><i class="tone${i}"></i>${k} ${h[i]}</span>`).join('')}
 </div><div class="row vitals">
 <button data-step="-1" aria-label="减少数量">−</button><input id="dose" type="number" min="1" step="1" aria-label="生命调整数量" value="${dose}"><button data-step="1" aria-label="增加数量">＋</button>
 ${damageKeys.map((k,i)=>`<span><button data-hurt="${i+1}">${k}扣血</button> <button data-heal="${i+1}">${k}回血</button></span>`).join('')}
 <button id="restoreLife">回满</button>${!free&&a&&a<max?'<button id="worse">轮末恶化</button>':''}</div>`
}
let dose=1
$('#life').oninput=e=>{if(Number.isSafeInteger(+e.target.value)&&+e.target.value>0)dose=+e.target.value}
$('#life').onclick=e=>{
 const t=e.target,d=t.dataset,h=health(),box=$('#dose')
 if(d.step){box.value=dose=Math.max(1,dose+Number(d.step));return}
 if(d.hurt||d.heal){
  if(!Number.isSafeInteger(+box.value)||+box.value<1){box.focus();return}
  dose=+box.value
  if(d.hurt)hurt(+d.hurt,dose)
  else{h[d.heal]=Math.max(0,h[d.heal]-dose);commitHealth(h)}
 }else if(t.id==='restoreLife')commitHealth([capacity(),0,0,0])
 else if(t.id==='worse'){h[h[2]?2:1]--;h[3]++;commitHealth(h)}
 else return
 showHealth();gauges();save()
}
const cols=['资源名称','支线','点数','经验']
const rows=()=>card.purchases||[]
function branches(v){
 const s=String(v??'').toUpperCase().replace(/[\s+、,，]/g,'')
 if(!s||s==='0'||s==='无')return 0
 if(!/^(?:\d*[DCBAS])+$/.test(s))return NaN
 return [...s.matchAll(/(\d*)([DCBAS])/g)].reduce((n,[,count,k])=>n+Number(count||1)*3**'DCBAS'.indexOf(k),0)
}
function formatBranch(n){
 if(!Number.isSafeInteger(n))return '格式有误'
 let rest=Math.abs(n),out=[]
 for(const k of 'SABCD'){
  const unit=branches(k),count=Math.floor(rest/unit)
  if(count)out.push((count===1?'':count)+k)
  rest%=unit
 }
 return (n<0?'−':'')+(out.join('+')||'0')
}
function featCost(){
 if(!edit)return ''
 return `<section><h2>专长经验试算</h2><div class="grid">${field('起购等级','number')}${field('目标等级','number')}</div><p id="featResult"></p><small>每级花费为该级点数的两倍。试算不直接扣除经验，实际购买请记入轮回记录。</small></section>`
}
function showBudget(){
 if($('#featResult')){
  const a=val('起购等级')===''?1:num('起购等级'),b=num('目标等级')
  $('#featResult').textContent=Number.isInteger(a)&&Number.isInteger(b)&&a>0&&b>=a?
   `从第 ${a} 级买到第 ${b} 级，共 ${2*(triangle(b)-triangle(a-1))} XP`:'起购等级默认 1，请填写不低于起购等级的目标等级。'
 }
 if(!$('#budget'))return
 const skill=tab===3
 const used=groups.map((g,i)=>skill?g.split(' ').reduce((n,k)=>n+num(k),0):
   attrs.slice(i*3,i*3+3).reduce((n,k)=>n+num(k+'基础')-1,0))
 const spent=used.reduce((a,b)=>a+b,0)
 $('#budget').textContent=`新人建卡参考 · ${skill?'技能 6 / 5 / 4 ＋ 自由 5':'基础属性 3 / 2 / 1 ＋ 自由 3'}　已分配 ${spent} / ${skill?20:9}　生理 ${used[0]} · 心智 ${used[1]} · 互动 ${used[2]}`
}
