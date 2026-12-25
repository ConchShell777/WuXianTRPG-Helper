"""Extract RM3.1 modification cards. Source lines are 1-based, inclusive."""
import re
import json
from pathlib import Path
from collections import defaultdict, Counter

root = Path(__file__).resolve().parent / 'books/rm31'
pages = {int(x['path'][1:-4]):x for x in json.loads((root/'index.json').read_text(encoding='utf8'))['files']
         if x['dir'].startswith('资源部分/改造/')}
attr_names='力量 敏捷 耐力 智力 感知 决心 风度 操控 沉着'.split()
attr_re='|'.join(attr_names)
manual={**dict.fromkeys([735,881,1629,1633,1647,1663,164,179,183,187,193,197,733,1627,1683,211],'增强'),
        **dict.fromkeys([618,619,1135,1147,1148,1138,1056,1675],'器械'),1124:'亵渎',1125:'亵渎',201:'增强',510:'增强'}
overview={k:p for k,p in pages.items() if p['title']=='总纲' and k not in (1370,1524)}
overview[1105]=pages[1105]
review=[]
cards=[]

def field(s,key):
    m=re.search('^(?:'+key+r')[：:][ \t]*(.*)',s,re.M)
    return m[1].strip() if m else None

def unique(values):
    return list(dict.fromkeys(v for v in values if v))

def segment(k,lines,module,once):
    def title(i):
        j=i-1
        while j>0 and (not lines[j].strip() or re.match(r'^(编号|本质|前提|作者|位置|需求)[：:]',lines[j])):
            j-=1
        return j
    prices=[i for i,l in enumerate(lines) if re.match(r'^(?:价格[：:]?\s*|[DCBAS]+[+＋]\d+)',l,re.I)]
    if module:
        return [title(i) for i in prices]
    if once:
        return [0]
    attrs=[i for i,l in enumerate(lines) if re.match('^属性[：:]',l) and not l.startswith(('属性：其生理系','属性：本改造体系'))]
    levels=[i for i,l in enumerate(lines) if re.match(r'^[DCBAS]级(?!技能树)(?:[：:（\s?]|$)',l,re.I)
            or k==1648 and re.match('[AS]级.*魔法少女$',l)]
    starts=[]
    for a in attrs:
        prior=next((i for i in reversed(prices) if i<=a and a-i<=6),None)
        heading=next((i for i in reversed(levels) if i<=a and a-i<=8),None)
        if heading is not None and (prior is None or heading>=prior-6):
            starts.append(heading)
        elif prior is not None:
            starts.append(prior)
        else:
            starts.append(a)
    # Some grades trade all attributes for traits.
    for i in levels:
        if i not in starts and any(re.match('^(特性|技能树|属性)[：:]',l) for l in lines[i+1:i+10]):
            if not any(i<j<i+9 for j in starts):
                starts.append(i)
    starts=sorted(set(starts))
    if starts:
        starts[0]=0
    return starts or [0]

