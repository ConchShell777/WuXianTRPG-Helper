const phone=matchMedia('(max-width: 800px), (pointer:coarse) and (max-width:1100px)')
const mobileEl=id=>document.getElementById(id)
const reader=!!mobileEl('vwBody')
const selected=new URLSearchParams(location.search).get('book')
const dock=document.createElement('footer')
dock.className='mobileDock'
document.body.append(dock)
const readingKey=id=>'trpg.read.'+id
const progressOf=id=>JSON.parse(localStorage.getItem(readingKey(id))||'null')
let loadedPath='',readyBook=false
function chooseReading(id){
 localStorage.setItem('trpg_book',id)
 location.href='search.html?book='+encodeURIComponent(id)
}
function libraryHome(books,current){
 if(!phone.matches)return false
 document.documentElement.style.setProperty('--reading', (localStorage.getItem('trpg.font')||17)+'px')
 if(selected&&books.some(b=>b.id===selected)){
  readyBook=true
  const favorites=document.querySelector('.favorites-wrap')
  const fold=document.createElement('details')
  fold.id='mobileFavorites'
  fold.innerHTML='<summary>收藏夹（<span id="favoriteCount">0</span>）</summary>'
  favorites.before(fold)
  const clear=mobileEl('clearAllFav')
  clear.textContent='一键清空'
  fold.append(clear,favorites)
  mobileEl('pM').append(mobileEl('ignoredBox'))
  mobileEl('readerName').textContent=current.name
  mobileRoute()
  return false
 }
 const items=mobileEl('volumes')
 for(const book of [...books].sort((a,b)=>Number(b.id===defaultBookId)-Number(a.id===defaultBookId))){
  const last=progressOf(book.id)
  const btn=document.createElement('button')
  btn.innerHTML=`<span class="cover">无限<br>TRPG</span><span><b>${E(book.name)}</b><small>${book.total} 条目</small><em>${last?'继续阅读 · '+E(last.title):'打开规则书'}</em></span><span>›</span>`
  btn.onclick=()=>chooseReading(book.id)
  items.append(btn)
 }
 mobileEl('fontSize').value=localStorage.getItem('trpg.font')||17
 mobileEl('fontSize').onchange=e=>localStorage.setItem('trpg.font',e.target.value)
 if(window.TrpgAndroid){mobileEl('manageBooks').hidden=true;mobileEl('manageBooks').style.display='none';mobileEl('morePage').querySelector('small').textContent='离线试用版 0.1.12 · 内置 RM2.8 和 RM3.1。数据保存在本机，请在卸载前导出人物卡。'}
 mobileEl('manageBooks').onclick=()=>mobileEl('bookPicker').showModal()
 mobileRoute()
 return true
}
function mobileRoute(){
 const hash=location.hash
 const mode=!reader?'character':readyBook?(hash==='#tree'?'tree':hash==='#find'?'find':'read'):hash==='#more'?'more':'shelf'
 document.body.dataset.screen=mode
 if(readyBook){
  dock.innerHTML=['tree','find'].map((id,i)=>`<button class="${mode===id?'chosen':''}" data-pane="${id}">${i?'搜索':'目录'}</button>`).join('')
  mobileEl('backShelf').textContent=mode==='read'?'‹ 书架':'‹ 正文'
  if(mode!=='find')mobileEl('searchInput').blur()
 }else{
  const pages=['atlas.html','enhancements.html','abilities.html','arcana.html']
  const last=localStorage.getItem('trpg.lastAtlas')
  const links=['search.html',pages.includes(last)?last:'enhancements.html','character.html','search.html#more']
  dock.innerHTML=['典籍','图鉴搜寻','人物卡','更多'].map((label,i)=>'<a class="'+(mode===['shelf','advanced','character','more'][i]?'chosen':'')+'" href="'+links[i]+'">'+label+'</a>').join('')
 }
}
function closePane(){
 if(!readyBook)return
 history.replaceState(null,'',location.pathname+location.search)
 mobileRoute()
}
dock.onclick=e=>{
 const pane=e.target.dataset.pane
 if(!pane)return
 if(location.hash==='#'+pane)return closePane()
 if(location.hash)history.replaceState(null,'','#'+pane)
 else history.pushState(null,'','#'+pane)
 mobileRoute()
}
window.addEventListener('hashchange',mobileRoute)
phone.addEventListener('change',()=>{if(reader)location.reload()})
if(reader){
 mobileEl('backShelf').onclick=()=>{if(location.hash)closePane();else location.href='search.html'}
 const body=mobileEl('vwBody')
 function remember(){
  if(!readyBook||!loadedPath)return
  localStorage.setItem(readingKey(activeBook),JSON.stringify({path:loadedPath,title:mobileEl('vwTitle').textContent,y:body.scrollTop}))
 }
 body.addEventListener('scroll',remember,{passive:true})
 window.addEventListener('pagehide',remember)
}
function resumeReading(){
 if(!readyBook)return
 const last=progressOf(activeBook)
 const entry=INDEX.find(x=>x.path===last?.path)||INDEX.find(x=>x.title==='建卡')||INDEX[0]
 viewFile(entry.path,last?.path===entry.path?last.y:0)
}
function finishReading(path,y){
 if(!readyBook||currentPath!==path)return
 const body=mobileEl('vwBody')
 if(y!=null||!hlNodes.length)body.scrollTop=y||0
 loadedPath=path
 localStorage.setItem(readingKey(activeBook),JSON.stringify({path,title:mobileEl('vwTitle').textContent,y:body.scrollTop}))
}
mobileRoute()
function mobileCards(){
 if(reader)return
 const captions=Array.from(document.querySelectorAll('.attrScroll tr:first-child th'),th=>th.textContent)
 for(const cell of document.querySelectorAll('.attrScroll td'))cell.dataset.caption=captions[cell.cellIndex]
 for(const cell of document.querySelectorAll('.ledger td')){
  if(cell.cellIndex>0&&cell.cellIndex<4)cell.dataset.caption=cols[cell.cellIndex]
 }
 if(!phone.matches||!edit||tab!==5||sessions().length<2)return
 for(const tr of document.querySelectorAll('.ledger tr[data-index]')){
  const select=document.createElement('select'),row=rows()[tr.dataset.index]
  select.setAttribute('aria-label','移动到场次')
  sessions().forEach((_,i)=>select.add(new Option('第 '+(i+1)+' 场',i,false,i===row.stage)))
  select.onchange=()=>{
   row.stage=Number(select.value)
   rows().push(...rows().splice(rows().indexOf(row),1))
   if(row.item)reprice(row.item)
   save();render()
  }
  tr.lastElementChild.prepend(select)
 }
}
window.addEventListener('pageshow',e=>{
 if(!e.persisted||!phone.matches)return
 if(!reader)return mobileRoute()
 if(!readyBook)location.reload()
 else resumeReading()
})



