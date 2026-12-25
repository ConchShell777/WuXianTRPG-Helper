"""RM3.1 血统索引。节点行号按 index.json 的 content 从 1 起，含首尾。"""
import json,re
from pathlib import Path

ROOT=Path(__file__).resolve().parent/'books'/'rm31'
data=json.loads((ROOT/'index.json').read_text(encoding='utf8'))['files']
pages={int(p['path'][1:-4]):p for p in data if p['dir'].startswith('资源部分/血统/')}
headers={i:p['dir'] for i,p in pages.items() if p['title']=='总纲' or i in (728,1364,1365,1366)}
attrs='力量 敏捷 耐力 智力 感知 决心 风度 操控 沉着'.split()
stat='(?:'+'|'.join(attrs)+')'
def field(body,key):
    m=re.search(r'^'+key+r'[：:][ \t]*(.*)',body,re.M)
    return m[1].strip() if m else None

def parse(n):
    p=pages[n]
    lines=p['content'].split('\n')
    once='一次性' in p['dir']
    marks=[]
    for i,line in enumerate(lines):
        if not re.match(r'^属性[：:]',line.strip()) and not (n in (55,1479) and re.match(r'^(智力|风度)\+\d',line.strip())):
            continue
        if (n==1296 and len(marks)>=5) or (n==34 and len(marks)>=4):break
        start=i
        rank=None
        for j in range(i-1,max(-1,i-10),-1):
            t=lines[j].strip()
            if t.startswith(('属性：','特性：')):break
            m=re.match(r'^(?:价格[：:]\s*)?([DCBAS]+)(?:级|及|[：: /-]|\+|$)',t,re.I)
            if m and len(t)<38 and '技能树' not in t:
                rank=m[1].upper()
                start=j
                if t.startswith('价格') and j and (not once or n in [1720,1730]):
                    start=j-1-(n in [1720,1730])
                break
        if once and n not in (1720,1730):
            start=0
            rank=re.match('[DCBAS]+',field(p['content'],'价格') or 'D')[0]
        if not rank:
            if n in (33,273):rank=lines[i-1].rstrip('级')[-1]
            elif marks:rank=marks[-1][-1]
            if start>0 and len(lines[start-1])<18:start-=1
        if marks and start<=marks[-1][1]:start=i
        marks.append((start,i,rank))
    result=[]
    for ix,(start,i,rank) in enumerate(marks):
        stop=marks[ix+1][0] if ix+1<len(marks) else len(lines)
        for j in range(i+1,stop):
            if re.fullmatch(r'[^：:。]{0,30}技能树[：:]?',lines[j].strip()) or (n==1296 and lines[j].startswith('价格：A+4000')):
                stop=j;break
        body='\n'.join(lines[start:stop])
        raw=re.sub(r'^\s*属性[：:]\s*','',lines[i])
        for l in lines[i+1:stop]:
            if re.match(r'^'+stat+r'[+＋]\d+',l.strip()):raw+=' '+l.strip()
            else:break
        normalized=raw.replace('操纵','操控').replace('＋','+').replace('－','-').replace('+,8','+8')
        fixed={a:int(v) for a,v in re.findall('('+stat+r')\s*([+-]\d+)',normalized)}
        free=re.search(r'(\d+)\s*点?(?:属性点?[，,]?)?自由(?:分配|属性)',normalized)
        cap=re.search(r'(?:不超过|上限为?|不能超过|最多|最高)(\d+)',normalized)
        if '或' in raw or '任选' in raw:fixed={'风度':2} if n==1751 else {}
        price=field(body,'价格')
        if n==1753:price='D+600'
        heading=lines[start].strip()
        if n==1720:heading=lines[i-2].strip()
        if len(heading)>36 or heading.startswith('属性'):heading=(rank or '未标')+'级'
        node=dict(id=f'{n}-{ix+1}',level=rank,heading=heading,path=p['path'],lines=[start+1,stop],price=price,attributes=raw,fixed=fixed,
                  free=int(free[1]) if free else 0,cap=int(cap[1]) if cap else None,pool=field(body,'能量池?'),skills=field(body,'技能树'),
                  traits=field(body,'特性'),conversion=None)
        if n==31:
            node['options']={m[1]:{a:int(v) for a,v in re.findall('('+stat+r')\+(\d+)',m[2])}
                for m in re.finditer(r'^([a-zA-Z ]+（[^）\n]+）)：([^。\n]+)',body,re.M) if '+' in m[2]}
        result.append(node)
    return result