def parse(k):
    p=pages[k]
    # 贤者之石、妄想症候群用分号标记属性。只规范解析文本，保留原书行号。
    lines=re.sub(r'^属性[；;]', '属性：', p['content'], flags=re.M).split('\n')
    if k==1676:
        lines=[l.replace('?属性：?', '属性：') for l in lines]
    module=614<=k<=626 or 1524<=k<=1532 or 1554<=k<=1561
    once='一次性改造' in p['dir'] or '一次性改造' in p['content']
    starts=segment(k,lines,module,once)
    assert starts and starts==sorted(set(starts)),(k,starts)
    groups=defaultdict(list)
    for j,start in enumerate(starts):
        stop=starts[j+1] if j+1<len(starts) else len(lines)
        for i in range(start+1,stop):
            if re.fullmatch(r'[^：:。]{0,24}技能树[：:]?',lines[i].strip()) and k not in (733,1627):
                stop=i
                break
        s='\n'.join(lines[start:stop])
        name={1370:'正义星灵',1627:'萌化',733:'虫族基因'}.get(k,p['title'])
        if module:
            name=lines[start].strip()
            if 614<=k<=625:
                name='生体改造·'+p['title']
            if k in (1525,1528):
                name=re.sub(r'\d型$','',name)
        raw=field(s,'属性')
        if k==733:
            raw=next((l[3:] for l in s.splitlines() if l.startswith('属性：') and '体系' not in l),None)
        if k==1638:
            raw=field(s,'(?:提升-)?外星强化') or raw
        raw_norm=(raw or '').replace('操纵','操控').replace('＋','+')
        fixed={a:int(v) for a,v in re.findall('('+attr_re+r')\s*\+?\s*(-?\d+)',raw_norm)}
        if re.search('任选|选择|取其一|或者|任意',raw_norm):
            fixed={}
        free=re.search(r'(\d+)点?(?:属性，?自由分[配类]|自由(?:分配)?属性)',raw_norm)
        cap=re.search(r'(?:上限(?:至多)?为?|不[能得]?超过)(\d+)',raw_norm)
        price=field(s,'价格')
        if k==1638 and not price and '属性：A+4000' in s:
            price='A+4000'
        if not price:
            m=re.search(r'^(?:价格)?([DCBAS]+[+＋]\d+)',s,re.M|re.I)
            price=m[1] if m else None
        level=re.search('[DCBAS]+',price or '',re.I) or re.search('^([DCBAS]+)(?=级)',s,re.M|re.I)
        level=level[0].upper() if level else ''
        conv=next((l for l in s.splitlines() if re.match('^(?:加值|外力入体|属性加值|转换加值)',l) and re.search('增强|器械|亵渎',l)),None)
        bonus=re.search('(增强|器械|亵渎)加值',conv or '')
        bonus=bonus[1] if bonus else manual.get(k)
        conditional=[]
        if 1524<=k<=1532:
            bonus='器械'
        if 384<=k<=393:
            bonus='增强'
            conditional=unique(a for l in s.splitlines() if '增强加值' in l and ('灵装' in l or '为主人' in l) for a in attr_names if a in l)
        if k==1051:
            bonus='器械'
            conditional=['力量','敏捷','耐力','感知']
        groups[name].append(dict(id=f'{k}-{j+1}',level=level,heading=lines[start].strip() if module else (level+'级' if level else name),
            path=p['path'],lines=[start+1,stop],price=price,attributes=raw,fixed=fixed,conditional=conditional,
            free=int(free[1]) if free else 0,cap=int(cap[1]) if cap else None,traits=field(s,'特性'),
            pool=field(s,'能量池'),skills=field(s,'技能树'),requirement=field(s,'前提|先决条件'),conversion=conv,bonus=bonus))
    for index,(name,nodes) in enumerate(groups.items()):
        path=p['path']
        cid=path+(f'#{nodes[0]["lines"][0]}' if len(groups)>1 else '')
        refs=[x['path'] for x in overview.values() if p['dir'].startswith(x['dir']) and (x['title']=='总纲' or '自然系' in p['dir'])]
        if 1525<=k<=1532:
            refs.append('n1524.htm')
        s='\n'.join('\n'.join(lines[x['lines'][0]-1:x['lines'][1]]) for x in nodes)
        ess=field(s,'本质') or field(p['content'],'本质')
        if not ess or len(ess)>12:
            ess=next((a+'本质' for a in ['魔幻','科技','特异'] if a in p['dir']),None)
        explicit=unique(x['bonus'] for x in nodes)
        reasons=[]
        attrs=unique(a for x in nodes for a in x['fixed'])
        first=next((x for x in nodes if x['fixed'] or x['free'] or x['conditional']),None)
        conditional=unique(a for x in nodes for a in x['conditional'])
        for x in nodes:
            if x['attributes'] and x['attributes'] not in ('无','无。','见灵装') and not (x['fixed'] or x['free'] or x['conditional']):
                reasons.append('属性需核对')
            if not x['price'] and not x['level']:
                reasons.append('价格或等级需核对')
        if len(explicit)>1:
            reasons.append('跨级转换需核对')
        if not explicit and re.search('加值转[换化变]|加值变化',s):
            reasons.append('转换类型需核对')
        has=bool(first or reasons and any(x['attributes'] for x in nodes))
        bonus='待核对' if '转换类型需核对' in reasons else '混合' if len(explicit)>1 else explicit[0] if explicit and has else '内在' if has else None
        conversion={None:'不适用','内在':'无转换','增强':'常规转换','待核对':'待核对'}.get(bonus,'特殊转换')
        tags=[]
        if conversion=='特殊转换':
            tags.append('特殊转换·'+bonus)
        if conditional:
            tags.append('穿戴后生效')
        if '负特性' in s:
            tags.append('含负特性')
        if re.search('禁止洗点|无法进行洗点|不能洗点|不得洗点',s):
            tags.append('禁止洗点')
        if module:
            tags.append('部件改造')
        if len({frozenset(x['fixed']) for x in nodes if x['fixed']})>1:
            tags.append('属性组合变化')
        levels=[x['level'] for x in nodes if x['level']]
        branch=len(levels)!=len(set(levels)) or k in (733,1627,485,1639,508,1049,1053,1054,201,510)
        if branch:
            reasons.append('分支或同级选项需核对')
        pools=unique(x['pool'] for x in nodes)
        if len(pools)>1 and '无' in pools:
            pools.remove('无')
        skills=unique(x['skills'] for x in nodes)
        tree=True if any(not v.startswith('无') for v in skills) else False if skills or re.search('没有技能树|缺少技能树|缺失技能树',s) else None
        allocation=('特殊分配' if conditional or '属性需核对' in reasons else '无属性' if not first else
                    '自由分配' if first['free'] else {1:'单属性',2:'双属性'}.get(len(first['fixed']),'多属性'))
        form='一次性' if once else '成长' if len(nodes)>1 else '部件' if module else '单项'
        note='、'.join(unique(reasons)) or None
        if note:
            review.append(dict(path=path,id=cid,reason=note))
        cards.append(dict(id=cid,name=name,category='改造',directory=p['dir'],essence=ess,form=form,rank=levels[0] if once and levels else None,
                   attributes=attrs,conditional=conditional,allocation=allocation,firstAttributeNode=first['id'] if first else None,
                   bonus=bonus,conversion=conversion,pools=pools or None,skillTree=tree,tags=tags,note=note,summary=None,
                   routes={} if branch else {name:[x['id'] for x in nodes]},nodes=nodes,references=refs))

