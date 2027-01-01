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
  link.href=entry.path+'#:~:text='+encodeURIComponent(entry.anchor||key);
  box.onclick=e=>{if(e.target===box) box.close()};
  box.onclose=()=>box.remove();
  document.body.append(box);
  box.showModal();
}

function linkRuleTerms(root,index){
  const atlas=window.atlasTermPages&&(atlasDictionary??=buildAtlasDictionary(window.atlasTermPages));
  const terms=atlas?.terms||ruleDictionary(index);
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const nodes=[];
  while(walker.nextNode()){
    const n=walker.currentNode;
    if(!n.parentElement.closest('button,a,script,style,.rule-term') && (atlas||/【|蛛行术/.test(n.data))) nodes.push(n);
  }
  for(const n of nodes){
    const frag=document.createDocumentFragment();
    let start=0;
    for(const m of n.data.matchAll(atlas?.pattern||/【([^【】\n]{1,24})】|蛛行术/g)){
      const word=(m[1]||m[0]).trim();
      const key=atlas&&/^防御\s*\d+\/\d+$/.test(word)?'防御A/B':terms.has(word)?word:word.replace(/\s*\d+$/,'');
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

// The atlas pages ship these five chapters separately so cached entries work offline.
let atlasDictionary;
function buildAtlasDictionary(pages){
 const terms=new Map(),plain=new Set();
 for(const {path,title,content} of pages){
  const lines=content.split('\n').map(l=>l.trim());
  const headings=[];
  lines.forEach((line,i)=>{
   const name=line.split(/[：:]/)[0].trim();
   if(!name)return;
   let keys=[],bare=true;
   switch(title){
    case '物品关键字':
     if(!/^【.*】[：:]/.test(line))return;
     keys=Array.from(name.matchAll(/【([^】]+)】/g),m=>m[1].replace(/X$/,''));
     bare=!/【(魔法|双手|材质|封闭X|神圣|亵渎|追踪|格挡|高速X)】/.test(name);
     break;
    case '专用名词':
     if(!line.includes('：')||name.length>14||/^(例|如)$/.test(name))return;
     keys=name.includes('“')?Array.from(name.matchAll(/“([^”]+)”/g),m=>m[1]):[name.split('（')[0].replace(/X$/,'')];
     if(name.includes('（'))keys.push(name.split('（')[1].replace('）',''));
     if(name.startsWith('灵敏嗅觉/'))keys.push('灵敏嗅觉','灵敏听觉','灵敏触觉','灵敏味觉');
     if(name==='效果线与视野线')keys.push('效果线','视野线');
     bare=!/^(以上|以下|大于|小于|高于|低于|盟友|同伴|敌人|视为|自愿|灵魂|一个目标|包括自己|免疫)$/.test(keys[0]);
     break;
    case '生物分类':
     if(!/^[\u4e00-\u9fff]{2,6}\s*：$/.test(line))return;
     keys=[name];break;
    case '本质与加值':
     if(!/^[\u4e00-\u9fffA-Z/]{2,8}：?$/.test(line)||line==='本质与加值类型')return;
     keys=name.split('/');
     if(!/本质|防御|加值|减值|BUFF/.test(name)){
      for(const key of [...keys])keys.push(key+'加值',key+'减值');
      if(['闪避','格挡'].includes(name))keys.push(name+'防御');
      bare=false;
     }else bare=!['本质','加值','减值'].includes(name);
     break;
    case '不良状态':
     if(!/^[\u4e00-\u9fff、-]{2,12}$/.test(line)&&!/^不良状态\s*：$|^(生理韧性值|心智韧性值|互动韧性值|轻度不良状态|重度不良状态|毁灭性后果|复数不良状态|抵抗不良状态|忍耐不良状态|固有不良状态的类型|不良状态点数的.*)：/.test(line))return;
     if(line.startsWith('这是一个')||i>60&&line.includes('：')&&!name.endsWith('类型'))return;
     keys=name.split('、');
     if(name.includes('-'))keys.push(name.split('-')[1]);
     break;
   }
   headings.push({i,keys,bare,name})
  });
  headings.forEach(({i,keys,bare,name},j)=>{
   const text=lines.slice(i,headings[j+1]?.i??lines.length).join('\n').replace(/^[^：:\n]+[：:]\s*/,'').trim();
   for(const key of keys){
    if(!text||key.length<2||key.includes('XX'))continue;
    const entry={text,path,title,anchor:name};
    if(!terms.has(key)||title==='物品关键字')terms.set(key,entry);
    if(bare||/加值$|减值$|防御$/.test(key)&&key.length>2)plain.add(key)
   }
  })
 }
 const words=[...plain].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^$()|[\]\\]/g,'\\$&'));
 return {terms,pattern:new RegExp('【([^【】\\n]{1,32})】|'+words.join('|'),'g')}
}
