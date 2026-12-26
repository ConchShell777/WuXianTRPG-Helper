// File handles stay in memory and are never shared between characters.
const cardFiles=new WeakMap()
$('#saveFile').onclick=async e=>{
 const btn=e.currentTarget,selected=card
 if(window.TrpgAndroid||!window.showSaveFilePicker){$('#backup').click();return}
 const filename=String(val('姓名')||'人物卡').replace(/[\\/:*?"<>|]/g,'_')+'.json'
 btn.disabled=true
 try{
  let file=cardFiles.get(selected)
  if(!file)file=await window.showSaveFilePicker({suggestedName:filename,types:[{description:'人物卡 JSON',accept:{'application/json':['.json']}}]})
  const stream=await file.createWritable()
  await stream.write(JSON.stringify(selected,null,2))
  await stream.close()
  cardFiles.set(selected,file)
  if(selected===card)$('#status').textContent='已写入 '+file.name
 }catch(error){
  if(error.name!=='AbortError'){
   cardFiles.delete(selected)
   if(selected===card&&confirm('未能写入文件。是否改为下载一份 JSON 备份？'))$('#backup').click()
  }
 }finally{btn.disabled=false}
}

const shelf=$('#sharedShelf'),readingPane=$('#savedReading')
const copyResource=document.createElement('button')
copyResource.textContent='复制原文'
readingPane.querySelector('.favHead').insertBefore(copyResource,readingPane.querySelector('form'))
copyResource.onclick=async()=>{
 const area=readingPane.querySelector('.favText')
 const text=[...area.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('')
 if(!text||text.startsWith('正在读取')||text.startsWith('未能读取'))return
 try{
  await navigator.clipboard.writeText(text)
  copyResource.textContent='已复制'
 }catch{
  const range=document.createRange()
  range.selectNodeContents(area.lastChild)
  getSelection().removeAllRanges();getSelection().addRange(range)
  copyResource.textContent='已选中，请复制'
 }
 setTimeout(()=>copyResource.textContent='复制原文',1500)
}
shelf.addEventListener('close',()=>readingPane.close())
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!document.querySelector('dialog:modal')){
  if(readingPane.open)readingPane.close()
  else if(shelf.open)shelf.close()
 }
})
