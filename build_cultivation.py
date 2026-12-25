"""Build the RM3.1 cultivation catalogue. Source line numbers are inclusive, starting at 1."""
from build_enhancement_samples import ROOT, pages, page, cards, field, attr_re
import re
import json

source = {int(k[1:-4]):v for k,v in pages.items() if v['dir'].startswith('资源部分/修真/')}
samples = {int(c['id'][1:-4]):c for c in cards if c['category']=='修真'}
notes = {
 1758:'第八层五行道途任选一项，其余每项 A+8000。集齐五项升至第九层。',1760:'第六层第二个价格字段实际为力量+4、耐力+4，原文不变。',
 1761:'单项兑换，战斗结果决定效果。',1765:'各层属性组合不同，第八层全属性+1。',
 1785:'灵根及虫种存在多套属性，按原文选择。',1794:'练皮、壮筋、锻骨可以兼修，根基有缺会调整实际属性。',
 1789:'常规天关是三选一的被动技能。另有选开天关，属性不计入常规路线。',70:'原文操纵按人物卡操控归类。',
 1778:'第八层未标价格。召唤物的属性不计入角色。',1271:'永劫破坏共通规则见总纲。',
 73:'各层有多种属性方案，按对应分支查看。',77:'C级起分支，另有兼修选开规则。',
 79:'原书倒序编号，同层有多个选项时仅选其一。',1270:'求道与霸道分支互斥。',
 299:'纯化与造化分开记录，纯化另有剑修分支。',1701:'护法可转入觉者，乱法的自在天子不能晋升觉者。详见总纲。',
 1793:'按原文分支核对属性。',1797:'按原文分支核对属性。',71:'序列0条目位于技能树后，另列。',
}
# 非标准标题按正文中主线价格之前的名称定位，排除技能价格。
counts={1764:9,1788:9,1793:9,1794:15,1797:9,70:9,73:9,74:9,77:9,81:9,300:8,301:8,1270:9,1271:9}
groups={299:[299,300,301],1701:[1701,1702,505,506]}
extra={1701:[1704],1270:[1269],1271:[1269]}
cuts={1769:'D级武技',1772:'D级幽影菩提剑技能',1784:'D级技能',1799:'浩渺端水决物品树',81:'灵性修行'}
allattrs='力量 敏捷 耐力 智力 感知 决心 风度 操控 沉着'.split()

def locate(n,lines):
    if n==1761:
        return [0]
    if n in counts:
        return [next(j for j in range(i-1,-1,-1) if lines[j].strip().strip('='))
                for i,l in enumerate(lines) if re.match('价格[：:]',l)][:counts[n]]
    pattern={1766:r'^[DCBAS]\+\d+',1789:r'^[天地].关：',71:'^序列[0-9零]：',
             76:'^序列[0-9零]：',78:'^序列[0-9零]：',83:'^序列[0-9零]：'}
    return [i for i,l in enumerate(lines) if re.match(pattern.get(n,r'^(上清雷法)?第[一二三四五六七八九十][层重]'),l.strip())]