review=[]
cards=[]
def make(n,nodes,name=None):
    p=pages[n]
    kind=p['dir'].split('/')[2]
    once=kind=='一次性血统'
    human=kind=='人类' or n in (1716,1717,1723,1729,1731,1733,1734,1750)
    if n in (1188,1243,1245,48,115):human=None
    cls=kind if not once else '人类' if human else '非人类'
    if n in (1751,1752):cls='黑暗生物'
    if n in (1742,1743,1744):cls='光明生物'
    classes=['光明生物','黑暗生物'] if n==1718 else [cls]
    refs=[pages[k]['path'] for k,folder in headers.items() if p['dir'].startswith(folder) or (k in (1363,1364,1365,1366) and '仙灵' in p['dir'])]
    if '先行者' in p['dir']:nodes=nodes+parse(1038)
    if '仙灵' in p['dir']:nodes=parse(394)+nodes
    first=nodes[0]
    attrslist=list(dict.fromkeys(k for x in nodes for k in x['fixed']))
    pools=list(dict.fromkeys(x['pool'] for x in nodes if x['pool']))
    pools=list(dict.fromkeys(v[:-1] if v in ('魔力池','念力池','妖力池') else v for v in pools))
    if len(pools)>1 and '无' in pools:pools.remove('无')
    if not pools and '没有能量池' in p['content']:pools=['无']
    skill=[x['skills'] for x in nodes if x['skills']]
    tree=any(s!='无' for s in skill) if skill else False if '没有技能树' in p['content'] else None
    tags=[]
    notes={115:'视背景及等级判定人类身份。',31:'氏族影响各级属性，必须沿用已选氏族。',1296:'附属一次性改造中的内在加值可与血统叠加，不计入血统自身属性。',1850:'B级元素共鸣额外提供力量与耐力的洞察加值，详见原文。',
           1718:'判定时同时具有光明和黑暗生物类别，具体限制见复仇天使。',1751:'力量或敏捷任选其一加2，另有风度加2。',
           48:'选开混血版本视为人类且失去黑暗生物特性。',1188:'暗裔化身影响是否视为人类。',1243:'高等级可能同时视为人类和兽人。',1245:'人类分支视为人类血统。',
           1730:'三种一次性血统的特殊共用规则见原文。',1479:'B级属性行缺少标题，按原文风度+4、耐力+4提取。'}
    if n in (1742,1743,1744):tags.append('失去基因锁')
    if n in (1850,1296):tags.append('特殊叠加' if n==1296 else '额外洞察加值')
    if len(classes)>1:tags.extend(classes)
    if human is None:tags.append('特殊身份')
    if '负特性' in p['content']:tags.append('含负特性')
    if any(x['free'] for x in nodes):tags.append('自由分配')
    if len({tuple(sorted(x['fixed'])) for x in nodes})>1:tags.append('属性组合变化')
    seq=[x['level'] for x in nodes]
    branch=len(set(seq))!=len(seq) or n in (1181,1195,1208,7) or '魔物娘' in p['dir']
    special=any(not x['fixed'] and not x['free'] and x['attributes']!='无' for x in nodes) or n==1751
    if branch:tags.append('分支或条件需核对')
    if special:tags.append('特殊分配')
    if branch or special or human is None:
        review.append(dict(path=p['path'],reason='、'.join(t for t in tags if t in ('分支或条件需核对','特殊分配','特殊身份'))))
    allocation='自由分配' if all(x['free'] for x in nodes) else '特殊分配' if special or branch else '自由分配' if first['free'] else {0:'无属性',1:'单属性',2:'双属性'}.get(len(first['fixed']),'多属性')
    title=name or p['title']
    essence=field(p['content'],'本质') or next((t for t in p['dir'].split('/') if t.endswith('本质')),None)
    if not essence:
        essence=next((field(pages[int(k[1:-4])]['content'],'本质') for k in refs if field(pages[int(k[1:-4])]['content'],'本质')),None)
    return dict(id=p['path'] if not name else p['path']+'#'+first['id'],name=title,category='血统',directory=p['dir'],essence=essence,
      form='一次性' if once else '成长',rank=first['level'] if once else None,bloodClass=classes[0] if len(classes)==1 else '光明生物、黑暗生物',
      bloodClasses=classes,human=human,attributes=attrslist,allocation=allocation,firstAttributeNode=next((x['id'] for x in nodes if x['fixed'] or x['free']),None),
      bonus='内在' if attrslist or special or '自由分配' in tags else None,conversion='无转换' if attrslist or special or '自由分配' in tags else '不适用',
      pools=pools or None,skillTree=tree,tags=tags,summary=None,note=notes.get(n),routes={} if branch else {title:[x['id'] for x in nodes]},
      nodes=nodes,references=refs)

for n,p in pages.items():
    if n in headers:continue
    nodes=parse(n)
    assert nodes and all(x['level'] for x in nodes),n
    if n in (1720,1730):
        for x in nodes:cards.append(make(n,[x],x['heading']))
    else:cards.append(make(n,nodes))
from enhancement_rules import prepare
prepare(cards,review,pages)
assert len({c['id'] for c in cards})==len(cards)
assert {p['path'] for p in pages.values()}=={x['path'] for c in cards for x in c['nodes']} | {r for c in cards for r in c['references']}
for c in cards:
    if c['form']=='一次性':assert c['rank'] and c['nodes'][0]['price'].startswith(c['rank']),c['name']
    for x in c['nodes']:assert x['lines'][0]<=x['lines'][1],x['id']
print(len(cards),sum(len(c['nodes']) for c in cards),len(review))
(ROOT/'blood.json').write_text(json.dumps(dict(version='RM3.1',cards=cards,review=review),ensure_ascii=False,indent=2)+'\n',encoding='utf8')

