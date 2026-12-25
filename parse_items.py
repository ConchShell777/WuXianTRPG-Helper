"""RM3.1 图鉴第一轮拆分。输出候选条目及复核清单，保留原索引字符位置。"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'books/rm31'
# 合并 RM2.8 两个 Untitled-4 版本的字段写法，重复字段按顺序存储。
ALIASES = {
    '基本属性': '武器基本属性 基本武器属性 武器基础属性 基础属性 盔甲基本属性 盔甲基础属性 盾牌基本属性',
    '特殊属性': '武器特殊属性 特殊武器属性 盔甲特殊属性 盾牌特殊属性',
    '前提': '前台 前期 使用前提',
    '弹药/耗能': '弹药 耗能 功耗 供能',
    '价格': '兑换价格', '分类': '物品分类', '描述': '物品描述', '体积': '', '本质': ''
}
KEY = {k: field for field, names in ALIASES.items() for k in [field,*names.split()]}
SEP = re.compile(r'(?m)^[ \t]*={8,}[ \t]*$')
FIELD = re.compile(r'^([^：:\n]{1,12})[：:]\s*(.*)$')
HEADER = re.compile(r'(?m)^([^\n：:=]{1,55})\n\s*本质[：:][^\n]+\n\s*价格[：:]')
UPGRADE = re.compile(r'^(升级[：:为后]|在购买.*后|衍生物|IXA[^(（]*（)')
GROUPS = {'神油','弹药','药品','爆炸物','消耗品','其他消耗品'}

def eligible(p):
    parts = p['dir'].split('/')
    return (parts[:2] == ['资源部分','物品']
            and not set(parts) & {'附魔与改造','物品附魔与改造','载具','智能神器','剧情物品'}
            and p['title'] not in {'手表插件','物品改造'})

def ranges(p):
    text = p['content']
    cuts = {0,len(text)}
    for m in SEP.finditer(text):
        cuts.update(m.span())
    # 同页消耗品常共用说明、没有逐件分隔线。成长装备不按价格强行切分。
    if p['title'] in GROUPS:
        cuts.update(m.start() for m in HEADER.finditer(text))
    cuts = sorted(cuts)
    for a,b in zip(cuts,cuts[1:]):
        raw = text[a:b].strip()
        if raw and not SEP.fullmatch(raw):
            start = text.index(raw,a,b)
            yield start,raw

def parse(p):
    rows = []
    for offset,raw in ranges(p):
        lines = [s.strip() for s in raw.splitlines() if s.strip()]
        name = lines[0]
        fields = {}
        upgrade = False
        for s in lines[1:]:
            if UPGRADE.match(s):
                upgrade = True
            m = FIELD.match(s)
            if m and not upgrade and m[1] in KEY:
                fields.setdefault(KEY[m[1]],[]).append(m[2])
        reasons = []
        plot = p['title']=='剧情物品'
        intro = (not rows and not fields.get('价格') and
                 (plot or name.endswith(('系列','系列：','武器系列：')) or
                  name in ('特殊武器：','魔法铠甲','毒药','外丹资源','武器涂层神油','事象兵器','帝具系列','法宝与炼器')
                  or name.startswith(('轻装甲：','重装甲：','盾牌：','消耗品：','注：'))))
        kind = '说明' if intro else '候选物品'
        if p['title']=='基础冷兵器模板':
            kind = '模板'
        if kind=='候选物品':
            if not plot and not fields.get('价格'):
                reasons.append('缺独立价格')
            if len(re.findall(r'(?m)^\s*价格[：:]',raw))>1:
                reasons.append('多价格或升级')
            if len(name)>55 or name.endswith(('：',':')):
                reasons.append('疑似说明或分组')
            if len(fields.get('本质',[]))>1:
                reasons.append('重复本质')
        rows.append(dict(start=offset,name=name,kind=kind,fields=fields,review=reasons,text=raw))
    return dict(path=p['path'],title=p['title'],dir=p['dir'],blocks=rows)

def main():
    pages = json.loads((ROOT/'index.json').read_text(encoding='utf8'))['files']
    data = [parse(p) for p in pages if eligible(p)]
    review = ['来源\t页面\t偏移\t名称\t复核原因']
    for p in data:
        for b in p['blocks']:
            if b['review']:
                review.append('\t'.join([p['path'],p['title'],str(b['start']),b['name'],'、'.join(b['review'])]))
    (ROOT/'items.draft.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
    (ROOT/'review.tsv').write_text('\n'.join(review),encoding='utf-8-sig')
    print(len(data),sum(b['kind']=='候选物品' for p in data for b in p['blocks']),len(review)-1)

if __name__=='__main__':
    main()

