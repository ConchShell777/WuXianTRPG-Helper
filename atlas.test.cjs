const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(req.url.slice(1).split('?')[0]);
 if(!/^(enhancements\.html|enhancement-data\.js|favorites\.(css|js)|book\.svg|abilities\.(html|js)|audit-(titles|schools|arts)\.js|ability-(split|tags|traits)\.js|atlas\.(html|css|js)|assess\.js|terms\.js|books\/rm31\/(atlas|abilities|index)\.json)$/.test(name)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'svg':'image/svg+xml','css':'text/css','js':'text/javascript','html':'text/html','json':'application/json'})[name.split('.').pop()]+';charset=utf-8');fs.createReadStream(name).pipe(res)
});
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
 browser=await chromium.launch({channel:'msedge',headless:true});
 const p=await browser.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(4500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 await p.goto('http://127.0.0.1:'+server.address().port+'/atlas.html');
 const wait=s=>p.waitForSelector(s),click=s=>p.locator(s).first().click();
 const search=async q=>{await p.fill('#q',q);await p.waitForTimeout(420)};
 await wait('.card');console.log(await p.textContent('#count'));assert.equal(await p.textContent('#count'),'1648 件');
 const weapons=await p.evaluate(()=>items.filter(b=>b.categoryHint==='武器').map(b=>[b.name,b.fields['分类']?.[0],b.facets[5].join('/')]));
 for(const [name,type,attr] of weapons){
  if(/^(手枪|步枪|机枪|冲锋枪|散弹枪|霰弹枪|喷射器|弩|长弓|弓)($|（)/.test(type)&&!['十字军','狩猎弩炮'].includes(name))assert.equal(attr,'敏捷',name);
  if(type==='炮'&&!name.startsWith('TAC-462'))assert.equal(attr,'智力',name);
 }
 for(const [name,expected] of Object.entries({'十字军':'敏捷/智力','狩猎弩炮':'力量/敏捷','超级霰弹枪':'敏捷','六道轮回':'敏捷','垃圾喷射炮':'智力','铁血飞盘':'力量/敏捷','圆月旋刃':'力量','特制纸牌':'敏捷','哨箭':'决心','TAC-462':'敏捷/智力'})){
  assert.equal(weapons.find(w=>w[0].startsWith(name))?.[2],expected,name);
 }
 if(process.env.ATLAS_SHOT)await p.screenshot({path:process.env.ATLAS_SHOT});
 assert.equal(await p.locator('#hero option').count(),1);
 await p.evaluate(()=>localStorage.setItem('trpg.characters.v1',JSON.stringify({cards:[{fields:{姓名:'测试',力量基础:2,力量增强:1,力量基因锁:4,枪械:2}}]})));
 await p.reload();await wait('.card');await click('#fitPanel summary');await p.selectOption('#hero','0');
 await search('小型左轮手枪');assert((await p.textContent('#reader .fit')).includes('力量 3 / 3'));
 await search('大型左轮手枪');assert.equal(await p.getAttribute('#reader .fit','data-state'),'数值不足');
 await p.selectOption('#fitMode','possible');await wait('.empty');
 assert.deepEqual(await p.evaluate(()=>['需求枪械技能3','需求力量3，枪械专业：弩','力量5或敏捷4'].map(x=>assess(['前提：'+x],hero).state)),['数值不足','需核对','需核对']);
 await click('#reset');await click('#fitPanel summary');
 await p.fill('#maxVolume','2');await p.fill('#minDamage','3');
 assert(await p.evaluate(()=>found.length>0&&found.every(b=>b.values[2]!=null&&b.values[2]<=2&&b.values[3]>=3)));
 await click('#reset');
 await click('summary[data-g="2"]');await p.fill('[data-term="2"]','拳套');await click('aside [data-v="拳套"]');
 await click('.name');const before=await p.textContent('#count');
 await click('#reader [data-act="edit"]');await p.fill('#types','测试类型');await click('#edform .primary');
 assert.equal(await p.textContent('#reader h1'),'手指虎');assert.equal(await p.textContent('#count'),before);
 assert((await p.textContent('.selected .meta')).includes('测试类型'));
 await click('[data-mode="0"]');await click('[data-sort="1"]');assert.equal(await p.textContent('#reader h1'),'手指虎');
 await click('aside [data-v="无支线"]');assert(!(await p.locator('.name').allTextContents()).includes('手指虎'));
 await click('#reset');await click('[data-mode="1"]');await click('#reader [data-act="edit"]');await click('#restore');
 await click('[data-cat="1"]');await click('aside [data-v="D"]');await click('[data-sort="3"]');
 console.log('weapons',await p.textContent('#count'));await click('#reset');
 await click('#negative');await click('aside [data-v="D"]');assert.equal(await p.textContent('#count'),'1273 件');await click('#reset');
 await click('#reader [data-jump="1"]');assert.equal(await p.textContent('#reader h1'),'铁爪');
 await click('summary[data-g="4"]');await p.fill('[data-term="4"]','飞行');await click('aside [data-v="飞行"]');assert((await p.locator('#list .tag').allTextContents()).includes('飞行'));await click('#reset');
 await search('蛛行药水');await click('.name');await click('#reader .rule-term');await wait('dialog.term-popup');await p.keyboard.press('Escape');
 await click('#reader .actions a');await wait('.sourceBox .target');assert((await p.textContent('.target')).includes('蛛行药水'));await p.keyboard.press('Escape');
 await p.fill('#budget','99');await wait('.empty');await p.fill('#budget','100');await wait('.name');await p.fill('#budget','');
 await click('#reader [data-act="star"]');await click('#reader [data-act="edit"]');
 await p.fill('#summary','测试编辑');await click('#edform .primary');await p.reload();await wait('.card');
 await p.selectOption('#status',{label:'我的收藏'});assert.equal(await p.textContent('#count'),'1 件');assert.equal(await p.textContent('.card .preview'),'测试编辑');
 await click('#reader [data-act="folders"]');
 for(const name of ['备用','探索']){await p.fill('#folderName',name);await click('#newFolder button')}
 await click('#folders .primary');await p.reload();await wait('.card');
 assert.equal(await p.inputValue('#hero'),'');
 await p.selectOption('#status','loose');await wait('.empty');
 for(const name of ['备用','探索']){await p.selectOption('#status','group:'+name);assert.equal(await p.textContent('.name'),'蛛行药水')}
 await click('#reader [data-act="folders"]');await click('[data-folder="0"]');
 await click('#folders .primary');await click('#favOpen');p.once('dialog',d=>d.accept());await click('[data-remove="1"]');await click('#sharedShelf .primary');
 await p.selectOption('#status','loose');await wait('.card');assert.equal(await p.textContent('.name'),'蛛行药水');
 await click('#reader [data-act="edit"]');await click('#restore');
 await click('[data-mode="2"]');await click('.full [data-act="ignore"]');await click('#toast button');await wait('.full');
 await click('[data-mode="0"]');await click('#reset');await click('[data-step="1"]');
 await p.setViewportSize({width:390,height:844});await click('#filtersBtn');await click('#done');await click('.name');await wait('.reading');await click('.back');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.setViewportSize({width:1440,height:900});await click('a[href="abilities.html"]');
 await p.waitForSelector('.hit',{timeout:20000});
 assert(await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/abilities.json'))&&!performance.getEntriesByType('resource').some(e=>e.name.endsWith('/index.json'))));
 const reviewed=await p.evaluate(()=>{
  const parts=t=>pages.find(x=>x.title===t).parts;
  return [parts('友情破颜拳').map(a=>a.price),parts('太极拳').slice(0,4).map(a=>a.price),
   parts('玲珑骰').filter(a=>a.source==='随技艺获得').length,
   parts('驱魔人').find(a=>a.name==='圣经').price,
   parts('结界师').filter(a=>a.name==='式神').length,
   parts('源石技艺').find(a=>a.name==='粗糙的源石法杖').price,
   parts('以太操纵者：总纲').length>0,pages.filter(p=>p.notice).length,
   results.some(p=>p.title==='乐子能力组'||p.hits.some(a=>['少林七十二艺','辟邪剑谱'].includes(a.name)))];
 });
 assert.deepEqual(reviewed,[['500','D+1000','D+1500','C+2000','C+2500','B+3000','B+4000','A+5000','A+6000'],['D+500','C+1000','B+3000','A+5000'],6,'D+1000',1,'100点 + 任意非溶液源石',true,3,false]);
 assert(await p.evaluate(()=>!$('includeExtras').checked&&!results.some(p=>p.hits.some(a=>a.extra))));
 assert.deepEqual(await p.evaluate(()=>cats),['全部','称号','流派','技艺']);
 assert.equal(await p.textContent('.card .name'),'拔刀师');
 const exampleHits=()=>p.evaluate(()=>[['符咒术','丹砂-黄'],['疯狂的子弹','冲锋'],['六脉神剑','六脉神剑之少商剑'],['武僧技能树','']].map(([name,skill])=>results.some(p=>p.title===name&&p.hits.some(a=>a.name.includes(skill)))));
 assert.deepEqual(await exampleHits(),[false,false,true,false]);
 const switchAligned=()=>p.evaluate(()=>{
  const box=$('includeExtras').getBoundingClientRect(),state=$('extraState').getBoundingClientRect();
  return box.width===34&&Math.abs(box.top+box.height/2-state.top-state.height/2)<2
 });
 assert(await switchAligned());
 await click('[data-mode="3"]');
 assert(!(await p.locator('.card .original').first().textContent()).includes('表里一体'));
 await click('[data-mode="1"]');
 await click('#includeExtras');
 assert.deepEqual(await exampleHits(),[true,true,true,true]);
 assert(await p.evaluate(()=>pages.every(p=>p.parts.every(a=>!a.extra||a.hiddenResult||a.costText))));
 assert(await p.evaluate(()=>results.every(p=>/^资源部分\/(称号|流派|技艺)(\/|$)/.test(p.dir))));
 await search('拔刀术');
 assert.equal(await p.evaluate(()=>results.find(p=>p.title==='拔刀师').hits[0].costText),'称号 D+1000 ＋ 技能 D+500');
 assert.deepEqual(await p.evaluate(()=>['拔刀术大成','剑切','刀鞘','居合'].map(n=>pages.find(p=>p.title==='拔刀师').parts.find(a=>a.name===n).costText)),['称号 D+1000 ＋ 前置·拔刀术 D+500 ＋ 技能 D+500','称号 CD+3000 ＋ 前置·拔刀术 D+500 ＋ 技能 C+1000','称号 D+1000 ＋ 物品 10','称号 D+1000 · 无需另购']);
 await search('');
 await click('[data-pick="3:XP"]');
 assert.deepEqual(await p.evaluate(()=>['猎人','枪械充能术'].map(t=>results.find(p=>p.title===t).hits.map(a=>a.price))),[['2XP','4XP','6XP','8XP','10XP'],['2XP','4XP','6XP','8XP']]);
 await click('#reset');await search('吕布能力组');await p.getByRole('button',{name:'吕布能力组',exact:true}).first().click();await wait('#reader .fitInfo');await click('#reset');
 const check=await p.evaluate(()=>{
  const parts=t=>pages.find(x=>x.title===t).parts;
  return [parts('半分虚幻的庭师').filter(x=>['白楼剑','楼观剑'].includes(x.name)).map(x=>x.price),
   parts('太阳骑士').find(x=>x.name==='核能').source,
   parts('FLAG').filter(x=>x.kind==='choice'&&x.price==='D+1000').length,
   parts('牧师专长').filter(x=>x.price==='10XP'&&x.tags.能力类型.includes('专长')).length,
   pages.find(x=>x.title==='死灵法师').hits.some(x=>x.name==='造物'),
   parts('青莲剑歌').filter(x=>x.name==='剑气莲花').map(x=>x.text.includes('青莲感应'))]
 });
 assert.deepEqual(check,[['D+1000','D+1000','CD+2000','CD+2000','BC+4000','BC+4000'],'资源附带 · 称号入门价',18,9,false,[true]]);
 assert.deepEqual(await p.evaluate(()=>pages.find(x=>x.title==='嗑药士兵').parts.slice(1,6).map(x=>x.price)),['D+1000','C+2000','B+4000','A+8000','D+2000']);
 assert.deepEqual(await p.evaluate(()=>['天位力量','通感','三剑三刀','药王经'].map(t=>pages.find(x=>x.title===t).parts[0].price)),['B+5000+10XP','D+2000','C+2000','500']);
 assert.deepEqual(await p.evaluate(()=>['拔刀师','八卦掌','拔枪术'].map(t=>pages.find(x=>x.title===t).parts[0].price)),['D+1000','C+2000','500']);
 assert.deepEqual(await p.evaluate(()=>{
  const file={title:'测试',content:'AA级：测试\nD级技能树\n招式\n价格：D+300'};
  const parts=splitAbilities(file);priceParts(file,parts,'称号');
  return parts.map(x=>x.price)
 }),['AA+12000','D+500','D+300']);
 console.log(await p.textContent('#count'),await p.evaluate(()=>cats.slice(1).map(t=>[t,pages.filter(p=>p.type===t).length])));
 assert(await p.evaluate(()=>pages.length===638&&pages.every(x=>x.parts.map(a=>a.text).join('')===x.content)));
 assert.deepEqual((await p.locator('#facets > details').evaluateAll(ds=>ds.slice(0,4).map(d=>d.dataset.group))),['3','8','9','1']);
 assert.equal(await p.locator('.matrix button').count(),9);
 assert.equal(await p.locator('[data-group="9"] [data-group="10"]:not([open])').count(),1);
 await click('[data-group="6"] > summary');await click('[data-pick="6:伤害吸收"]');
 assert(await p.evaluate(()=>results.length&&results.every(x=>x.hits.every(a=>a.tags.免疫对象.includes('伤害吸收')&&!a.tags.防护程度.includes('伤害吸收')))));
 await click('[data-group="6"] [data-group="7"] summary');await click('#reset');
 await click('[data-group="0"] summary');await click('[data-pick="0:侦查与搜索"]');assert(await p.evaluate(()=>results.length&&results.every(x=>x.hits.every(a=>a.tags.辅助功能.includes('侦查与搜索')))));
 await click('.hit');assert(await p.evaluate(()=>document.querySelector('#reader .original').textContent===chosen.parent.content));
 await click('#reset');await search('八卦掌');await click('[data-mode="2"]');await click('.hit');
 await click('[data-star*="#"] + button');await p.fill('#folderName','测试组');await click('#newFolder button');await click('#folders .primary');await p.selectOption('#status','folder:测试组');await wait('.hit');
 await p.setViewportSize({width:390,height:844});await click('.hit');await wait('.reading');await click('.back');
 assert(await switchAligned());await click('.extraSwitch');assert(await p.isChecked('#includeExtras'));
 await p.setViewportSize({width:1440,height:900});
 await click('#reset');await click('#reader [data-edit]');await p.fill('#note','技法索引编辑测试');await click('#editForm .primary');
 await p.reload();await wait('.hit');await search('技法索引编辑测试');await wait('.hit');
 assert.equal(await p.evaluate(()=>chosen.note),'技法索引编辑测试');
 await p.selectOption('#status','folder:测试组');await click('#reset');
 await click('#favOpen');await click('#sharedShelf [data-priority="0"]');await click('#sharedShelf .primary');
 await click('#reader .top [data-act="star"]');
 await p.goto(new URL('/enhancements.html',p.url()).href);
 await click('#originFav [data-act="star"]');
 assert.equal(await p.locator('#list .favPair button').first().textContent(),'★');
 await click('#favOpen');
 const priority=p.locator('#savedGroups .favGroup').first();
 assert.equal(await priority.locator('.favRow').count(),2);
 await click('#sharedShelf .primary');
 await p.goto(new URL('/atlas.html',p.url()).href);await wait('.card');await click('.card [data-act="star"]');
 await click('#favOpen');assert.equal(await priority.locator('.favRow').count(),3);
 for(const type of ['本源','技法','物品']){
  await priority.locator('[data-read]').filter({hasText:type}).first().click();
  await p.waitForFunction(()=>document.querySelector('.favText').textContent.length>10);
  assert(!(await p.innerText('.favText')).includes('未能读取'));
  await click('#savedReading .primary')
 }
 await click('#sharedShelf .primary');
 await p.goto(new URL('/abilities.html',p.url()).href);await wait('.hit');await click('#reset');
 const snapshot=()=>p.evaluate(()=>pages.map(p=>[p.path,p.parts.length,p.hits.length]));
 const indexed=await snapshot();
 await p.route('**/books/rm31/abilities.json',route=>route.fulfill({json:{version:0}}));
 await p.reload();await p.waitForSelector('.hit',{timeout:20000});
 assert.deepEqual(await snapshot(),indexed);
 assert.equal(await p.evaluate(()=>chosen.note),'技法索引编辑测试');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);console.log('PASS')
 }catch(e){process.exitCode=1;console.error(e.message)}
 finally{await browser?.close();server.close()}
})
