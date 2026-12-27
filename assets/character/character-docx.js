const whiteCard=["▓姓名：", "", "▓性别:", "", "▓年龄：", "", "▓身高/体重：/", "", "▓种族/国籍：/", "", "▓语言：", "", "▓外貌/特征：", "", "▓性格/个性：", "", "▓概述：", "", "▓美德/恶德（角色特性）：/", "", "▓缺陷：", "", "▓天赋：", "", "▓怪癖：", "", "▓专长：", "", "▓▓▓▓属性：", "", "生理属性", "▓力量：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "▓敏捷：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "▓耐力：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "", "心智属性", "▓智力：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "▓感知：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "▓决心：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "", "互动属性", "▓风度：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "▓操控：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "▓沉着：基础（1）+内在（0）+增强（0）+修行（0）=（0）传奇（0）", "", "▓▓▓▓技能：", "▓▓生理系技能：", "▓运动：（专业：）", "▓肉搏：（专业：）", "▓驾驶：（专业：）", "▓枪械：（专业：）", "▓手上功夫：（专业：）", "▓隐藏：（专业：）", "▓求生：（专业：）", "▓白刃：（专业：）", "▓弓箭：（专业：）", "", "▓▓心智系技能：", "▓学识：（专业：）", "▓电脑：（专业：）", "▓手艺-子项A：", "▓手艺-子项B：", "▓手艺-子项C：", "▓调查：（专业：）", "▓医学：（专业：）", "▓神秘学：（专业：）", "▓科学：（专业：）", "", "▓▓互动系技能：", "▓动物沟通：（专业：）", "▓感受：（专业：）", "▓表达-子项A：", "▓表达-子项B： ", "▓表达-子项C： ", "▓胁迫：（专业：）", "▓交际：（专业：）", "▓掩饰：（专业：）", "", "▓▓▓▓衍生属性：", "▓体积= 标准（5）", "▓基础速度= 体积（5）+敏捷（0）+力量（0）+传奇敏捷（0）=0", "  陆行速度=", "  飞行速度=", "▓先攻= 敏捷（0）+ 沉着（0）=", "▓生命值上限=耐力（0）+体型（5）=", "▓意志值=决心（0）+沉着（0）+传奇决心（0）+传奇沉着（0）=", "▓敏感范围=感知（）×10米+传奇感知（0）×20米=0", "", "▓▓▓▓检定速查：", "▓意志检定=意志值（0）+传奇决心（0）+其他来源（0）=+0", "▓意志豁免=意志值（0）+传奇决心（0）+其他来源（0）=+0", "▓反射豁免=敏捷（0）+运动（0）+自我保护专业（0）+传奇敏捷（0）+其他来源（0）=0+0", "▓强韧豁免=耐力（0）+求生（0）+自我保护专业（0）+其他来源（0）=0+0", "▓侦查=感知（0）+调查（0）+侦查专业（0）+其他来源（0）=0+0", "▓攻击预设：", "  攻击方式：", "  攻击模式=对应属性（0）+对应技能（0）+武器伤害（0）+其他来源（0）=", "  攻击附加成功=对应传奇属性（0）+对应技能附加成功（0）+其他来源（0）=", "  攻击特殊属性：破甲0，破魔0，高速0，10加骰", "  命中额外特效：", "", "▓防御预设：", "  基础防御=敏捷（0）/感知（0）=0", "  闪避防御=传奇敏捷（0）=0", "  全力防御=基础防御（0）=0", "  洞察防御=传奇感知（0）=0", "  白刃格挡=白刃（0）=0", "  盾牌防御=装备体积（0）=0", "  肉搏格挡=肉搏（0）=0", "  盔甲防御=来源（0）=0", "  天生防御=来源（0）=0", "  防御附加成功=传奇敏捷（0）+传奇感知（0）+其他来源（0）=0", "  防御特殊属性：", "  其他防御模式：", "", "▓▓▓▓计量槽：", "生命值：上限0", "        0完好", "        0B", "        0L", "        0A", "意志力：/", "能量池：", "", "▓▓▓▓血统：", "", "▓▓▓▓改造：", "", "▓▓▓▓瞳术：", "", "▓▓▓▓修真功法：", "", "▓▓▓▓魔导书：", "", "▓▓▓▓称号：", "", "▓▓▓▓技艺：", "", "▓▓▓▓能量池：", "", "▓▓▓▓施法者职能：", "", "▓▓▓▓物品一览：", "", "▓▓消耗品：", "", "▓头盔位：", "", "▓护符位：", "", "▓腰带位：", "", "▓盔甲位：", "", "▓手套位：", "", "▓左手戒指位：", "", "▓右手戒指位：", "", "▓鞋袜位：", "", "▓概念武装：", "", "▓手持物品：", "", "▓无装备位：", "", "▓▓负重中物品：", "", "▓▓非负重储物空间：", "", "▓▓▓▓轮回者能力：", "基因锁熟练度：", "一阶基因锁+0", "▓▓▓▓当前任务奖励：", "", "▓▓▓▓装备物品：", "", "▓▓▓▓包裹物品：", "", "▓▓▓▓购买记录：", "", "支线分数购买:", "", "Xp购买:", "", "▓▓▓▓钱包：0", "", "▓▓▓▓相关资料速查：", ""]
// Offline WordprocessingML export. The paragraph order and empty lines come from the supplied blank card.
function wordCard(){
 const lines=whiteCard.slice(), v=variables(), attrsByGroup=[31,36,41]
 const levels=new Map([[0,1],[26,2],[30,2],[35,2],[40,2],[94,2],[101,2],[116,2],[121,2],[122,2],[183,2],[185,2]])
 const append=(i,text)=>{if(text!==''&&text!=null)lines[i]+=text}
 const body=(i,text)=>{if(text)append(i,'\n'+text)}
 const pair=(a,b)=>val(a)+'/'+val(b)
 lines[6]='▓身高/体重：'+pair('身高','体重')
 lines[8]='▓种族/国籍：'+pair('种族','国籍')
 lines[18]='▓美德/恶德（角色特性）：'+pair('美德','恶德')
 for(const [i,k] of Object.entries({
  0:'姓名',2:'性别',4:'年龄',10:'语言',12:'外貌与特征',14:'性格与个性',20:'缺陷',22:'天赋',24:'怪癖',
  81:'陆行速度',82:'飞行速度',113:'其他防御模式'
 }))append(i,val(k))
 if(val('阵营'))append(10,'\n▓阵营：'+val('阵营'))
 body(16,val('背景概述'));body(26,val('专长'))
 attrs.forEach((a,i)=>{
  const terms=[...parts.slice(0,4),...columns()].map(p=>p+'（'+num(a+p)+'）')
  if(val('开启基因锁'))terms.push('基因锁（'+num(a+'基因锁')+'）')
  if(delta(a))terms.push('临时（'+delta(a)+'）')
  lines[attrsByGroup[Math.floor(i/3)]+i%3]='▓'+a+'：'+terms.join('+')+'=（'+total(a)+'）传奇（'+leg(a)+'）'
 })
 groups.forEach((g,i)=>g.split(' ').forEach((k,j)=>{
  const pos=[47,58,69][i]+j,pro=val(k+'专业')
  lines[pos]=lines[pos].split('：')[0]+'：'+val(k)+(lines[pos].includes('子项')?(pro?'（'+pro+'）':''):'（专业：'+pro+'）')
 }))
 function equation(pos,k){
  const base=termsFor(k).filter(t=>t!=='(0)').map(t=>t+'（'+(calculate(t,v,true)??'?')+'）')
  for(const m of card.mods.filter(m=>m.key===k))base.push((m.source||'其他来源')+'（'+m.value+'）')
  let result=v[k.split('（')[0]]
  if(pos>=89&&pos<=93)result=String(stat(k,result)).replace(' DP<small style="display:block">成功 ','').replace('</small>','')
  lines[pos]=lines[pos].split('=')[0]+'='+base.join('+')+'='+result
 }
 for(const [pos,k] of Object.entries({79:'体积',80:'基础速度',83:'先攻',84:'生命上限',85:'意志值',86:'敏感范围（米）',89:'意志检定',90:'意志豁免',91:'反射豁免',92:'强韧豁免',93:'侦查'}))equation(+pos,k)
 append(86,'米\n▓模糊视距='+v.模糊视距+'米')
 if(card.attacks?.length||val('攻击预设')){
  lines.fill(null,95,100)
  body(94,val('攻击预设'))
  for(const a of card.attacks||[]){
   const vars=attackVariables(a,v)
   const detail=metrics.map((_,i)=>{
    const items=a.parts.filter(p=>p.metric===i)
    const values=items.map(p=>calculate(String(p.formula),vars,true))
    const sum=values.every(Number.isFinite)?Math.floor(values.reduce((x,y)=>x+y,0)):'？'
    const expr=items.map((p,j)=>(p.source||p.formula)+'（'+(values[j]??'?')+'）').join('+')
    return (expr?expr+'=':'')+(a.mode==='法术攻击'&&!num('神秘学')&&!i?'未受训 · 自动失败':sum)
   })
   body(94,[a.title,'  攻击方式：'+(a.mode==='自定义'?a.custom:a.mode),'  攻击模式='+detail[0],'  攻击附加成功='+detail[1],'  伤害上限='+detail[2],
    '  攻击特殊属性：'+metrics.slice(3).map((m,i)=>m+detail[i+3]).join('，')+'，'+a.die+'加骰'+(a.origin?'（'+a.origin+'）':''),
    '  命中额外特效：'+(a.effect||'')].filter(Boolean).join('\n'))
  }
 }
 defenseKeys.forEach((k,i)=>equation(102+i,k))
 append(112,card.defenses.map(r=>(r.formula||'')+(r.type==='自定义'?r.name:r.type)+[r.source,r.note].filter(Boolean).map(s=>'（'+s+'）').join('')).join('，'))
 if(val('防御预设'))body(113,'原卡防御记录：\n'+val('防御预设'))
 lines[116]='生命值：上限'+capacity()
 health().forEach((n,i)=>lines[117+i]=lines[117+i].replace('0',n))
 lines[121]='意志力：'+(card.will??v.意志值)+'/'+v.意志值
 for(const p of card.pools){
  const max=calculate(p.formula,v)
  const name=p.name||p.kind
  if(isSpirit(p)){
   const {limit,dc,fatigue,cap}=spiritStats(p,v)
   body(122,`灵力池：${limit}（启动 DC 上限 ${dc}）\n灵感疲劳：${fatigue}/${cap}`)
  }else body(122,name+'：'+(p.current??'')+'/'+(max===Infinity?'∞':max??'')+(p.formula?'（'+p.formula+'）':''))
  body(138,name+'\n'+p.desc)
 }
 for(const [i,k] of Object.entries({124:'血统',126:'改造',128:'瞳术',130:'修真功法',132:'魔导书',134:'称号',136:'技艺',140:'施法者职能',144:'消耗品',146:'头盔',148:'护符',150:'腰带',152:'盔甲',154:'手套',156:'左戒指',158:'右戒指',160:'鞋袜',162:'概念武装',164:'手持物品',166:'无装备位',168:'负重物品',170:'储物空间',175:'当前任务奖励',189:'相关资料速查'}))body(i,val(k))
 body(136,val('心法')?'▓▓心法：\n'+val('心法'):'')
 if(val('轮回者能力')){lines[173]=val('轮回者能力');lines[174]=null}
 for(const s of card.skills)body(172,'▓▓'+(s.名称||'未命名能力')+'：\n'+Object.entries(s).filter(([k,x])=>k!=='名称'&&x).map(([k,x])=>k+'：'+x).join('\n'))
 body(181,val('购买与兑换记录'))
 sessions().forEach((stage,i)=>{
  body(181,'第 '+(i+1)+' 场预算：'+money(totals([stage])))
  const records=rows().filter(r=>r.stage===i)
  for(const [pos,entries] of [[183,records.filter(r=>!+r.经验||+r.点数||r.支线)],[185,records.filter(r=>+r.经验&&!+r.点数&&!r.支线)]]){
   if(entries.length)body(pos,'第 '+(i+1)+' 场\n'+entries.map(r=>[r.资源名称,r.支线||'—',r.点数||0,r.经验||0].join('\t')).join('\n'))
  }
 })
 lines[187]='▓▓▓▓钱包：'+money(wallet())
 body(189,val('公式关键词'))
 const xml=x=>String(x).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const para=(s,l)=>`<w:p>${l?`<w:pPr><w:pStyle w:val="Heading${l}"/></w:pPr>`:''}<w:r><w:t xml:space="preserve">${xml(s)}</w:t></w:r></w:p>`
 const table=text=>'<w:tbl><w:tblPr><w:tblBorders>'+['top','bottom','left','right','insideH','insideV'].map(b=>`<w:${b} w:val="single" w:sz="4" w:color="AFAFAF"/>`).join('')+'</w:tblBorders></w:tblPr><w:tblGrid>'+[4200,1500,1500,1440].map(n=>`<w:gridCol w:w="${n}"/>`).join('')+'</w:tblGrid>'+['兑换名称\t花费支线\t花费分数\t花费经验',...text].map(row=>'<w:tr>'+row.split('\t').map(s=>'<w:tc>'+para(s)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>'
 let bodyXml=''
 lines.forEach((line,i)=>{
  if(line===null)return
  const level=levels.get(i)||(i>=144&&i<=170&&line?2:whiteCard[i].startsWith('▓▓▓▓')?1:whiteCard[i].startsWith('▓▓')?2:0)
  const cells=[]
  for(const [j,s] of line.split(/\r\n?|\n/).entries()){
   if((i===183||i===185)&&s.includes('\t')){cells.push(s);continue}
   if(cells.length)bodyXml+=table(cells.splice(0))
   bodyXml+=para(s,!j?level:i===172&&s.startsWith('▓▓')?2:0)
  }
  if(cells.length)bodyXml+=table(cells)
 })
 return wordPackage(bodyXml)
}
function wordPackage(content){
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
 const link=(type,path)=>`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel+type}" Target="${path}"/></Relationships>`
 const style=(level,size)=>`<w:style w:type="paragraph" w:styleId="${level?'Heading'+level:'Normal'}" ${level?'':'w:default="1"'}><w:name w:val="${level?'heading '+level:'Normal'}"/>${level?'<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>':''}<w:qFormat/><w:pPr>${level?'<w:keepNext/><w:keepLines/>':''}<w:spacing w:before="${level?80:0}" w:after="0" w:line="240" w:lineRule="auto"/>${level?'<w:outlineLvl w:val="'+(level-1)+'"/>':''}</w:pPr><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体"/>${level?'<w:b/>':''}<w:sz w:val="${size}"/></w:rPr></w:style>`
 return wordZip({
 '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
 '_rels/.rels':link('officeDocument','word/document.xml'),
 'word/_rels/document.xml.rels':link('styles','styles.xml'),
 'word/styles.xml':`<w:styles xmlns:w="${ns}">${style(0,21)+style(1,28)+style(2,24)}</w:styles>`,
 'word/document.xml':`<w:document xmlns:w="${ns}"><w:body>${content}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1800" w:bottom="1440" w:left="1800" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`
 })
}
// ZIP store mode keeps the download independent of network and server APIs.
function wordZip(files){
 const enc=new TextEncoder(),local=[],central=[]
 const le=(n,len=4)=>Array.from({length:len},(_,i)=>n>>>(8*i)&255)
 let offset=0
 for(const [name,text] of Object.entries(files)){
  const path=enc.encode(name),bytes=enc.encode(text)
  let crc=-1
  for(const byte of bytes){
   crc^=byte
   for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  const info=[20,0,0,0,0,0,0,0,33,0,...le(~crc),...le(bytes.length),...le(bytes.length),...le(path.length,2),0,0]
  const head=new Uint8Array([80,75,3,4,...info,...path])
  local.push(head,bytes)
  central.push(new Uint8Array([80,75,1,2,20,0,...info,...Array(10).fill(0),...le(offset),...path]))
  offset+=head.length+bytes.length
 }
 const count=le(central.length,2)
 const end=new Uint8Array([80,75,5,6,0,0,0,0,...count,...count,...le(central.reduce((n,a)=>n+a.length,0)),...le(offset),0,0])
 return new Blob([...local,...central,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}
$('#wordExport').onclick=()=>{
 try{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(wordCard())
  link.download=String(val('姓名')||'无限白卡').replace(/[\\/:*?"<>|]/g,'_')+'.docx'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }catch(error){console.error(error);alert('Word 导出失败：'+error.message)}
}
