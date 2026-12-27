const panel=$('#panel')
function pin(on){
 $('#top').classList.toggle('fixed',on)
 $('#pin').textContent=on?'取消固定':'固定顶部'
 $('#pin').setAttribute('aria-pressed',on)
}
pin(localStorage.getItem('trpg.pin')==='1')
$('#pin').onclick=()=>{
 const on=!$('#top').classList.contains('fixed')
 pin(on);localStorage.setItem('trpg.pin',on?'1':'0')
}
function popup(title,content,apply){
 panel.innerHTML=`<form><h2>${esc(title)}</h2>${content}<p id="quote"></p>
 <div class="row"><button type="button" id="cancel">取消</button><button class="push on" id="confirm">确认</button></div></form>`
 $('#cancel').onclick=()=>panel.close()
 $('dialog form').onsubmit=e=>{
  e.preventDefault()
  if(apply()===false)return
  panel.close();save();render()
 }
 panel.showModal()
}
const amountField='<label>数量<input id="amount" type="number" value="1" min="1" required></label>'
function buyButton(k){
 return edit?`<button data-buy="${k}" aria-label="购买${k}等级">购买等级</button>`:''
}
function cost(base,n,attr,xp){
 if(attr){
  const low=Math.min(n,Math.max(0,1-base))
  return (low+(n-low)*(2*base+low+n-1)/2)*(xp?4:200)
 }
 let x=0
 for(let j=base;j<base+n;j++)x+=j===0?3:Math.max(1,2*(j-1))
 return x
}
function purchaseFields(base){
 return `<label>起始等级<input id="startLevel" type="number" step="1" required value="${esc(base)}"></label>`+amountField.replace('数量','购买级数')
}
function buy(k){
 const attr=attrs.includes(k),key=attr?k+'基础':k,current=num(key)
 function quote(){
  const base=$('#startLevel').valueAsNumber
  const n=Number($('#amount').value),xp=$('#currency').selectedIndex===1,custom=!attr&&!xp
  $('#price').parentElement.hidden=!custom
  $('#price').disabled=!custom
  const end=base+n
  const ok=Number.isSafeInteger(base)&&Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(end)&&(attr||base>=0&&end<=15)
  const price=!ok?NaN:custom?Number($('#price').value):cost(base,n,attr,xp)
  const col=xp?'经验':'点数',unit=xp?' XP':' 点'
  const left=wallet()[xp?2:1]
  const valid=Number.isSafeInteger(price)&&price>0
  $('#confirm').disabled=!valid||!Number.isFinite(left)
  $('#quote').textContent=!ok?(attr?'请输入正整数':'技能等级须在 0 至 15 之间'):!valid?'请输入有效总价':!Number.isFinite(left)?'请先检查轮回记录中的收入和支出':`${base} → ${end} 级　消耗 ${price}${unit}\n表格等级 ${current} → ${current+(end-base)}\n余额 ${left} → ${left-price}${unit}${left<price?'（余额不足）':''}`
  return {base,end,col,price,left}
 }
 popup('购买等级 · '+k,purchaseFields(current)+`<label>支付方式<select id="currency"><option>奖励点</option><option ${attr?'':'selected'}>XP</option></select></label>
 <label>奖励点总价（按团规填写）<input id="price" type="number" required min="1"></label>
 <small>${attr?'按基础属性逐级计价，每级为当前基础值 × 200 点或 × 4 XP，最低按 1 计算。':'技能按 RM3.1 逐级计算 XP。规则没有奖励点标价，选点数时请填本次总价。'}</small>`,()=>{
  const {base,end,col,price}=quote()
  if($('#confirm').disabled)return false
  card.fields[key]=current+(end-base)
  ;(card.purchases??=[]).push({stage:sessions().length-1,item:k,start:base,count:end-base,xp:col==='经验',资源名称:k+' '+base+' → '+end+' 级',支线:'',点数:0,经验:0,[col]:price})
 })
 $('dialog form').oninput=quote;quote()
}
function addColumn(){
 popup('新增加值列','<label>加值类型<input id="bonusName" maxlength="24" placeholder="例如 能量、洞察" required></label>',()=>{
  const label=$('#bonusName').value.trim()
  if(!label||[...parts,...columns(),'合计','修正'].includes(label)||attrs.some(a=>Object.hasOwn(card.fields,a+label))){
   $('#quote').textContent='请输入未使用的加值类型';return false
  }
  ;(card.columns??=[]).push(label)
  requestAnimationFrame(()=>{const box=$('.attrScroll');box.scrollLeft=box.scrollWidth})
 })
}
document.addEventListener('click',e=>{
 if(!edit)return

 if(e.target.id==='column')addColumn()
 if(e.target.dataset.buy)buy(e.target.dataset.buy)
})
render()