def parse(n):
    p=page(n)
    lines=p['content'].split('\n')
    marks=locate(n,lines)
    if n==1270:
        marks[2]=lines.index('价格：C+1200')
    assert marks and sorted(set(marks))==marks,(n,marks)
    stages=[]
    for j,start in enumerate(marks):
        stop=marks[j+1] if j+1<len(marks) else len(lines)
        for i in range(start+1,stop):
            t=lines[i].strip()
            if (re.fullmatch(r'[^：:。]{0,30}技能树[：:]?',t) and not (n==1270 and t=='技能树：') or
                n in cuts and t.startswith(cuts[n]) or n==1789 and t=='炼体关'):
                stop=i
                break
        text='\n'.join(lines[start:stop])
        price=field(text,'价格')
        if n in (1761,1766):
            price=re.search(r'[DCBAS]\+\d+',text)[0]
        raw=re.findall(r'^属性[：:][ \t]*(.*)',text,re.M)
        if n==1760 and j==5:
            raw=[re.findall('^价格：(.*)',text,re.M)[1]]
        if n in (301,77):
            raw+=re.findall(r'^(?:耐力|操控)\+\d+',text,re.M)
        raw=list(dict.fromkeys(filter(None,raw)))
        original='；'.join(raw)
        normalized=re.sub(r'\+(\d+)(力量|耐力|智力)',r'\2+\1',original.replace('操纵','操控'))
        fixed={a:int(v) for a,v in attr_re.findall(normalized)}
        if '全属性+1' in original:
            fixed=dict.fromkeys(allattrs,1)
        free=re.search(r'(\d+)点?属性自由分配',original)
        cap=re.search(r'(?:不超过|上限为?)(\d+)',original)
        uncertain=(n in (73,1785) or n==77 and j>1 or n==1794 and j<10 or
                   n in (1793,1797) and len(raw)>1 or n==1789 and j>=9 or '特殊' in original)
        options=list(fixed) if uncertain else []
        traits=field(text,'特性')
        if (n,j)==(1759,4):
            traits=field(text,'效果')
        if (n,j)==(1782,8):
            traits=field(text,'特殊性')
        if traits=='':
            traits=next(iter(re.findall(r'^特性[：:]\n(.+)',text,re.M)),None)
        level=j+1+{300:1,301:1,1702:2,505:2,506:2}.get(n,0)
        heading='活动之一（标题错位）' if n==1270 and j==2 else lines[start].strip()
        stages.append(dict(id=f'{n}-{level}',level=str(level),path=p['path'],heading=heading,
            lines=[start+1,stop],price=price,attributes=original or None,fixed={} if uncertain else fixed,
            conditional=options,free=int(free[1]) if free else 0,cap=int(cap[1]) if cap else None,
            meter=field(text,'刻度'),requirement=field(text,'前提'),
            traits=traits,pool=field(text,'能量池'),skills=field(text,'技能树'),conversion=None))
    return stages

def make(n):
    p=source[n]
    parts=groups.get(n,[n])
    stages={k:parse(k) for k in parts}
    flat=sum(stages.values(),[])
    name=p['dir'].split('/')[-1] if n in groups else p['title']
    if n in (1270,1271):
        name='永劫破坏·'+name
    ids=lambda k:[x['id'] for x in stages[k]]
    routes={name:ids(n)}
    if n in groups:
        routes={page(k)['title']:ids(n)+ids(k) for k in parts[1:]}
        if n==1701:
            routes['护法'].append(ids(1702)[-1])
    if n in (79,1794):
        routes={}
    if n==1789:
        routes={'地关':ids(n)[:9]}
        for i,x in enumerate(flat[9:]):
            x['kind']='被动技能（三选一）' if i<3 else '选开'
    if n in samples:
        return samples[n]
    full='\n'.join(page(k)['content'] for k in parts)
    attrs=list(dict.fromkeys(a for x in flat for a in x['fixed']))
    first=next((x for x in flat if x['fixed'] or x['free'] or x['conditional']),None)
    special=any(x['conditional'] or x['attributes']=='特殊' for x in flat)
    allocation=('特殊分配' if special or n==79 else '无属性' if not first else '自由分配' if first['free']
                else {1:'单属性',2:'双属性'}.get(len(first['fixed']),'多属性'))
    pools=list(dict.fromkeys(x['pool'] for x in flat if x['pool']))
    if len(pools)>1 and '无' in pools:
        pools.remove('无')
    if n==79:
        pools=['无']
    skills=[x['skills'] for x in flat if x['skills']]
    tree=any(x!='无' for x in skills) or bool(re.search(r'^[^：:。\n]{1,26}技能树[：:]?$',full,re.M)) or n==1701
    tags=[]
    if special or not routes or n in (1270,299,1701):
        tags.append('分支或条件需核对')
    if len({frozenset(x['fixed']) for x in flat if x['fixed']})>1:
        tags.append('属性组合变化')
    if any(x['free'] for x in flat):
        tags.append('自由分配')
    if '负特性' in full:
        tags.append('含负特性')
    if '全属性+1' in full:
        tags.append('全属性')
    if n==1761:
        tags.append('单项兑换')
    return dict(id=p['path'],name=name,category='修真',directory=p['dir'],essence=field(full,'本质'),
        form='单项' if n==1761 else '成长',rank=None,bloodClass=None,human=None,attributes=attrs,
        allocation=allocation,firstAttributeNode=first['id'] if first else None,bonus='修行',conversion='不适用',
        pools=pools or None,skillTree=True if tree else False if skills else None,tags=tags,
        summary=None,note=notes.get(n),routes=routes,nodes=flat)

