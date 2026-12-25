function ruleDictionary(index) {
  const terms=new Map();
  for(const page of index){
    if(!/(^|\/)n(699|700)\.htm$/.test(page.path)) continue;
    for(const line of page.content.split('\n')){
      const match=page.path.endsWith('n699.htm')
        ? line.match(/^【([^】]+)】\s*[：:]\s*(.+)/)
        : line.trim().match(/^([^：:]{2,16})[：:]\s*(.+)/);
      if(!match) continue;
      const key=match[1].trim().replace(/^“|”$/g,'').replace(/X$/,'');
      if(key.length<2 || key.includes('XX')) continue;
      terms.set(key,{text:match[2],title:page.title,path:page.path});
    }
  }
  return terms;
}

function showRuleTerm(key,entry){
  const box=document.createElement('dialog');
  box.className='term-popup';
  box.innerHTML='<form method="dialog"><button class="tree-btn">关闭</button></form><strong></strong><p></p><a target="_blank" rel="noopener"></a>';
  box.querySelector('strong').textContent=key;
  box.querySelector('p').textContent=entry.text;
  const link=box.querySelector('a');
  link.textContent='RM3.1 · '+entry.title+' · 查看原文 ↗';
  link.href=entry.path+'#:~:text='+encodeURIComponent(key);
  box.onclick=e=>{if(e.target===box) box.close()};
  box.onclose=()=>box.remove();
  document.body.append(box);
  box.showModal();
}

function linkRuleTerms(root,index){
  const terms=ruleDictionary(index);
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const nodes=[];
  while(walker.nextNode()){
    const n=walker.currentNode;
    if(!n.parentElement.closest('button,a,script,style,.rule-term') && /【|蛛行术/.test(n.data)) nodes.push(n);
  }
  for(const n of nodes){
    const frag=document.createDocumentFragment();
    let start=0;
    for(const m of n.data.matchAll(/【([^【】\n]{1,24})】|蛛行术/g)){
      const word=(m[1]||m[0]).trim();
      const key=terms.has(word)?word:word.replace(/\s*\d+$/,'');
      const entry=terms.get(key);
      if(!entry) continue;
      const el=document.createElement('span');
      el.className='rule-term';
      el.role='button';
      el.tabIndex=0;
      el.textContent=m[0];
      el.title='查看「'+key+'」规则';
      el.onclick=e=>{e.stopPropagation();showRuleTerm(key,entry)};
      el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click()}};
      frag.append(n.data.slice(start,m.index),el);
      start=m.index+m[0].length;
    }
    if(start){frag.append(n.data.slice(start));n.replaceWith(frag)}
  }
}
