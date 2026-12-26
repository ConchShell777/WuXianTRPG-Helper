#!/usr/bin/env python3
"""
generate_index.py — 生成全文索引（保留完整内容，支持正则搜索）
"""

import os
import sys
import json
import argparse
import time
import re
from html.parser import HTMLParser
from pathlib import Path

class FullTextExtractor(HTMLParser):
    """提取完整正文，保留段落结构"""
    
    def __init__(self):
        super().__init__()
        self.text_parts = []
        self.current_tag = []
        self.skip = False
        self.skip_tags = {'script', 'style', 'nav', 'header', 'footer', 'noscript', 'meta', 'link'}
        
        # 记录段落边界的标签
        self.block_tags = {'p', 'div', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 
                          'li', 'tr', 'td', 'th', 'blockquote', 'pre', 'hr'}
        
    def handle_starttag(self, tag, attrs):
        self.current_tag.append(tag)
        if tag in self.skip_tags:
            self.skip = True
        # 遇到块级元素，添加换行符
        if tag in self.block_tags and self.text_parts and not self.text_parts[-1].endswith('\n'):
            self.text_parts.append('\n')
            
    def handle_endtag(self, tag):
        if self.current_tag and self.current_tag[-1] == tag:
            self.current_tag.pop()
        if tag in self.skip_tags:
            self.skip = False
        # 块级元素结束后也添加换行
        if tag in self.block_tags:
            self.text_parts.append('\n')
            
    def handle_data(self, data):
        if not self.skip:
            cleaned = data.strip()
            if cleaned:
                # 如果上一个内容不是以换行结尾，添加空格
                if self.text_parts and not self.text_parts[-1].endswith(('\n', ' ')):
                    self.text_parts.append(' ')
                self.text_parts.append(cleaned)
    
    def get_content(self, max_len=50000):
        text = ''.join(self.text_parts)
        # 压缩多余空白行
        text = re.sub(r'\n\s*\n', '\n\n', text)
        text = re.sub(r' +\n', '\n', text)
        return text.strip()[:max_len]
    
    def get_raw_content(self):
        """获取纯文本，用于精确搜索"""
        return ''.join(self.text_parts).strip()


def extract_full_content(filepath, max_len=50000):
    """提取完整内容"""
    # 尝试多种编码
    content = None
    for enc in ['utf-8', 'gbk', 'gb2312', 'utf-8-sig', 'latin-1', 'cp936']:
        try:
            with open(filepath, 'r', encoding=enc, errors='replace') as f:
                html = f.read()
            content = html
            break
        except:
            continue
    
    if content is None:
        return "", ""
    
    # 尝试从 meta 标签获取真正的编码
    meta_match = re.search(r'<meta[^>]*charset=["\']?([^"\'>]+)', content, re.I)
    if meta_match:
        detected_enc = meta_match.group(1).lower()
        if detected_enc in ['gb2312', 'gbk', 'gb18030']:
            try:
                with open(filepath, 'r', encoding='gb18030', errors='replace') as f:
                    content = f.read()
            except:
                pass
    
    # 提取标题
    title_match = re.search(r'<title[^>]*>([^<]+)</title>', content, re.I | re.M)
    title = title_match.group(1).strip() if title_match else ""
    
    if not title:
        title = Path(filepath).stem
    
    # 提取正文
    parser = FullTextExtractor()
    try:
        parser.feed(content)
        body_text = parser.get_content(max_len)
    except Exception as e:
        print(f"  解析警告 {filepath}: {e}")
        body_text = ""
    
    return title, body_text


def build_index(root, max_len=50000):
    """构建索引"""
    root = os.path.abspath(root)
    entries = []
    
    # 收集所有HTML文件
    all_files = []
    for dirpath, dirnames, filenames in os.walk(root):
        # 忽略隐藏目录
        dirnames[:] = [d for d in dirnames if not d.startswith('.')]
        for fname in filenames:
            if fname.lower().endswith(('.htm', '.html')):
                all_files.append(os.path.join(dirpath, fname))
    
    print(f"\n📁 扫描到 {len(all_files)} 个HTML文件\n")
    
    t0 = time.time()
    for i, filepath in enumerate(all_files):
        # 相对路径
        rel = os.path.relpath(filepath, root).replace('\\', '/')
        dir_name = os.path.dirname(rel)
        if not dir_name:
            dir_name = "根目录"
        
        # 提取内容
        title, content = extract_full_content(filepath, max_len)
        
        entries.append({
            "title": title,
            "path": rel,
            "dir": dir_name,
            "content": content,
            "size": len(content)  # 内容长度
        })
        
        # 进度显示
        if (i + 1) % 20 == 0 or (i + 1) == len(all_files):
            pct = (i + 1) / len(all_files) * 100
            print(f"  进度: {i+1}/{len(all_files)} ({pct:.1f}%) - {rel[:50]}")
    
    elapsed = time.time() - t0
    print(f"\n✅ 索引构建完成，耗时 {elapsed:.1f} 秒")
    
    return entries


def main():
    parser = argparse.ArgumentParser(description="生成全文索引")
    parser.add_argument("root", nargs="?", default=".",
                       help="HTML文件根目录")
    parser.add_argument("-o", "--output", default="index.json",
                       help="输出文件（默认: index.json）")
    parser.add_argument("--max-len", type=int, default=100000,
                       help="每个文件最大提取字数（默认: 100000）")
    parser.add_argument("--min-content", type=int, default=50,
                       help="最小内容长度过滤（默认: 50）")
    
    args = parser.parse_args()
    
    if not os.path.isdir(args.root):
        print(f"错误：目录不存在 - {args.root}")
        sys.exit(1)
    
    print(f"\n🔍 全文索引生成器")
    print(f"📂 目录: {os.path.abspath(args.root)}")
    print(f"📄 输出: {args.output}")
    print(f"📝 最大长度: {args.max_len} 字符\n")
    
    entries = build_index(args.root, args.max_len)
    
    # 过滤内容太少的文件
    entries = [e for e in entries if len(e['content']) >= args.min_content]
    
    # 统计信息
    total_size = sum(e['size'] for e in entries)
    dirs = {}
    for e in entries:
        dirs[e['dir']] = dirs.get(e['dir'], 0) + 1
    
    # 保存
    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump({
            "total": len(entries),
            "build_time": time.strftime("%Y-%m-%d %H:%M:%S"),
            "files": entries
        }, f, ensure_ascii=False, indent=2)
    # 在生成 index.json 之后，再生成 data.js
    data_dir = Path(args.output).resolve().parent / 'assets' / 'data'
    data_dir.mkdir(parents=True, exist_ok=True)
    with open(data_dir / 'data.js', 'w', encoding='utf-8') as f:
        f.write('// 自动生成，请勿手动修改\n')
        f.write('window.__searchIndex__ = ')
        json.dump(entries, f, ensure_ascii=False, indent=2)
        f.write(';\n')
    size_kb = os.path.getsize(args.output) / 1024
    
    print(f"\n📊 统计:")
    print(f"   文件数: {len(entries)}")
    print(f"   目录数: {len(dirs)}")
    print(f"   总内容: {total_size:,} 字符")
    print(f"   索引大小: {size_kb:.1f} KB")
    print(f"\n📁 目录分布:")
    for d, c in sorted(dirs.items())[:20]:
        print(f"   {d}: {c} 个文件")
    
    print(f"\n✨ 完成！现在可以使用 search.html 进行全文搜索了")

if __name__ == "__main__":
    main()
