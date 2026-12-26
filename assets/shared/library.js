const builtinBooks = [{id:'rm28',name:'RM2.8',total:1836},{id:'rm31',name:'RM3.1 热更版',total:1926}];
const defaultBookId = 'rm31';
let activeBook = defaultBookId;
const favKey = () => activeBook === 'rm28' ? 'trpg_favorites' : 'trpg_favorites_'+activeBook;
function selectBook(id) {
  if(phone.matches)return chooseReading(id)
  localStorage.setItem('trpg_book',id);
  location.reload();
}
async function startLibrary() {
  let books = builtinBooks;
  try {
    const extra = await (await fetch('/library')).json();
    books = [builtinBooks[0], ...extra];
  } catch {
    document.querySelector('#importBtn').disabled = true;
    document.querySelector('#bookStatus').textContent = '请使用新版 TRPG典籍检索.exe 启动以导入 CHM。';
  }
  const current = books.find(b=>b.id===(selected||localStorage.getItem('trpg_book')))
    || books.find(b=>b.id===defaultBookId) || books[0];
  activeBook = current.id;
  document.querySelector('#bookName').textContent = current.name;
  for (const book of books) {
    const btn = document.createElement('button');
    btn.className = 'tree-btn';
    btn.disabled = !phone.matches && book === current;
    btn.textContent = (btn.disabled?'✓ 当前 · ':'') + book.name + '　' + book.total + ' 条';
    btn.onclick = ()=>selectBook(book.id);
    document.querySelector('#bookList').append(btn);
  }
  if(libraryHome(books,current))return;
  if(activeBook==='rm28') return autoLoadIndex();
  try {
    const base = 'books/'+activeBook+'/';
    const data = await (await fetch(base+'index.json')).json();
    data.files.forEach(f=>f.path=base+f.path.split('/').map(encodeURIComponent).join('/'));
    initIndexFromData(data);
  } catch(e) { console.error(e); showLoadError(); }
}
document.querySelector('#chmFile').onchange = async function(){
  const file = this.files[0];
  if(!file) return;
  this.value = '';
  const status = document.querySelector('#bookStatus');
  const button = document.querySelector('#importBtn');
  button.disabled = true;
  status.textContent = '正在解压并建立全文索引，请稍候…';
  try {
    if(!/\.chm$/i.test(file.name)||file.size>256*1024**2) throw Error('请选择 256 MB 以内的 CHM 文件');
    const response = await fetch('/import',{method:'POST',headers:{'X-Book':encodeURIComponent(file.name.slice(0,-4))},body:file});
    const book = await response.json();
    if(!response.ok) throw Error(book.error);
    selectBook(book.id);
  } catch(e) { status.textContent = '导入失败 · '+e.message; }
  finally { button.disabled = false; }
};

