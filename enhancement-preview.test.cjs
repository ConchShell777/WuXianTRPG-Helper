const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const p=await browser.newPage();
 p.on('requestfailed',r=>{if(r.url().includes('character-'))errors.push(r.url()+r.failure().errorText)});
 const errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 if(process.env.TEST_URL){
  for(const name of ['atlas.html','character.html','search.html']){
   await p.goto(new URL(name,process.env.TEST_URL).href,{waitUntil:'domcontentloaded'});
   await p.locator('header a[href="enhancements.html"]').click({timeout:5000});
   await p.waitForURL('**/enhancements.html');
   assert.equal(await p.innerText('#count'),'1014 项')
  }
 }
 await p.goto(process.env.TEST_URL||require('url').pathToFileURL(require('path').resolve('enhancements.html')).href)
 assert.deepEqual(errors,[]);
 const click=name=>p.getByRole('button',{name,exact:true}).click({timeout:3000});
 const q=v=>p.fill('#q',v);
 const count=async n=>assert.equal(await p.locator('article').count(),n);
 const visibleRanks=async (...expected)=>assert.deepEqual(await p.locator('.stage:visible strong').allTextContents(),expected);
 assert.deepEqual(await p.evaluate(()=>cards.flatMap(c=>stages(c).filter(n=>
   !n.effects.length||(n.hasDrawback&&!n.drawbacks.length)||
   n.effects.some(t=>!tones[t]||!c.effects.includes(t))||
   n.drawbacks.some(t=>!c.drawbacks.includes(t))
 ).map(n=>n.id))),[]);
 assert.equal(await p.innerText('#results > .resultBar #count'),'1014 项');
 for(const [group,name] of [['东方','真气'],['西方','魔力'],['东西方通用','妖力'],['特殊能量池','启示']]){
  await p.selectOption('#poolGroup',group);await p.selectOption('#pool',name);
  assert(await p.locator('article').count()>0);
  assert((await p.locator('.stage:visible').first().innerText()).includes(name+' · '+group))
 }
 await p.selectOption('#poolGroup','专属能量池');await click('重置');
 assert(await p.locator('#pool').isVisible());
 assert.equal((await p.locator('#pool').boundingBox()).y,(await p.locator('#poolGroup').boundingBox()).y);
 for(const id of ['form','conversion','skills']){
  await p.locator('#'+id+' input').nth(1).check({timeout:3000});
  assert.notEqual(await p.innerText('#count'),'1014 项');await click('重置');
  assert.equal(await p.innerText('#count'),'1014 项')
 }
 const grid=await p.evaluate(()=>['aside','#results','#pane'].map(s=>document.querySelector(s).getBoundingClientRect().x));
 assert(grid[0]<grid[1]&&grid[1]<grid[2]);
 await p.locator('article h2').nth(1).click();
 assert.equal(await p.innerText('#sourceTitle'),(await p.locator('article h2').nth(1).innerText())+' · RM3.1');
 const grip=await p.locator('.grip').first().boundingBox();
 await p.mouse.move(grip.x+3,grip.y+40);await p.mouse.down();await p.mouse.move(grip.x+30,grip.y+40);await p.mouse.up();
 assert((await p.locator('#results').boundingBox()).x>grid[1]);
 await q('美食勇士');await click('力量');await count(1);
 const visible=async()=> (await p.locator('.stage:visible').allInnerTexts()).join(' ');
 assert.match(await visible(),/面包骑士分支.*力量\+2/);
 assert.match(await visible(),/肉饼斗士分支/);
 assert.doesNotMatch(await visible(),/番茄术士|生菜投手|芝士牧师/);
 await p.locator('#effects [data-tag="'+encodeURIComponent('飞行')+'"]').click({timeout:3000});
 await count(0);assert.equal(await p.innerText('#count'),'0 项');await click('力量');await visibleRanks('C');assert.equal(await p.innerText('#count'),'1 项');
 assert.match(await visible(),/乘风翱翔/);assert.match(await p.innerText('h2'),/生菜投手/);
 await click('本级原文');assert.match(await p.innerText('#bookText mark'),/乘风翱翔/);
 assert(await p.locator('#pane').isVisible());await visibleRanks('C');
 await click('完整原文');assert.match(await p.innerText('#bookText'),/芝士牧师/);await p.keyboard.press('Escape');
 await click('重置');await q('美食勇士');await click('决心');
 assert.match(await visible(),/决心\+8/);
 await click('D');await count(0);await click('S');await count(1);
 await click('重置');await q('青草试炼');await click('力量');
 assert.match(await visible(),/熊之厚重/);assert.doesNotMatch(await visible(),/猫之轻灵/);
 await click('重置');
 await q('复仇派系');assert.equal(await p.locator('#pool option[value="源能"]').count(),0);
 await p.selectOption('#poolGroup','专属能量池');await count(1);
 await p.selectOption('#poolGroup','东方');await count(0);
 await p.selectOption('#poolGroup','');await p.selectOption('#pool','专属能量池');await count(1);
 await p.check('#skills input[value=yes]');await count(1);await p.selectOption('#pool','魔力');await count(0);
 await click('重置');await q('复仇派系');await count(1);await visibleRanks('D','C');
 assert.equal(await p.locator('[data-group="costs"]').filter({hasText:'吾主在此'}).count(),0);
 assert.equal(await p.locator('article [data-group="costs"]').filter({hasText:'信仰限制'}).count(),1);
 assert.equal(await p.locator('[data-group="effects"]').filter({hasText:'灵魂道标'}).count(),0);
 await p.check('#deep');await q('灵魂道标');await visibleRanks('C','B');
 await q('复仇派系');await p.uncheck('#deep');
 await click('B');await click('S');await visibleRanks('B','S');
 await p.locator('article [data-group="effects"]').filter({hasText:'真实视觉'}).click({timeout:3000});
 await visibleRanks('S');await click('S');await count(0);
 await click('B');await visibleRanks('S');
 await click('重置');
 await click('血统');await q('杂兽种');await click('力量');await count(1);
 await click('敏捷');await count(0);await click('力量');await count(1);await click('风度');await count(1);
 await click('重置');await click('血统');await q('影流之镰');
 await p.selectOption('#race','非人类');await count(1);assert.match(await p.textContent('article > :first-child'),/暗裔化身/);
 await q('净眼者');await click('智力');await count(0);
 await p.selectOption('#race','人类');await count(1);
 await click('重置');await q('超高校级');assert.equal(await p.textContent('#count'),'44 项');
 await click('加载更多');await count(44);await q('超高校级的希望');await count(0);
 await q('青草试炼');await click('力量');assert.match(await p.textContent('h2'),/熊学派/);
 await click('敏捷');await count(0);await click('重置');
 await q('战姬绝唱');await click('力量');await count(1);await p.uncheck('#cond');await count(0);
 await click('重置');await q('死神之眼');assert.match(await p.textContent('article'),/D\+600（默认）/);
 await q('预知眼');assert.match(await p.textContent('article'),/C\+1200（默认）/);
 await q('死神改造');assert.match(await p.textContent('article'),/S\+8000（默认）/);
 await q('太空野狼');assert.match(await p.textContent('article'),/C\+2000/);
 await q('先天道胎');await click('力量');await count(0);await click('重置');
 await q('精金虎骨');await count(1);
 const summary=await p.innerText('article .synopsis');assert(summary.trim());
 await p.locator('article [data-group="effects"]').filter({hasText:'硬度提升'}).click({timeout:3000});
 await count(1);assert.match(await p.innerText('#active'),/硬度提升/);
 await p.locator('article [data-group="costs"]').filter({hasText:'禁止洗点'}).click({timeout:3000});
 await count(0);
 await p.locator('#costMode').evaluate(el=>el.closest('details').open=true);
 await p.selectOption('#costMode','include');await count(1);
 await p.check('#deep');await q(summary);await count(1);
 await click('重置');assert.equal(await p.innerText('#active'),'');
 await p.setViewportSize({width:390,height:844});await q('血族');await p.click('#filters');await click('敏捷');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.click('#filters');await p.locator('article h2').first().click({timeout:3000});
 assert(await p.locator('#reader').isVisible());await click('关闭');assert(await p.locator('#reader').isHidden());
 assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
