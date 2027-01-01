const Favorites=(()=>{
 const key='trpg.rm31.favorites.v1',types={item:'物品',origin:'本源',art:'技法',spell:'秘术'};
 const read=k=>JSON.parse(localStorage.getItem(k)||'null');
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 function load(){
  const old=read(key);
  if(old){
   // Older browser-only versions used false, which the launcher rejects.
   if(old.priority===false){old.priority=null;old.defaultPriority=true}
   return old
  }
  const a=read('trpg.rm31.atlas.v1')||{},b=read('trpg.rm31.abilities.v1')||{};
  const groups=(a.folders||[]).map(f=>f.name),entries={};
  for(const id of a.stars||[])entries['item:'+id]={groups:(a.folders||[]).filter(f=>f.ids.includes(id)).map(f=>f.name)};
  for(const [id,names] of Object.entries(b.stars||{})){
   entries['art:'+id]={groups:names};
   for(const name of names)if(!groups.includes(name))groups.push(name)
  }
  return {groups,entries,priority:null}
 }
 let state=load(),sync=()=>{},target=null;
 const el=id=>document.getElementById(id);
 const drawer=document.createElement('dialog');drawer.id='sharedShelf';
 const picker=document.createElement('dialog');picker.id='folders';
 const preview=document.createElement('dialog');preview.id='savedReading';
 for(const box of [drawer,picker,preview]){box.className='favPanel';document.body.append(box);box.addEventListener('click',e=>e.stopPropagation())}
 const open=document.createElement('button');open.id='favOpen';open.innerHTML='★ <span>收藏夹</span>';open.title='共享收藏夹';open.setAttribute('aria-label','共享收藏夹');
 const cardTools=document.querySelector('#saveFile');
 document.querySelector('header').append(open);
 const notice=document.createElement('div');notice.id='favNotice';notice.setAttribute('role','status');notice.hidden=true;document.body.append(notice);
 let hideNotice;
 function tell(text){
  (drawer.open?drawer:document.querySelector('dialog[open]#reader')||document.body).append(notice);
  notice.textContent=text;notice.hidden=false;clearTimeout(hideNotice);hideNotice=setTimeout(()=>notice.hidden=true,1200)
 }
 const close='<form method="dialog"><button class="primary">关闭</button></form>';
 drawer.innerHTML='<div class="favHead"><b>共享收藏夹</b>'+close+'</div><input id="savedSearch" type="search" placeholder="搜索三个图鉴的收藏"><div id="savedGroups"></div>';
 picker.innerHTML='<div class="favHead"><b>收藏分组</b><form method="dialog"><button class="primary">完成</button></form></div><p id="folderItem"></p><form id="newFolder"><input required maxlength="30" id="folderName" placeholder="新分组名称"><button>新建</button></form><div id="folderList"></div><small>可多选，移出全部分组后归入默认收藏夹。</small>';
 preview.innerHTML='<div class="favHead"><b></b>'+close+'</div><div class="favText"></div>';
 let findSaved;
 preview.addEventListener('close',()=>{if(!preview.open)findSaved?.()});
 const cache=new Map(),requests={};
 const categories=new Map();
 // Keep the current shelf order and metadata even after removing a saved entry.
 const removed=new Map();
 let order=[];
 function displayed(id){return state.entries[id]||removed.get(id)}
 drawer.addEventListener('close',()=>{removed.clear();order=[];notice.hidden=true});
 function category(id){
  const entry=displayed(id);
  return entry?.category||categories.get(id)||categories.get('page:'+(entry?.path||id.split(':')[1].split('#')[0]))
 }
 function resourceLabel(id){
  const type=id.split(':')[0];
  return [types[type],type!=='item'&&category(id)].filter(Boolean).join(' · ')
 }
 const outlines=new Map();
 function remember(id,name,text,outline){cache.set(id,{name,text,outline})}
 function indexOutlines(files){
  const roots=new Map(files.filter(x=>x.title==='总纲'&&x.dir.startsWith('资源部分/')).map(x=>[x.dir,x]));
  for(const x of files){
   const root=roots.get(x.dir);
   if(root&&root!==x)outlines.set(x.path,{name:x.dir.split('/').pop(),text:root.content})
  }
 }
 function addOutline(area,series){
  if(!series)return;
  const box=document.createElement('details'),title=document.createElement('summary');
  box.className='favOutline';title.textContent=series.name+' · 总纲说明';
  box.append(title,series.text);area.prepend(box)
 }
 function resolve(type){
  if(!requests[type])requests[type]=fetch('books/rm31/'+(type==='item'?'atlas':type==='art'?'abilities':type==='spell'?'arcana':'index')+'.json').then(r=>r.json()).then(data=>{
   if(type==='spell'){
    for(const page of data.pages)for(const p of page.parts){
     categories.set('spell:'+p.id,p.kind);
     remember('spell:'+p.id,p.name,p.text)
    }
    return
   }
   if(type==='origin'){indexOutlines(data.files);for(const x of data.files){remember('page:'+x.path,x.title,x.content);categories.set('page:'+x.path,x.dir.split('/')[1])}return}
   for(const p of data.pages){
    if(type==='item'){for(const b of p.blocks)if(b.id)remember('item:'+b.id,b.name,b.text)}
    else{
     categories.set('page:'+p.path,p.type);
     remember('art:'+p.path,p.title,p.content);
     for(const a of p.parts)remember('art:'+p.path+'#'+a.start,p.title+' · '+a.name,p.content.slice(a.start,a.end))
    }
   }
  }).catch(()=>{delete requests[type]});
  return requests[type]
 }
 function name(id){return displayed(id)?.name||cache.get(id)?.name||id.split(':')[1]}
 function buttons(type,id,title,compact=false,path='',kind=''){
  const ref=type+':'+id,on=!!state.entries[ref];
  if(kind)categories.set(ref,kind);
  return '<span class="favPair" data-ref="'+esc(ref)+'" data-title="'+esc(title)+'" data-path="'+esc(path)+'"><button type="button" data-act="star" data-star="'+esc(id)+'" title="'+(on?'取消收藏':'收藏')+'" aria-pressed="'+on+'">'+(on?'★':'☆')+(compact?'':on?' 已收藏':' 收藏')+'</button><button type="button" data-act="folders" title="收藏分组">收藏分组</button></span>'
 }
 function refresh(){
  sync(state);
  for(const pair of document.querySelectorAll('.favPair')){
   const btn=pair.firstElementChild,on=!!state.entries[pair.dataset.ref],compact=btn.textContent.length===1;
   btn.textContent=(on?'★':'☆')+(compact?'':on?' 已收藏':' 收藏');btn.title=on?'取消收藏':'收藏';btn.setAttribute('aria-pressed',on)
  }
  if(drawer.open)draw();
  if(picker.open)groups()
 }
 function change(fn){
  state=load();fn();
  try{persist(state,loadIgnored(),key)}catch(err){state=load();alert(err.message);refresh();return false}
  refresh()
 }
 const defaultLabel='默认收藏夹'
 function groupTitle(g,i){
  // The launcher only accepts a named group or null in priority.
  const isDefault=g===null,active=isDefault?state.priority==null&&!!state.defaultPriority:state.priority===g
  const actions=isDefault?'':`<button data-rename="${i}">改名</button><button data-remove="${i}">删除</button>`
  return `<div class="favHead"><b>${esc(g??defaultLabel)}</b><button data-priority="${isDefault?'default':i}" aria-pressed="${active}">${active?'★ 优先置入':'设为优先'}</button>${actions}</div>`
 }
 function savedRow(id){
  const off=!state.entries[id],action=off?'重新收藏':'取消收藏';
  return '<div class="favRow'+(off?' removedFav':'')+'"><button data-read="'+esc(id)+'"><small>'+esc(resourceLabel(id))+'</small> '+esc(name(id))+'</button>'+
   '<button data-move="'+esc(id)+'" '+(off?'disabled':'')+'>分组</button>'+
   '<button data-drop="'+esc(id)+'" title="'+action+'" aria-label="'+action+'">'+(off?'★':'×')+'</button></div>'
 }
 function draw(){
  const q=el('savedSearch').value.trim().toLowerCase();
  const known=new Set(order);
  order=[...Object.keys(state.entries).filter(id=>!known.has(id)).reverse(),...order.filter(displayed)];
  const all=order;
  el('savedGroups').innerHTML=[...state.groups,null].map((g,i)=>{
   const rows=all.filter(id=>(g===null?!displayed(id).groups.length:displayed(id).groups.includes(g))&&name(id).toLowerCase().includes(q));
   return '<section class="favGroup">'+groupTitle(g,i)+(rows.map(savedRow).join('')||'<small>暂无条目</small>')+'</section>'
  }).join('')+'<button id="addSavedGroup">＋ 新建收藏夹</button>'
 }
 function groups(){
  el('folderList').innerHTML=state.groups.map((g,i)=>'<label><input type="checkbox" data-folder="'+i+'" '+(state.entries[target.ref]?.groups.includes(g)?'checked':'')+'> '+esc(g)+'</label>').join('')
 }
 function choose(t){
  target=t;el('folderItem').textContent=t.title;el('folderName').value='';groups();picker.showModal()
 }
 function add(g){
  const entry=state.entries[target.ref]??={name:target.title,path:target.path,category:category(target.ref),groups:[]};
  if(g&&!entry.groups.includes(g))entry.groups.push(g)
 }
 function create(value,assign){
  const g=value?.trim();if(!g)return;
  change(()=>{if(g===defaultLabel||state.groups.includes(g)||g.length>30)return alert('名称重复或超过 30 字');state.groups.push(g);if(assign)add(g)})
 }
 el('newFolder').onsubmit=e=>{e.preventDefault();create(el('folderName').value,true);el('folderName').value=''};
 picker.onchange=e=>{
  const g=state.groups[e.target.dataset.folder];if(!g)return;
  change(()=>{if(e.target.checked)add(g);else if(state.entries[target.ref])state.entries[target.ref].groups=state.entries[target.ref].groups.filter(x=>x!==g)})
 };
 document.addEventListener('click',e=>{
  const pair=e.target.closest('.favPair');if(!pair)return;
  e.stopPropagation();target={...pair.dataset};
  if(e.target.closest('[data-act="folders"]'))return choose(target);
  if(e.target.closest('[data-act="star"]')){
   change(()=>{if(state.entries[target.ref])delete state.entries[target.ref];else add(state.priority)});
   tell(state.entries[target.ref]?'已收藏':'已取消收藏')
  }
 },true);
 open.onclick=async()=>{
  if(cardTools&&drawer.open){drawer.close();return}
  removed.clear();order=[];state=load();draw();ignoredList();if(cardTools)drawer.show();else drawer.showModal();
  await Promise.all([...new Set(Object.keys(state.entries).filter(id=>(!state.entries[id].name&&!cache.has(id))||(!id.startsWith('item:')&&!category(id))).map(id=>id.split(':')[0]))].map(resolve));draw()
 };
 el('savedSearch').oninput=draw;
 drawer.onclick=async e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(b.id==='addSavedGroup')return create(prompt('新收藏夹名称'),false);
  if(d.move)return choose({ref:d.move,title:name(d.move),path:state.entries[d.move].path});
  if(d.drop){
   const id=d.drop,restore=!!removed.get(id)&&!state.entries[id];
   change(()=>{
    if(restore){
     const entry=removed.get(id);
     state.entries[id]??={...entry,groups:entry.groups.filter(g=>state.groups.includes(g))}
    }else if(state.entries[id]){
     removed.set(id,state.entries[id]);delete state.entries[id]
    }
   });
   if(state.entries[id])removed.delete(id);
   if(!!state.entries[id]===restore)tell(restore?'已收藏':'已取消收藏');
   return
  }
  if(d.read){
   const id=d.read,entry=displayed(id),type=id.split(':')[0];
   preview.querySelector('b').textContent=name(id);const area=preview.querySelector('.favText');area.textContent='正在读取…';if(cardTools){if(!preview.open)preview.show()}else preview.showModal();
   findSaved??=createResourceFind('saved',true);
   findSaved();
   preview.dataset.reading=id;
   if(!cache.has(id))await resolve(type);
   if(type==='art'||(type==='origin'&&!cache.get(id)?.outline))await resolve('origin');
   if(preview.dataset.reading!==id)return;
   if(!preview.open||!displayed(id))return;
   const path=id.split(':')[1].split('#')[0];
   const source=cache.get(id)||cache.get('page:'+path)||cache.get('page:'+entry.path);
   area.textContent=source?.text||'未能读取原文，请用典籍启动器打开。';
   if(type!=='item')addOutline(area,source?.outline||outlines.get(path)||outlines.get(entry.path));
   linkRuleTerms(area,atlasTermPages);
   area.scrollTop=0;preview.scrollTop=0;
   findSaved(area,area);return
  }
  const i=d.priority??d.rename??d.remove;if(i==null)return;
  if(d.priority==='default')return change(()=>{
   state.defaultPriority=state.priority!=null||!state.defaultPriority
   state.priority=null
  })
  const g=state.groups[i];
  if(d.priority!=null)return change(()=>{
   state.defaultPriority=false
   state.priority=state.priority===g?null:g
  });
  const next=d.rename!=null?prompt('新的分组名',g)?.trim():null;
  if(d.rename!=null&&!next||d.remove!=null&&!confirm('删除分组「'+g+'」？所有收藏都会保留。'))return;
  change(()=>{
   if(next&&(next===defaultLabel||next.length>30||state.groups.includes(next)))return alert('名称重复或超过 30 字');
   state.groups=state.groups.map(x=>x===g?next:x).filter(Boolean);
   for(const entry of [...Object.values(state.entries),...removed.values()])entry.groups=entry.groups.map(x=>x===g?next:x).filter(Boolean);
   if(state.priority===g)state.priority=next
  })
 };
 window.addEventListener('storage',e=>{if(e.key===key){state=load();refresh()}});
 window.addEventListener('pageshow',e=>{if(e.persisted){state=load();refresh()}});
 // Ignored entries are independent of stars. Migrate both older page stores once.
 const ignoreKey='trpg.rm31.ignored.v1';
 function loadIgnored(){
  const saved=read(ignoreKey);
  if(saved)return saved;
  const data={};
  for(const id of read('trpg.rm31.atlas.v1')?.ignored||[])data['item:'+id]='';
  for(const [id,on] of Object.entries(read('trpg.rm31.abilities.v1')?.hidden||{}))if(on)data['art:'+id]='';
  return data
 }
 let ignored=loadIgnored(),requery=()=>{};
 // The bundled loopback server commits each action before we update the shared browser cache.
 // Static hosting and the Android app continue to use browser storage.
 let disk=null
 function requestFile(action,data,revision){
  const xhr=new XMLHttpRequest()
  xhr.open('POST','/api/favorites',false)
  xhr.setRequestHeader('X-TRPG','favorites-v1')
  xhr.setRequestHeader('Content-Type','application/json')
  xhr.send(JSON.stringify({action,data,revision}))
  if([404,501,403,405].includes(xhr.status)&&action==='load'&&!disk)return null
  if(xhr.status!==200)throw Error(xhr.status===409?'另一页面已更新收藏，请刷新后重试。':'无法读写项目中的 favorites.json，请检查文件和启动器。')
  return JSON.parse(xhr.responseText)
 }
 function mirror(){
  try{
   localStorage.setItem(key,JSON.stringify(state))
   localStorage.setItem(ignoreKey,JSON.stringify(ignored))
   localStorage.setItem(key+'.revision',disk.revision||'')
  }catch{tell('收藏已写入文件，浏览器缓存空间不足。')}
 }
 function persist(next,hidden,changed){
  if(!disk){
   localStorage.setItem(changed,JSON.stringify(changed===key ? next : hidden))
   return
  }
  if(!localStorage.getItem(key)||!localStorage.getItem(ignoreKey))throw Error('浏览器缓存已清空，请刷新页面从文件恢复收藏。')
  const revision=localStorage.getItem(key+'.revision')||disk.revision
  disk=requestFile('save',{...next,ignored:hidden},revision)
  state=next;ignored=hidden;mirror()
 }
 if(location.hostname==='127.0.0.1'&&!window.TrpgAndroid){
  try{
   disk=requestFile('load',{...state,ignored})
   if(disk){
    const {revision,ignored:stored,...saved}=disk
    state=saved;ignored=stored;mirror()
   }
  }catch(err){alert(err.message+' 当前仅使用浏览器收藏。')}
 }

 const pending=new Set();
 const ignoredBox=document.createElement('details');
 ignoredBox.id='ignoredShelf';
 ignoredBox.innerHTML='<summary>已忽略（<span id="ignoredTotal"></span>）</summary><input id="ignoredQuery" type="search" placeholder="搜索已忽略的条目"><button id="restoreIgnored">全部恢复</button><div id="ignoredRows"></div>';
 drawer.append(ignoredBox);
 function ignoredList(){
  const ids=Object.keys(ignored).reverse(),q=el('ignoredQuery').value.trim().toLowerCase();
  el('ignoredTotal').textContent=ids.length;
  el('restoreIgnored').disabled=!ids.length;
  el('ignoredRows').innerHTML=ids.map(id=>{
   const label=ignored[id]||name(id);
   if(!label.toLowerCase().includes(q))return '';
   return '<div class="favRow"><span><small>'+types[id.split(':')[0]]+'</small> '+esc(label)+'</span><button data-restore-id="'+esc(id)+'">取消忽略</button></div>'
  }).join('')||'<p>暂无匹配条目</p>'
 }
 el('ignoredQuery').oninput=ignoredList;
 ignoredBox.ontoggle=async()=>{
  if(!ignoredBox.open)return;
  await Promise.all([...new Set(Object.keys(ignored).filter(k=>!ignored[k]).map(k=>k.split(':')[0]))].map(resolve));ignoredList()
 };
 function ignoreButton(type,id,title){
  const ref=type+':'+id,on=Object.hasOwn(ignored,ref);
  return '<button type="button" class="atlasIgnore" data-act="ignore" data-ignore-id="'+esc(ref)+'" data-label="'+esc(title)+'" aria-pressed="'+on+'">'+(on?'取消忽略':'忽略')+'</button>'
 }
 function updateIgnored(ref,label,restore=false){
  const next=loadIgnored();
  if(!ref){for(const k of Object.keys(next))delete next[k]}
  else if(restore||Object.hasOwn(next,ref))delete next[ref];
  else next[ref]=label;
  try{persist(load(),next,ignoreKey)}catch(err){return alert(err.message)}
  ignored=next;ignoredList();
  if(restore){pending.delete(ref);requery();return}
  if(Object.hasOwn(ignored,ref))pending.add(ref);else pending.delete(ref);
  for(const btn of document.querySelectorAll('[data-ignore-id]')){
   if(btn.dataset.ignoreId!==ref)continue;
   const on=Object.hasOwn(ignored,ref);
   btn.textContent=on?'取消忽略':'忽略';btn.setAttribute('aria-pressed',on)
  }
 }
 ignoredBox.onclick=e=>{
  const id=e.target.dataset.restoreId;
  if(id)updateIgnored(id,'',true);
  if(e.target.id==='restoreIgnored'&&confirm('恢复三大图鉴的全部忽略条目？收藏和分组会保留。'))updateIgnored(null,'',true)
 };
 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-ignore-id]');if(!btn)return;
  e.stopPropagation();
  const {ignoreId:id,label}=btn.dataset;
  updateIgnored(id,label);
  if(id.startsWith('item:')&&typeof message==='function')message(ignored[id]?'已忽略 '+label:'已恢复',()=>updateIgnored(id,label))
 },true);
 function reloadIgnored(){
  ignored=loadIgnored();ignoredList();requery()
 }
 window.addEventListener('storage',e=>{if(e.key===ignoreKey)reloadIgnored()});
 window.addEventListener('pageshow',e=>{if(e.persisted)reloadIgnored()});
 const ignoreAPI={ignoreButton,onIgnore(fn){requery=fn},newQuery(){pending.clear()},
  hidden(type,id,only=false){const ref=type+':'+id;return !pending.has(ref)&&Object.hasOwn(ignored,ref)!==only}};
 return {...ignoreAPI,buttons,remember,connect(fn){sync=fn;sync(state,true)}}
})();

