'use strict';
(async function(){
 const $=id=>document.getElementById(id);
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 const groups=['能量池','偏向属性','支线等级','来源'];
 const selected=groups.map(()=>new Map()),all=new Set(),closed=new Set([3]);
 const categories=['全部','能量池技能','魔导书','能量池','超魔专长','规则与总纲'];
 const poolText=new Map();
 let rules=[],entries=[],results=[],chosen,stars={},category='',negative=false,shown=0,timer;
 const star=(p,compact)=>Favorites.buttons('spell',p.id,p.name,compact,p.page.path,p.kind);
 const ignore=p=>Favorites.ignoreButton('spell',p.id,p.name);
 const tag=(s,c)=>'<span class="tag c'+c+'">'+esc(s)+'</span>';
 function tags(p){
  return (p.rank?tag(p.rank,6):'')+(p.pools.length>3?tag('通用能量 · 心智',3):p.pools.map(x=>tag(x,3)).join(''))+
   p.attrs.map(x=>tag(x,2)).join('')+(p.note?tag('可选耗能',4):'')
 }
 function facets(counts){
  const chips=[];
  $('facets').innerHTML=groups.map((label,i)=>{
   const map=counts[i],active=selected[i];
   for(const k of active.keys())if(!map.has(k))map.set(k,0);
   if(!map.size)return '';
   const keys=[...map.keys()];
   if(i===2)keys.sort((a,b)=>'零级DCBAS'.indexOf(a[0])-'零级DCBAS'.indexOf(b[0])||a.length-b.length);
   else keys.sort((a,b)=>map.get(b)-map.get(a));
   const options=keys.map(k=>{
    const state=active.get(k),data=' data-group="'+i+'" data-value="'+esc(k)+'"';
    if(state)chips.push('<button'+data+'>'+(state<0?'排除 ':'')+esc(k)+' ×</button>');
    return '<button'+data+' class="'+(state<0?'excluded':state?'on':'')+'">'+esc(k)+'<i>'+map.get(k)+'</i></button>'
   }).join('');
   return '<details data-index="'+i+'" '+(closed.has(i)?'':'open')+'><summary>'+label+'<small>'+map.size+'</small></summary>'+
    (i<2?atlasMatchMode(i,all.has(i)):'')+'<div class="options">'+options+'</div></details>'
  }).join('');
  $('chips').innerHTML=chips.join('')
 }
 function apply(){
  Favorites.newQuery();
  const words=$('q').value.trim().toLowerCase().split(/\s+/).filter(w=>w&&w!=='-');
  const mode=$('status').selectedIndex;
  const counts=groups.map(()=>new Map());
  const tests=selected.map((m,i)=>{
   const positive=[...m.keys()].filter(k=>m.get(k)>0);
   return vals=>!vals.some(v=>m.get(v)<0)&&(!positive.length||(all.has(i)?positive.every(v=>vals.includes(v)):positive.some(v=>vals.includes(v))))
  });
  results=[];
  for(const p of entries){
   if(category&&category!==p.kind||$('multi').checked&&!p.note||Favorites.hidden('spell',p.id,mode===2)||mode===1&&!stars['spell:'+p.id])continue;
   if(!words.every(w=>w.startsWith('-')?!p.search.includes(w.slice(1)):p.search.includes(w)))continue;
   const failed=[];
   tests.forEach((test,i)=>{if(!test(p.values[i]))failed.push(i)});
   if(!failed.length)results.push(p);
   if(failed.length<=1)p.values.forEach((vals,i)=>{
    if(failed.length&&failed[0]!==i)return;
    for(const k of vals)counts[i].set(k,(counts[i].get(k)||0)+1)
   })
  }
  if(words.length)results.sort((a,b)=>Number(b.name.toLowerCase()===words[0])-Number(a.name.toLowerCase()===words[0])||
   Number(b.name.toLowerCase().includes(words[0]))-Number(a.name.toLowerCase().includes(words[0])));
  $('cats').innerHTML=categories.map((c,i)=>'<button class="'+((category||'全部')===c?'on':'')+'" data-cat="'+i+'">'+c+'</button>').join('');
  $('count').textContent=results.length+' 项';
  facets(counts);
  chosen=results[0];shown=0;
  $('list').innerHTML=chosen?'':'<div class="reading">没有命中，试试移除部分条件。</div>';
  $('list').scrollTop=0;
  more();reader()
 }
 function more(){
  const batch=results.slice(shown,shown+50);
  $('list').insertAdjacentHTML('beforeend',batch.map((p,i)=>
   '<div class="card '+(chosen===p?'selected':'')+'" data-index="'+(shown+i)+'"><div class="row"><button class="name">'+esc(p.name)+'</button>'+star(p,true)+ignore(p)+'</div>'+
   '<small>'+esc(p.page.title)+'</small><div>'+tags(p)+'</div><div class="preview">'+esc(p.preview)+'</div></div>').join(''));
  shown+=batch.length
 }
 function reader(){
  const p=chosen,r=$('reader');
  if(!p){resourceFind();r.replaceChildren();document.body.classList.remove('readingItem');return}
  const pool=p.pools.find(v=>selected[0].get(v)>0)||p.pools[0];
  const outline=(title,text)=>text&&text!==p.text?'<details><summary>'+esc(title)+'</summary><div>'+esc(text)+'</div></details>':'';
  const info=v=>outline(v+' · 能量池原文',poolText.get(v));
  const intro=p.page.intro;
  r.innerHTML='<div class="top"><div class="row"><button class="back">‹ 返回</button><b>'+esc(p.name)+'</b>'+ignore(p)+'</div></div>'+
   '<div class="reading"><div class="source">'+esc(p.kind+' · '+p.page.title)+'</div>'+
   (p.note?'<div class="payment"><label>消耗能量 <select id="payment">'+p.pools.map(v=>'<option '+(pool===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label><small>'+esc(p.note)+'</small></div>':'')+
   '<div id="poolInfo">'+info(pool)+'</div>'+
   (intro===poolText.get(pool)?'':outline(p.page.title+' · '+(pool===p.page.pool&&!poolText.has(pool)?'能量池与总纲':'总纲'),intro))+
   '<div class="original">'+esc(p.text)+'</div></div><div class="actions">'+star(p,false)+'<a target="_blank" rel="noopener" href="books/rm31/'+p.page.path+'">查看原文 ↗</a></div>';
  if($('payment'))$('payment').onchange=e=>$('poolInfo').innerHTML=info(e.target.value);
  r.querySelector('.back').onclick=()=>document.body.classList.remove('readingItem');
  linkRuleTerms(r.querySelector('.original'),rules);
  resourceFind(r.querySelector('.original'),r.querySelector('.reading'))
 }
 $('list').onscroll=({target:t})=>{if(shown<results.length&&t.scrollTop+t.clientHeight>t.scrollHeight-400)more()};
 $('list').onclick=e=>{
  const card=e.target.closest('.card');
  if(!card||e.target.closest('[data-act]'))return;
  $('list').querySelector('.selected')?.classList.remove('selected');
  card.classList.add('selected');chosen=results[card.dataset.index];
  document.body.classList.toggle('readingItem',matchMedia('(max-width:1050px)').matches);reader()
 };
 $('facets').addEventListener('toggle',e=>{
  const i=Number(e.target.dataset.index);
  if(e.target.open)closed.delete(i);else closed.add(i)
 },true);
 $('facets').onclick=$('chips').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const {group,value,match}=b.dataset;
  if(match){
   const i=Number(b.dataset.all);
   if(match==='all')all.add(i);else all.delete(i)
  }else{
   const m=selected[group];
   if(m.has(value))m.delete(value);else m.set(value,negative?-1:1)
  }
  apply()
 };
 $('cats').onclick=e=>{if(e.target.dataset.cat){category=categories[e.target.dataset.cat]==='全部'?'':categories[e.target.dataset.cat];apply()}};
 $('negative').onclick=()=>{$('negative').classList.toggle('on',negative=!negative)};
 $('reset').onclick=()=>{
  selected.forEach(m=>m.clear());all.clear();category='';$('q').value='';$('multi').checked=false;$('status').selectedIndex=0;
  if(negative)$('negative').click();apply()
 };
 $('filtersBtn').onclick=()=>document.body.classList.add('filtering');
 $('done').onclick=()=>document.body.classList.remove('filtering');
 $('q').oninput=()=>{clearTimeout(timer);timer=setTimeout(apply,100)};
 $('multi').onchange=$('status').onchange=apply;
 Favorites.connect((state,initial)=>{stars=state.entries;if(!initial&&$('status').selectedIndex===1)apply()});
 Favorites.onIgnore(apply);
 try{
  const data=await fetch('books/rm31/arcana.json').then(r=>r.json());
  rules=data.rules;
  for(const page of data.pages)for(const p of page.parts){
   if(p.kind==='能量池')poolText.set(page.pool,p.text);
   p.page=page;
   p.values=[p.pools,p.attrs,p.rank?[p.rank]:[],[page.title]];
   p.search=[p.name,p.text,p.kind,...p.values.flat()].join(' ').toLowerCase();
   const brief=p.text.match(/^效果[：:](.+)/m)?.[1]||p.text.split('\n').slice(1).filter(v=>v&&!v.startsWith('===')).join(' · ');
   p.preview=brief.slice(0,76)+(brief.length>76?'…':'');
   entries.push(p)
  }
  poolText.set('仙术查克拉',poolText.get('查克拉'));
  keepAtlasQuery(()=>({category,selected,all}),state=>{
   category=state.category;
   state.selected.forEach((pairs,i)=>selected[i]=new Map(pairs));
   for(const i of state.all)all.add(i)
  });
  entries.sort((a,b)=>categories.indexOf(a.kind)-categories.indexOf(b.kind));
  apply()
 }catch(e){console.error(e);$('list').textContent='秘法图鉴加载失败，请通过典籍启动器重新打开。'}
})();
