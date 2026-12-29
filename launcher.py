#!/usr/bin/env python3
# launcher.py - 启动本地服务器并打开浏览器，用于 TRPG 典籍检索

import os
import json
from urllib.parse import unquote
from bookshelf import library, install
import sys
import webbrowser
import threading
import socket
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

from pathlib import Path
from tempfile import NamedTemporaryFile
from uuid import uuid4


def valid_favorites(data):
    def names(values):
        return isinstance(values, list) and all(isinstance(x, str) for x in values)

    return (isinstance(data, dict) and names(data.get('groups'))
            and isinstance(data.get('entries'), dict)
            and all(k.startswith(('item:', 'origin:', 'art:')) and isinstance(v, dict)
                    and names(v.get('groups')) for k, v in data['entries'].items())
            and isinstance(data.get('ignored'), dict)
            and all(isinstance(v, str) for v in data['ignored'].values())
            and (data.get('priority') is None or data['priority'] in data['groups']))


def update_favorites(path, request):
    # Import browser data only when no file exists. An intentionally emptied file wins.
    try:
        current = json.loads(path.read_text(encoding='utf-8-sig'))
    except FileNotFoundError:
        current = None
    else:
        if not valid_favorites(current) or not isinstance(current.get('revision'), str):
            raise ValueError('Invalid favorites file')
    if request.get('action') == 'load' and current is not None:
        return current, 200
    data = request.get('data')
    if not valid_favorites(data):
        return {'error': '收藏格式错误'}, 400
    if request.get('action') == 'load':
        if not any(data[k] for k in ('groups', 'entries', 'ignored')):
            return dict(data, revision=None), 200
    elif request.get('action') != 'save':
        return {'error': '未知操作'}, 400
    elif request.get('revision') != (current and current['revision']):
        return {'error': '收藏已变更，请刷新页面后重试'}, 409
    data['revision'] = uuid4().hex
    tmp = NamedTemporaryFile('w', encoding='utf-8', dir=path.parent,
                             prefix='.favorites-', suffix='.tmp', delete=False)
    try:
        with tmp:
            json.dump(data, tmp, ensure_ascii=False, indent=2, allow_nan=False)
            tmp.flush()
            os.fsync(tmp.fileno())
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
    return data, 200


# 配置
PORT = 0                    # 0 表示自动选择空闲端口
DEFAULT_PORT_RANGE = (8000, 8100)

def get_free_port(start=8000, end=8100):
    """获取一个空闲端口"""
    for port in range(start, end):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(('localhost', port)) != 0:
                return port
    return 8080  # 保底端口

# 自定义处理器，支持更多 MIME 类型，并禁止目录列表
class QuietHTTPHandler(SimpleHTTPRequestHandler):
    timeout = 30
    import_lock = threading.Lock()
    def log_message(self, format, *args):
        # 静默日志，避免控制台刷屏
        pass

    def end_headers(self):
        # 添加禁用缓存的头（便于调试，可选）
        if self.path.startswith('/books/'):
            self.send_header("Content-Security-Policy","sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline' 'self'")
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()

    def reply(self, data, status=200):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    favorites_lock = threading.Lock()

    def favorites(self, host):
        if (self.headers.get('Host') != host or self.headers.get('Origin') != 'http://' + host
                or self.headers.get('X-TRPG') != 'favorites-v1'):
            return self.send_error(403)
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 16 * 1024**2:
                return self.send_error(413)
            request = json.loads(self.rfile.read(size))
            if not isinstance(request, dict):
                return self.send_error(400)
            with self.favorites_lock:
                data, status = update_favorites(Path(self.directory) / 'favorites.json', request)
            self.reply(data, status)
        except (OSError, ValueError, RecursionError):
            self.reply({'error': '无法读写 favorites.json，原文件未覆盖'}, 500)

    update_lock = threading.Lock()

    def web_update(self, host):
        if (self.headers.get('Host') != host or self.headers.get('Origin') != 'http://' + host
                or self.headers.get('X-TRPG') != 'update-v1'):
            return self.send_error(403)
        if not self.update_lock.acquire(False):
            return self.reply({'error':'已有更新正在进行'},409)
        try:
            from web_update import update
            self.reply(update(Path(self.directory)))
        except (OSError, ValueError, KeyError, TypeError) as exc:
            if getattr(exc, 'code', None) in (403,429):
                return self.reply({'error':'GitHub 暂时限制访问，请稍后重试'},429)
            print('更新失败',exc)
            self.reply({'error':'更新失败，请检查 GitHub 连接和目录写入权限后重试'},502)
        finally:
            self.update_lock.release()

    def do_POST(self):
        host = '127.0.0.1:' + str(self.server.server_port)
        if self.path == '/api/update':
            return self.web_update(host)
        if self.path == '/api/favorites':
            return self.favorites(host)
        if (self.path != '/import' or self.headers.get('Origin') != 'http://' + host
                or self.headers.get('Host') != host or not self.headers.get('X-Book')):
            return self.send_error(403)
        try:
            size = int(self.headers.get('Content-Length',0))
            if not 0 < size <= 256*1024**2:
                raise ValueError('文件大小需在 256 MB 以内')
            data = self.rfile.read(size)
            with self.import_lock:
                result = install(data, unquote(self.headers['X-Book'])[:120])
            self.reply(result)
        except ValueError as exc:
            self.reply(dict(error=str(exc)),400)
        except Exception:
            self.reply(dict(error='导入失败，请检查文件、解压工具和目录写入权限'),400)

    def do_GET(self):
        if self.path == '/library':
            return self.reply(library())
        # 如果是根路径，重定向到 search.html
        if self.path == '/':
            self.path = '/search.html'
        return super().do_GET()

class LibraryServer(ThreadingHTTPServer):
    # A speculative connection must not block the next page's scripts.
    request_queue_size = 64

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)


def start_server(port):
    handler = QuietHTTPHandler
    server = LibraryServer(('127.0.0.1', port), handler)
    print(f"✅ 服务器已启动: http://127.0.0.1:{port}")
    print(f"📁 工作目录: {os.getcwd()}")
    print("⏹️  按 Ctrl+C 关闭服务器")
    server.serve_forever()

def main():
    os.chdir(os.path.dirname(os.path.abspath(sys.executable if getattr(sys,'frozen',False) else __file__)))
    sys.stdout.reconfigure(encoding='utf-8')
    # 检查必要文件是否存在
    if not os.path.exists('search.html'):
        print("❌ 未找到 search.html，请确保脚本运行在包含 search.html 的目录下")
        sys.exit(1)
    if not os.path.exists('htm'):
        print("⚠️ 警告：未找到 htm 文件夹，原文预览可能失败")
    if not os.path.exists('index.json'):
        print("⚠️ 警告：未找到 index.json，请先运行 generate_index.py 生成索引")

    # 获取一个空闲端口
    port = get_free_port(*DEFAULT_PORT_RANGE)
    
    # 启动服务器线程
    server_thread = threading.Thread(target=start_server, args=(port,), daemon=True)
    server_thread.start()
    
    # 打开浏览器
    url = f"http://127.0.0.1:{port}"
    webbrowser.open(url)
    print(f"🚀 浏览器已经打开，地址: {url}")
    print("✨ 关闭此命令行窗口即可停止服务")
    
    try:
        # 保持主线程运行，直到用户按 Ctrl+C
        while True:
            import time
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n🛑 服务已停止")

if __name__ == '__main__':
    main()