// 图鉴共用的手机导航和侧滑筛选
document.addEventListener('DOMContentLoaded',()=>{
 const page=location.pathname.split('/').pop()
 if(!['atlas.html','enhancements.html','abilities.html','arcana.html'].includes(page))return
 const media=matchMedia('(max-width:1050px)')
 const body=document.body, aside=document.querySelector('aside')
 const origin=body.classList.contains('origins')
 const results=document.querySelector(origin?'#scroller':'#list')
 const header=document.querySelector('body>header'),toolbar=document.querySelector('.toolbar')
 const controls=document.querySelector(origin?'.resultBar':'.tools')
 const active=document.querySelector('#active')
 let last=0,travel=0,topHeight=0,toolsHeight=0
 function measure(){
  topHeight=header.offsetHeight+toolbar.offsetHeight
  toolsHeight=controls.offsetHeight+(origin?active.offsetHeight:0)
  body.style.setProperty('--atlasTop',topHeight+'px')
  body.style.setProperty('--atlasTools',toolsHeight+'px')
 }
 const observer=new ResizeObserver(measure)
 for(const el of [header,toolbar,controls,origin&&active])if(el)observer.observe(el)
 function showTop(){
  body.classList.remove('resultsOnly')
  travel=0
 }
 media.addEventListener('change',showTop)
 document.addEventListener('focusin',e=>{
  if(header.contains(e.target)||toolbar.contains(e.target)||controls.contains(e.target))showTop()
 })
 results.addEventListener('scroll',()=>{
  const y=Math.max(0,results.scrollTop),delta=y-last
  last=y
  if(!media.matches||body.matches('.filtering,.readingItem')||document.querySelector('dialog[open]'))return
  if(y<=1)return showTop()
  travel=travel*delta<0?delta:travel+delta
  if(travel<=-8)return showTop()
  if(travel<24||body.classList.contains('resultsOnly'))return
  // 短列表展开后仍要有可滚动的空间，避免触底时反复开合。
  if(results.scrollHeight-results.clientHeight-y<topHeight+toolsHeight)return
  body.classList.add('resultsOnly')
  travel=0
 },{passive:true})
 const toggle=document.querySelector(origin?'#filters':'#filtersBtn')
 const shade=document.createElement('div')
 shade.className='filterShade'
 const bar=document.createElement('footer')
 bar.className='atlasDock'
 bar.innerHTML='<a href="search.html">典籍</a><a aria-current="page" href="'+page+'">图鉴搜寻</a><a href="character.html">人物卡</a><a href="search.html#more">更多</a>'
 body.append(shade,bar)
 if(origin)document.querySelector('#reader').append(bar.cloneNode(true))
 function remember(){
  if(media.matches)localStorage.setItem('trpg.lastAtlas',page)
 }
 function close(){
  if(!body.classList.contains('filtering'))return
  if(origin)toggle.click()
  else document.querySelector('#done').click()
 }
 remember()
 window.addEventListener('pageshow',remember)
 media.addEventListener('change',()=>{close();remember()})
 shade.onclick=close
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
 const shelf=document.getElementById('sharedShelf')
 shelf.addEventListener('click',e=>{
  if(media.matches&&e.target===shelf&&e.clientX<shelf.getBoundingClientRect().left)shelf.close()
 })
 attachSwipe(aside,-1,close)
 attachSwipe(shelf,1,()=>shelf.close())
 function attachSwipe(panel,direction,dismiss){
  let start,drag=false
  panel.addEventListener('touchstart',e=>{
   if(!media.matches)return
   const t=e.touches[0]
   start=e.touches.length===1&&!e.target.closest('input[type=text],input[type=search],input[type=range],textarea')?[t.clientX,t.clientY]:null
  },{passive:true})
  panel.addEventListener('touchmove',e=>{
   if(!start)return
   const t=e.touches[0],dx=t.clientX-start[0],dy=t.clientY-start[1]
   if(!drag&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){start=null;return}
   if(direction*dx > 10)drag=true
   if(!drag)return
   if(e.cancelable)e.preventDefault()
   panel.style.transition='none'
   panel.style.transform='translateX('+direction*Math.max(direction*dx,0)+'px)'
  },{passive:false})
  function finish(e){
   if(drag&&e.type==='touchend'&&start&&direction*(e.changedTouches[0].clientX-start[0])>panel.offsetWidth*.22)dismiss()
   panel.style.transition=panel.style.transform=''
   start=null;drag=false
  }
  panel.addEventListener('touchend',finish)
  panel.addEventListener('touchcancel',finish)
 }
})

