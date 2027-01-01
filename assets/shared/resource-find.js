function createResourceFind(prefix,clearOnClose=false){
 const bar=document.createElement('div');
 bar.className='resourceFind';
 bar.innerHTML='<input type="search" aria-label="搜索当前资源" placeholder="在当前原文中查找" autocomplete="off"><output aria-live="polite"></output><button type="button" title="上一个命中（Shift + Enter）" aria-label="上一个命中">↑</button><button type="button" title="下一个命中（Enter）" aria-label="下一个命中">↓</button>';
 const [field,count,prev,next]=bar.children;
 let source,area,hits=[],index=0;
 function paint(){
  count.textContent=(hits.length?index+1:0)+' / '+hits.length;
  prev.disabled=next.disabled=!hits.length;
  CSS.highlights?.delete(prefix+'-current');
  if(!hits.length)return;
  const hit=hits[index];
  const folded=hit.startContainer.parentElement.closest('details.favOutline');
  if(folded)folded.open=true;
  CSS.highlights?.set(prefix+'-current',new Highlight(hit));
  area.scrollTop+=hit.getBoundingClientRect().top-area.getBoundingClientRect().top-area.clientHeight*.35
 }
 function search(){
  hits=[];index=0;
  CSS.highlights?.delete(prefix+'-other');
  const query=field.value.trim();
  if(source&&query){
   const walk=document.createTreeWalker(source,NodeFilter.SHOW_TEXT),nodes=[];
   let text='',i=0;
   while(walk.nextNode()){
    const node=walk.currentNode;
    if(node.length){nodes.push({node,start:text.length});text+=node.data}
   }
   const pattern=new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');
   for(const match of text.matchAll(pattern)){
    const range=new Range(),end=match.index+match[0].length;
    while(nodes[i+1]?.start<=match.index)i++;
    range.setStart(nodes[i].node,match.index-nodes[i].start);
    while(nodes[i+1]?.start<end)i++;
    range.setEnd(nodes[i].node,end-nodes[i].start);
    hits.push(range)
   }
   if(CSS.highlights){const all=new Highlight();for(const hit of hits)all.add(hit);CSS.highlights.set(prefix+'-other',all)}
  }
  paint()
 }
 function move(delta){
  if(!hits.length)return;
  index=(index+delta+hits.length)%hits.length;paint()
 }
 prev.onclick=()=>move(-1);next.onclick=()=>move(1);
 bar.onclick=e=>e.stopPropagation();
 field.oninput=e=>{e.stopPropagation();search()};
 field.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();move(e.shiftKey?-1:1)}
  if(e.key==='Escape'&&field.value){e.preventDefault();field.value='';search()}
  e.stopPropagation()
 };
 return (root,scroll,before=scroll)=>{
  source=root;area=scroll;
  if(!source){bar.remove();if(clearOnClose)field.value=''}else before.before(bar);
  search()
 }
}
const resourceFind=createResourceFind('resource');