catalog=[]
used=set()
for n in source:
    if n in used or n in (1269,1704):
        continue
    card=samples[n] if n in samples else make(n)
    card['system']=source[n]['dir'].split('/')[2]
    card['references']=[page(k)['path'] for k in extra.get(n,[])]
    used.update(extra.get(n,[]))
    for x in card['nodes']:
        used.add(int(x['path'][1:-4]))
    catalog.append(card)
assert used==set(source),set(source)-used
for c in catalog:
    ids={x['id'] for x in c['nodes']}
    assert c['bonus']=='修行' and len(ids)==len(c['nodes'])
    for route in c['routes'].values():
        assert set(route)<=ids and len(set(route))==len(route)
    for x in c['nodes']:
        assert x['price'] or x['id']=='1778-8',x['id']
        if x['attributes'] and x['attributes']!='无' and not (x['fixed'] or x['free'] or x.get('conditional')):
            print('attr',c['name'],x['attributes'][:30])
print(len(catalog),sum(len(c['nodes']) for c in catalog))
out=ROOT/'cultivation.json'
out.write_text(json.dumps(dict(version='RM3.1',cards=catalog),ensure_ascii=False,indent=2)+'\n',encoding='utf8')

def link(title,path):
    assert (ROOT/path).is_file(),path
    return f'[{title}]({path})'

report=['# RM3.1 修真索引','',
        '全部属性按修行加值记录。表中列出各层出现的固定属性，不能直接相加。条件项、选开和分支另列，技能、召唤物及临时检定不计入常驻属性。',
        '点击名称或层级查看规则书原页。未注明表示没有提取到明确字段。','']
details=[]
for system in ('东方修真','西方修真'):
    subset=[c for c in catalog if c['system']==system]
    report.extend([f'## {system}（{len(subset)}）','',
        '| 强化 | 固定属性或分配方式 | 能量池 | 技能树 | 提示 |','|---|---|---|---|---|'])
    for c in subset:
        title=link(c['name'],c['id'])
        attrs='、'.join(c['attributes']) or c['allocation']
        if len(c['attributes'])==9:
            attrs='含全属性'
        tree={None:'未注明',True:'有',False:'无'}[c['skillTree']]
        pools='、'.join(c['pools'] or ['未注明'])
        report.append(' | '.join(['',title,attrs,pools,tree,'、'.join(c['tags']),'']))
        details.extend(['',f'### {title}',''])
        if c['note']:
            details.extend([c['note'],''])
        for ref in c['references']:
            details.append(link(pages[ref]['title'],ref))
        if len(c['routes'])>1:
            details.extend(['常规路线有'+'、'.join(c['routes'])+'。',''])
        details.extend(['| 层级或阶段 | 价格 | 本级属性 | 特性原文摘录 |','|---|---|---|---|'])
        for x in c['nodes']:
            label=x['heading']
            if x['path']!=c['id']:
                label=pages[x['path']]['title']+' · '+label
            if x.get('kind'):
                label=x['kind']+' · '+label
            label=link(label,x['path'])
            raw=x['attributes'] or '—'
            if x.get('conditional'):
                raw='条件项 · '+raw
            details.append(' | '.join(['',label,x['price'] or '未注明',raw,x['traits'] or '见原文','']))
    report.append('')
out.with_suffix('.md').write_text('\n'.join(report+['## 各层摘录']+details)+'\n',encoding='utf8')