// 每个图鉴在当前窗口中独立保存查询条件。
window.keepAtlasQuery=function(read,restore,afterField){
 if(!window.TrpgAndroid&&!matchMedia('(max-width:1050px)').matches)return
 const key='trpg.query.v1.'+location.pathname
 const fields=()=>Array.from(document.querySelectorAll('.toolbar input,.toolbar select,aside input,aside select,.tools input,.tools select')).filter(e=>e.id||e.type==='radio')
 const name=e=>e.type==='radio'?e.name+':'+e.value:e.id
 const check=e=>/^(radio|checkbox)$/.test(e.type)
 function save(){
  const values=Object.fromEntries(fields().map(e=>[name(e),check(e)?e.checked:e.value]))
  try{sessionStorage.setItem(key,JSON.stringify({values,state:read()},(_,v)=>v instanceof Set||v instanceof Map?[...v]:v))}catch{}
 }
 try{
  const saved=JSON.parse(sessionStorage.getItem(key))
  if(saved){
   for(const e of fields()){
    const v=saved.values[name(e)]
    if(v===undefined)continue
    if(check(e))e.checked=v
    else if(!e.options||Array.from(e.options).some(o=>o.value===v))e.value=v
    afterField?.(e.id)
   }
   restore(saved.state)
  }
 }catch(err){console.warn('未能恢复图鉴筛选',err)}
 window.addEventListener('pagehide',save)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
}
window.atlasBack=function(){
 const dialogs=[...document.querySelectorAll('dialog[open]')]
 const popup=dialogs.find(d=>d.id!=='reader')||dialogs[0]
 if(popup){popup.close();return true}
 if(document.body.classList.contains('filtering')){
  document.querySelector('#done,#finishFilters').click()
  return true
 }
 const back=document.querySelector('body.readingItem #reader .back')
 if(back){back.click();return true}
 return false
}

function atlasMatchMode(group,all){
 return '<div class="atlasMatch" role="group" aria-label="匹配方式">'+
  ['any','all'].map(mode=>'<button type="button" data-all="'+group+'" data-match="'+mode+'" aria-pressed="'+((mode==='all')===all)+'">'+(mode==='all'?'同时满足':'满足任一')+'</button>').join('')+'</div>'
}
