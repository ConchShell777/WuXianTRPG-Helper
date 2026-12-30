"""Rebuild the RM3.1 arcana index from the bundled text, preserving source lines."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent / 'books/rm31'
files = json.loads((root / 'index.json').read_text('utf8'))['files']
pages = {int(x['path'][1:-4]): x for x in files if re.match('资源部分/(能量池|魔导书)',x['dir'])}
overview = {x['title'].removesuffix('概述'): n for n,x in pages.items()
            if n!=60 and (x['dir']=='资源部分/能量池' or x['title'].endswith('概述'))}
variants = {908:'剑魔力',912:'觉悟真气',913:'朱雀魔力',914:'龙魔力',915:'龙魔力',
            916:'龙魔力',924:'太白真气',925:'道力',928:'太一',930:'蛮意',933:'罪孽',934:'启示',937:'启示'}
casting = {908:'敏捷',912:'决心',913:'感知',914:'风度',915:'风度',916:'风度',924:'操控',
           925:'风度',928:'风度',930:'感知',933:'感知',934:'感知',936:'感知',937:'感知',954:'感知'}
defaults = {'魔力':'智力','道力':'风度','启示':'感知','查克拉':'感知','灵能':'决心 沉着',
            '精神力':'决心 沉着','灵力':'决心 沉着'}
# Source-specific headings that share formatting with gear, progression or sub-effects.
skip = {898:[54,63,73,82,91],899:[54,181],902:[99,117],903:[102],910:[104,127,148,171,200,223,246],
        914:[159],920:[32],922:[16],939:[59,68,76,86,100],994:[36],1090:[64,260],61:[249,254],956:[20]}
extra = {902:[97,115],913:[135],1011:[43,48,53]}
whole = {896,995,996,997,998,999,1001,1002,1003,1004,1005,1006,1007,1008,1010,1013,1014,
         1606,1607,949,957,607,608,1592,511,60,1533,1025,1026,1356,1357,958,959}
fields = re.compile(r'关键[词字]|专业|威力|价格|类别|花费|能耗|消耗|动作|前提|成分|范围|等级|射程|类型|本质|先决|描述|[A-S][+＋]')
def headings(n, lines):
    if n==997:
        return [18,32,42,46]
    if n==998:
        return [10,22,28,34,40,46,52,58,64,68,73]
    if n in whole:
        return []
    nonempty = [(i,s.strip()) for i,s in enumerate(lines) if s.strip()]
    hits = set(extra.get(n,[]))
    for (i,s),(_,v) in zip(nonempty,nonempty[1:]):
        if i in skip.get(n,[]) or i==0 and n not in (955,1091,1093,63,65,66,1534,1537,379,380,381,382):
            continue
        if s.startswith(('名称：','真言：')) or (n==1009 and not s.startswith('价格：') and re.fullmatch(r'..：[DCB]\+\d+',s)):
            hits.add(i)
        if len(s)<60 and not re.search('[。；：:=，]',s) and not re.match(r'[A-S][+＋]|关键字',s):
            if fields.match(v) or n==1609 and lines[i-1].startswith('==='):
                hits.add(i)
    return sorted(hits)

def grade(n, head, context, name):
    if n==997:
        return 'C' if len(context)<40 else 'B'
    if n==998:
        return 'D' if len(context)<26 else 'C'
    if n==1094:
        return '零级'
    price = re.search(r'(?m)^(?:价格[：:]\s*|.*?[:： ]|^)([DCBAS]{1,2})[+＋]\d',head)
    if price:
        return price[1]
    level=re.search(r'等级[：:]([DCBAS])',head)
    if level:
        return level[1]
    if n in (1090,1091,1092,1093):
        return {1090:'A',1091:'B',1092:'C',1093:'D'}[n]
    if n==954:
        return ['D','DD','C','CC','B','BB'][headings(n,pages[n]['content'].splitlines()).index(len(context))%6]
    for line in reversed(context):
        line=line.strip().upper()
        if re.match(r'[DCBAS]级[：:]',line) and name in line:
            return line[0]
        if re.fullmatch(r'[DCBAS]级(?:死气之火|技能树)?[：:]?',line) or line.startswith(('均为','价格：每个')):
            return re.search('[DCBAS]',line)[0]
    return ''

def part(n,i,end,pool,book):
    lines = pages[n]['content'].splitlines()
    if n==997 and end==42 or n==998 and end in (28,64):
        end-=2
    if n==1012 and i==280:
        end=290
    text = '\n'.join(lines[i:end]).strip()
    if n==1012 and i in (293,305):
        text='\n'.join(lines[290:292])+'\n\n'+text
    block=text.splitlines()
    while len(block)>1 and re.fullmatch(r'={5,}|.{0,20}级(?:技能树|专有法术|死气之火)?[：:]?|均为[DCBAS]\+\d+|选开[：:]?|\s*',block[-1]):
        block.pop()
    text='\n'.join(block)
    name = lines[i].strip().removeprefix('名称：')
    head = re.split('描述：|效果：',text)[0][:250]
    rank = grade(n,head,lines[:i],name)
    kind = '魔导书' if book else '能量池技能'
    if n==1609 or (n,i) in [(911,53),(911,61),(936,57)]:
        kind='超魔专长'
    pools = [pool]
    note = ''
    if n==62:
        pools=['仙术查克拉']
    elif 61<=n<=68 and '查克拉' in text:
        pools.append('仙术查克拉')
        note='仙术查克拉仅限仙人模式。全部使用仙术查克拉时的变化详见查克拉概述。'
    elif n==932:
        if '通用能量' in head:
            pools='魔力 道力 查克拉 内力 灵能 佛力 剑气 念力 真气 浩然之气 死气之火 精神力 龙气'.split()
            note='选择主属性含至少一项心智属性的通用能量，不可混用。列表按默认属性列举，以角色实际能量池为准。'
        else:
            pools=['意志值上限']
    elif n==609 and '内力' in text:
        pools.append('真气')
        note='真气可作内力使用，详见真气原文。'
    elif n==933:
        pools.append('罪')
        note='选开规则下，恶魔血统持有者可用自身的「罪」代替罪孽。'
    attr = casting.get(n,defaults.get(pool,''))
    if n==1094:
        attr='自选'
        pools=['无能耗']
    if n==994:
        attr='耐力' if '【能】' in head else '智力' if '【法】' in head else ''
    if n==1024 and '威力值' in head:
        attr='感知'
    if n==1971 or '体术' in head[:15]:
        attr=''
    if not attr:
        attr=' '.join(dict.fromkeys(re.findall(r'(力量|敏捷|耐力|智力|感知|决心|风度|操控|沉着)(?=[+＋](?:白刃|肉搏|神秘学|运动|表达|弓箭))',text)))
    if n==998:
        attr='耐力 沉着'
    if n==1090 and i==336:
        pools=['经验值']
    return dict(id=f'n{n}#{i}',name=name,kind=kind,pools=pools,attrs=attr.split(),rank=rank,note=note,text=text)

keys = {
    '佛力':'智力 耐力','犯二能量':'风度 决心','波纹功法':'耐力 沉着','灵能':'决心 沉着',
    '气':'力量 耐力','剑气':'敏捷 感知','星辰力':'感知 耐力','念力':'智力 风度','真气':'感知 决心',
    '龙气':'感知 决心','斗气':'耐力 决心','法力':'自选','浩然之气':'风度 决心','死气之火':'耐力 决心',
    '炁':'耐力','魔力':'智力 感知 耐力','道力':'感知 风度','内力':'感知 耐力','妖力':'风度 耐力',
    '查克拉':'耐力 感知','精神力':'决心 沉着','灵力':'决心 沉着','气血':'耐力','启示':'感知','神通力':'风度 耐力'
}
out=[]
for n,x in pages.items():
    book='魔导书' in x['dir']
    pool=variants.get(n,'魔力') if book else x['dir'].split('/')[2] if x['dir'].count('/')>1 else x['title']
    lines=x['content'].splitlines()
    starts=headings(n,lines)
    intro='\n'.join(lines[:starts[0]]).strip('=\n ') if starts else x['content']
    parts=[part(n,i,end,pool,book) for i,end in zip(starts,starts[1:]+[len(lines)])]
    if not parts or n in overview.values() or len(intro)>80:
        title=x['title']+(' · 总纲' if parts and n not in overview.values() else '')
        attrs=keys.get(pool,'').split() if n in overview.values() else []
        parts.insert(0,dict(id=f'n{n}',name=title,kind='能量池' if n in overview.values() else '规则与总纲',
                            pools=[] if n==896 else [pool],attrs=attrs,rank='',note='',text=intro))
    out.append(dict(path=x['path'],content=x['content'],title=x['title'],pool=pool,intro=intro if starts else '',parts=parts))
rules=[dict(path='books/rm31/'+x['path'],title=x['title'],content=x['content']) for x in files if x['path'] in ('n699.htm','n700.htm')]
parts=[p for page in out for p in page['parts']]
assert len(set(p['id'] for p in parts))==len(parts)
assert all(p['name'] and p['text'] and bool(p['note'])==(len(p['pools'])>1) for p in parts)
assert sum(p['kind']=='魔导书' for p in parts)==478, '重新检查魔导书分段'
(root/'arcana.json').write_text(json.dumps(dict(pages=out,rules=rules),ensure_ascii=False,indent=1),encoding='utf8')