for k in pages:
    if k not in overview:
        parse(k)

by_id={c['id']:c for c in cards}
justice=by_id['n1370.htm']
justice.update(form='成长',tags=['路线分支'],routes={},note='暗与光选择决定后续升级路线。')
for key in ('n1371.htm','n1372.htm'):
    part=by_id[key]
    justice['routes'][part['name']]=['1370-1']+[x['id'] for x in part['nodes']]
    justice['nodes'].extend(part['nodes'])
    justice['attributes']=unique(justice['attributes']+part['attributes'])
    cards.remove(part)

def save():
    from enhancement_rules import prepare
    prepare(cards,review,pages)
    paths={x['path'] for c in cards for x in c['nodes']}|{p for c in cards for p in c['references']}
    assert len(paths)==len(pages),[x['title'] for x in pages.values() if x['path'] not in paths]
    assert len(set(c['id'] for c in cards))==len(cards)
    for card in cards:
        ids={node['id'] for node in card['nodes']}
        assert all(set(route)<=ids for route in card['routes'].values())
        assert card['form']!='一次性' or card['rank']
        for node in card['nodes']:
            a,b=node['lines']
            assert 1<=a<=b<=len(pages[int(node['path'][1:-4])]['content'].split('\n'))
    print(len(paths),len(cards),sum(len(c['nodes']) for c in cards),len(review),Counter(c['bonus'] for c in cards))
    (root/'mods.json').write_text(json.dumps(dict(version='RM3.1',cards=cards,review=review),ensure_ascii=False,indent=2)+'\n',encoding='utf8')
if __name__=='__main__':
    save()
