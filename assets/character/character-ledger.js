const items=[...attrs,...groups.join(' ').split(' ')]
const levelKey=k=>attrs.includes(k)?k+'基础':k
const sessions=()=>card.sessions
function prepare(){
 card.purchases??=[]
 if(!card.sessions){
  card.sessions=[{支线:val('支线剧情'),点数:val('奖励点'),经验:val('经验值')}]
  for(const r of rows()){
   r.stage=0
   const m=/^(.+) (-?\d+) → (\d+) 级$/.exec(r.资源名称)
   if(m&&items.includes(m[1])&&+m[3]>+m[2]&&(r.点数||r.经验)){
    Object.assign(r,{item:m[1],count:m[3]-m[2],xp:!!Number(r.经验)})
   }else delete r.item
  }
 }
}
function totals(list){
 return cols.slice(1).map(k=>list.reduce((n,r)=>n+(k==='支线'?branches(r[k]):Number(r[k]||0)),0))
}
const diff=(a,b)=>a.map((v,i)=>v-b[i])
const wallet=()=>diff(totals(sessions()),totals(rows()))
const money=([b,p,x])=>`${formatBranch(b)} 支线　${p} 点　${x} XP`
function balance(){
 const left=wallet()
 $('#warning').textContent=left.some(n=>n<0)?'超出预算 · '+money(left.map(n=>Math.max(0,-n))):''
 if(tab!==5)return
 $('#balance').textContent=money(left)
 $('#income').textContent=money(totals(sessions()))
 let carry=[0,0,0]
 sessions().forEach((s,i)=>{
  const spent=totals(rows().filter(r=>r.stage===i))
  carry=diff(carry,diff(spent,totals([s])))
  const out=$('#sum'+i)
  out.textContent='本场支出　'+money(spent)+'　｜　场后余额　'+money(carry)
  out.classList.toggle('red',carry.some(n=>n<0))
 })
}
function record(r,i){
 const auto=!!r.item
 return `<tr class="${auto?'auto':''}" data-index="${i}">
 ${cols.map((k,j)=>`<td>${edit&&!j?'<span class="handle" draggable="true">⠿ </span>':''}${edit&&!auto?`<input data-row="${i}" data-col="${k}" aria-label="${k}" type="${j<2?'text':'number'}" min="0" value="${esc(r[k])}">`:esc(r[k])||'—'}</td>`).join('')}
 ${edit?`<td>${auto?`<button data-change="${i}">修改</button>`:''}<button data-delete="${i}">删除</button></td>`:''}</tr>`
}
function ledger(){
 return `<section class="${edit?'stickyBalance':''}"><div class="row"><b>当前余额</b><strong id="balance"></strong>${edit?'<button class="push on" id="addStage">＋ 新增场次</button>':''}</div>
 <small>余额逐场结转。支线可填 B+2D。升级按购买时的起始等级独立记账。${edit?'拖动 ⠿ 到目标场次可移动记录，移入后排在同类末尾。':''}</small></section>`+
 sessions().map((s,i)=>`<section data-stage="${i}"><h2>第 ${i+1} 场${i===sessions().length-1?' · 最新':''}</h2>
 ${edit?`<div class="grid">${cols.slice(1).map((k,j)=>`<label>${k}预算<input data-budget="${i}" data-unit="${k}" type="${j?'number':'text'}" min="0" value="${esc(s[k])}"></label>`).join('')}</div>`:'本场预算　'+money(totals([s]))}
 <p id="sum${i}"></p><div class="scroll"><table class="ledger"><thead><tr>${cols.map(k=>`<th>${k}</th>`).join('')}${edit?'<th>操作</th>':''}</tr></thead><tbody>
 ${rows().map((r,j)=>({r,j})).filter(o=>o.r.stage===i).sort((a,b)=>Number(!!b.r.item)-Number(!!a.r.item)).map(o=>record(o.r,o.j)).join('')}
 </tbody></table></div>${edit?`<button data-add="${i}">＋ 添加一行</button>${i===sessions().length-1?'<button class="on" id="addLast">＋ 新增场次</button>':''}`:''}</section>`).join('')+
 block('任务','','当前任务奖励')+(val('购买与兑换记录')?block('旧版记录 · 不计入合计','','购买与兑换记录'):'')+block('备注','','相关资料速查')+
 '<section><b>累计收入</b><p id="income"></p></section>'
}
function modify(r){
 const attr=attrs.includes(r.item),custom=!attr&&!r.xp
 // Older cards store the starting level only in the purchase label.
 const start=r.start??r.资源名称?.match(/ (-?\d+) → /)?.[1]??''
 popup('修改升级 · '+r.item,purchaseFields(start)+(attrs.includes(r.item)?`<label>支付方式<select id="payType"><option value="points">奖励点</option><option value="xp" ${r.xp?'selected':''}>XP</option></select></label>`:'')+(custom?`<label>团规总价<input id="custom" type="number" min="1" required value="${esc(r.点数)}"></label>`:''),()=>{
  const {base,n,xp,price}=quote()
  if($('#confirm').disabled)return false
  Object.assign(r,{start:base,count:n,xp,点数:xp?0:price,经验:xp?price:0,资源名称:r.item+' '+base+' → '+(base+n)+' 级'})
 })
 function quote(){
  const base=$('#startLevel').valueAsNumber,n=$('#amount').valueAsNumber
  const xp=attr?$('#payType').value==='xp':r.xp
  const ok=Number.isSafeInteger(base)&&Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(base+n)&&(attr||base>=0&&base+n<=15)
  const price=!ok?NaN:custom?$('#custom').valueAsNumber:cost(base,n,attr,xp)
  $('#confirm').disabled=!Number.isSafeInteger(price)||price<=0
  $('#quote').textContent=$('#confirm').disabled?'请检查起始等级、购买级数和价格。':`${base} → ${base+n} 级　消耗 ${price}${xp?' XP':' 点'}\n只修改本笔账目，不改变角色等级或其他记录。`
  return {base,n,xp,price}
 }
 $('#amount').value=r.count
 $('dialog form').oninput=quote
 quote()
}
const page=$('#page')
page.addEventListener('input',e=>{
 const {budget,unit}=e.target.dataset
 if(edit&&budget!==undefined){sessions()[budget][unit]=e.target.value;balance();save()}
})
page.addEventListener('click',e=>{
 if(!edit||tab!==5)return
 const d=e.target.dataset
 if(['addStage','addLast'].includes(e.target.id))sessions().push({})
 else if(d.add!==undefined)rows().push({stage:+d.add})
 else if(d.change!==undefined)return modify(rows()[d.change])
 else if(d.delete!==undefined){
  const r=rows()[d.delete]
  if(!confirm(r.item?'删除 '+r.资源名称+'？仅撤销本笔支出，角色等级和其他记录保持不变。':'删除这行兑换记录？'))return
  rows().splice(+d.delete,1)

 }else return
 save();render()
 if(d.add!==undefined)$(`[data-row="${rows().length-1}"]`).focus()
 if(['addStage','addLast'].includes(e.target.id))$(`[data-budget="${sessions().length-1}"]`).focus()
})
let moving
page.ondragstart=e=>{
 const tr=e.target.closest('tr[data-index]')
 if(!edit||!tr||!e.target.matches('.handle'))return
 moving=rows()[tr.dataset.index]
 e.dataTransfer.setData('text/plain',moving.资源名称||'记录')
}
page.ondragover=e=>{
 const dest=e.target.closest('[data-stage]')
 if(!moving||!dest)return
 e.preventDefault()
 page.querySelectorAll('[data-stage]').forEach(s=>s.classList.toggle('drop',s===dest))
}
page.ondragend=()=>{moving=null;page.querySelector('.drop')?.classList.remove('drop')}
page.ondrop=e=>{
 const dest=e.target.closest('[data-stage]')
 if(!edit||!moving||!dest||!rows().includes(moving))return
 e.preventDefault()
 if(moving.stage!==+dest.dataset.stage){
  moving.stage=+dest.dataset.stage
  rows().push(...rows().splice(rows().indexOf(moving),1))

  save();render()
 }
 page.ondragend()
}


