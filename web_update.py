"""Update only bundled web resources, pinned to a single GitHub commit."""
import base64
import shutil
import hashlib
import json
import os
import re
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

REPO = 'ConchShell777/WuXianTRPG-Helper'
API = 'https://api.github.com/repos/' + REPO
PAGES = {'search.html','atlas.html','enhancements.html','abilities.html','arcana.html','character.html','index.json'}


def fetch(url, limit):
    req = urllib.request.Request(url, headers={'User-Agent':'WuXianTRPG-Helper','Cache-Control':'no-cache'})
    with urllib.request.urlopen(req, timeout=35) as response:
        if not response.url.startswith('https://'):
            raise ValueError('下载地址异常')
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError('下载文件超过大小限制')
    return data


def allowed(name):
    if any(not part or part.startswith('.') or part.endswith(('.', ' ')) or
           re.search(r'[\\:\x00-\x1f]',part) or getattr(os.path,'isreserved',lambda p: False)(part)
           for part in name.split('/')):
        return False
    return (name in PAGES or
            name.startswith('assets/') and name.endswith(('.js','.css','.svg','.png','.woff2')) or
            name.startswith(('htm/','books/rm31/')) and name.endswith(('.htm','.png','.gif','.jpg','.css')) or
            name in {'books/rm31/'+x+'.json' for x in ('index','atlas','abilities','arcana','enhancements','book')})


def blob(data):
    return hashlib.sha1(b'blob %d\0'%len(data)+data).hexdigest()


def update(root):
    root = root.resolve()
    tree = json.loads(fetch(API+'/git/trees/main?recursive=1', 8000000))
    revision = tree['sha']
    if tree['truncated'] or not re.fullmatch('[0-9a-f]{40}',revision):
        raise ValueError('版本清单不完整')
    files = {x['path']:x for x in tree['tree'] if x['mode']=='100644' and allowed(x['path'])}
    if not PAGES.issubset(files) or len({x.casefold() for x in files})!=len(files):
        raise ValueError('版本清单异常')
    todo = []
    for name,x in files.items():
        path = root/name
        if path.resolve()!=path or not path.resolve().is_relative_to(root):
            raise ValueError('更新路径异常')
        if path.is_file():
            data=path.read_bytes()
            if blob(data)==x['sha'] or blob(data.replace(b'\r\n',b'\n'))==x['sha']:
                continue
        todo.append(name)
    if sum(files[n]['size'] for n in todo)>256*1024**2:
        raise ValueError('更新量过大，请重新下载完整版')
    if todo:
        with tempfile.TemporaryDirectory(dir=root,prefix='.update-') as temp:
            stage=Path(temp)
            def download(name):
                url=f'https://raw.githubusercontent.com/{REPO}/{revision}/'+quote(name)
                try:
                    data=fetch(url,files[name]['size'])
                except OSError:
                    raw=fetch(API+'/git/blobs/'+files[name]['sha'],files[name]['size']*2+4096)
                    data=base64.b64decode(json.loads(raw)['content'])
                if blob(data)!=files[name]['sha']:
                    raise ValueError('文件校验失败，请稍后重试')
                target=stage/'new'/name
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(data)
            with ThreadPoolExecutor(max_workers=5) as pool:
                list(pool.map(download,todo))
            installed=[]
            try:
                for name in todo:
                    dest=root/name
                    dest.parent.mkdir(parents=True,exist_ok=True)
                    backup=stage/'old'/name
                    if dest.exists():
                        backup.parent.mkdir(parents=True,exist_ok=True)
                        shutil.copy2(dest,backup)
                    os.replace(stage/'new'/name,dest)
                    installed.append((dest,backup))
            except OSError:
                for dest,backup in reversed(installed):
                    if backup.exists():os.replace(backup,dest)
                    else:dest.unlink()
                raise
    return {'revision':revision[:8],'changed':len(todo)}
