import hashlib, json, os, re, subprocess, tempfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote
from generate_index import extract_full_content

class Contents(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parents = []
        self.item = {}
        self.pages = {}

    def handle_starttag(self, tag, attrs):
        if tag == 'ul':
            self.parents.append(self.item.get('name', ''))
        elif tag == 'object':
            self.item = {}
        elif tag == 'param':
            a = dict(attrs)
            self.item[a.get('name','').lower()] = a.get('value','')

    def handle_endtag(self, tag):
        if tag == 'ul' and self.parents:
            self.parents.pop()
        if tag == 'object' and 'local' in self.item:
            key = unquote(self.item['local'].split('#')[0]).replace('\\','/').lstrip('./').lower()
            group = '/'.join(p.replace('/','／') for p in self.parents if p)
            self.pages.setdefault(key,(group or '首页',self.item.get('name')))

def build(folder, name, digest):
    toc = Contents()
    for file in folder.rglob('*.hhc'):
        raw = file.read_bytes()
        try:
            toc.feed(raw.decode('utf-8-sig'))
        except UnicodeDecodeError:
            toc.feed(raw.decode('gb18030','replace'))
        break
    pages = {p.relative_to(folder).as_posix().lower():p for p in folder.rglob('*')
             if p.suffix.lower() in ('.htm','.html') and p.is_file()}
    files = []
    for key in dict.fromkeys([*toc.pages,*pages]):
        if key not in pages:
            continue
        p = pages[key]
        title, content = extract_full_content(p, None)
        if not content:
            continue
        group,label = toc.pages.get(key,(str(Path(key).parent) if '/' in key else '其他',''))
        files.append(dict(title=label or title, path=p.relative_to(folder).as_posix(),
                          dir=group,content=content,size=len(content)))
    if not files:
        raise ValueError('没有找到可检索的网页')
    meta = dict(id=folder.name,name=name,total=len(files),digest=digest)
    for filename,data in [('index.json',dict(total=len(files),files=files)),('book.json',meta)]:
        (folder/filename).write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
    return meta

def library():
    return [json.loads(p.read_text(encoding='utf8')) for p in sorted(Path('books').glob('*/book.json'))]

def install(raw,name):
    if not raw.startswith(b'ITSF'):
        raise ValueError('请选择有效的 CHM 文件')
    digest = hashlib.sha256(raw).hexdigest()
    for book in library():
        if book['digest'] == digest:
            return book
    root = Path('books').resolve()
    root.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=root) as temp:
        source = Path(temp)/'source.chm'
        source.write_bytes(raw)
        folder = Path(temp)/digest[:20]
        folder.mkdir()
        seven = next((p for p in [Path('C:/Program Files/7-Zip/7z.exe'),
                     Path('C:/Program Files/NVIDIA Corporation/NVIDIA app/7z.exe')] if p.exists()),None)
        cmd = [seven,'x','-tChm',source,'-o'+str(folder),'-y'] if seven else [
            Path(os.environ['SystemRoot'])/'hh.exe','-decompile',folder,source]
        subprocess.run(cmd,timeout=120,check=True,stdout=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW)
        meta = build(folder,name,digest)
        folder.rename(root/folder.name)
        return meta
