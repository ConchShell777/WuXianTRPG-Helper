"""从 RM3.1 索引提取已核对的强化样本。运行 python build_enhancement_samples.py。"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'books' / 'rm31'
pages = {x['path']: x for x in json.loads((ROOT/'index.json').read_text(encoding='utf8'))['files']}


def page(n):
    return pages[f'n{n}.htm']


# 页号、预期节点、兑换形式、属性加值、技能树、功能标签、路线摘要
specs = [
 (2045,'DCBA','成长','内在',False,'驾驶 危险感知 心灵链接 地球重力限制',
  '提升机械载具驾驶能力，B级获得心灵链接。地球重力圈中耐力相关检定受到2DP内在减值。'),
 (262,'DCB','成长','内在',False,'天生防御 天生武器 滑翔 飞行 石化沉眠',
  'D级获得天生防御、利爪和滑翔飞翼，C级获得飞翔。阳光直射可能触发石化沉眠。'),
 (1489,'DCBAS','成长','内在',False,'体积提升 天生武器 装备限制 复活',
  '体积增加，获得角和蹄，失去鞋袜位。A级百战复生每部影片一次，死亡后下一轮满血复活。S级新增决心。'),
 (989,'DCBAS','成长','内在',False,'天使降临 信仰限制 每日祈祷',
  '每级自由分配属性，各有单项上限。每天须祈祷至少半小时，否则失去天使降临。'),
 (1729,'C','一次性','内在',False,'移动加速 武器改造 攻击限制',
  '仍视为人类。基础移动速度增加10米，非力量攻击检定受到6DP内在减值。'),
 (1055,'DCBAS','成长','增强',False,'思维模板 行为限制 需ST审核',
  '兑换前需提交思想纲领供ST审核。提升决心、沉着，S级新增感知。'),
 (1138,'C','一次性','器械',False,'硬度 部位攻击免疫 天生武器 禁止洗点',
  '身体获得6点硬度，免疫部位攻击，天生武器获得精金特性，已有精金则伤害提高2点。禁止洗点。'),
 (1145,'C','一次性','内在',False,'基因锁 心灵免疫 禁止洗点',
  '解锁检定可进行三次取较好结果，解锁结果再加2。开启基因锁无法获得超凡表现，禁止洗点。'),
 (444,'DCBAS','成长','洞察',False,'黑暗视觉 透视 真实视觉 信仰限制',
  '须具备灵体特性或魔髓能量池。获得黑暗视觉和透视，成为无信者，S级获得真实视觉。'),
 (434,'B','一次性','增强',False,'人类前提 身份改变 主动开启 精灵力刻度',
  '仅限人类兑换，兑换后变为黑暗生物。开启及维持瞳术消耗精灵力刻度。'),
 (435,'C','一次性',None,False,'幻觉免疫 看破变形 透视',
  '免疫幻觉，可看破B级以下的幻觉与变形，能透视不超过B级的障碍物。'),
 (409,'DCBAS','成长',None,True,'主动开启 忍术 轮回眼',
  '开启后使用瞳术能力，S级进化为轮回眼。检定的洞察加值不计入常驻属性。'),
 (1777,'123456789','成长',None,True,'基因锁 意志力 心魔 真元力',
  '第一层开启D级技能树，偶数层提升风度、耐力。第九层可度过心魔并将炁凝练为真元力。'),
 (75,'19','成长',None,True,'分支路线 基因锁 质点',
  '未失去基因锁方可兑换。第一层后分三柱，温和之柱再分三路，第九层汇合。质点允许有条件转向。')
]
cuts = {409:'D级写轮眼技能树：',1055:'基因哲学编辑器',1777:'D级技能树',75:'D级卡巴拉火剑之路技能树'}
header = re.compile(r'^([DCBASdcbas]级?|第[一二三四五六七八九]层)(?:[：:].*)?$',re.M)
attr_re = re.compile(r'(力量|敏捷|耐力|智力|感知|决心|风度|操控|沉着)\s*[+＋](-?\d+)')


def field(s,key):
    m=re.search('^'+key+r'[：:][ \t]*(.*)$',s,re.M)
    return m[1].strip() if m else None


def nodes(n,expected,once=False):
    p=page(n)
    lines=p['content'].split('\n')
    end=lines.index(cuts[n]) if n in cuts else len(lines)
    marks=[]
    for i,line in enumerate(lines[:end]):
        m=header.fullmatch(line.strip())
        if m:
            level=m[1]
            code=str('〇一二三四五六七八九'.index(level[1])) if level.startswith('第') else level[0].upper()
            marks.append((i,code))
    if once:
        assert not marks or [x[1] for x in marks]==[expected]
        marks=[(0,expected)]
    assert ''.join(code for _,code in marks)==expected,(n,marks)
    result=[]
    for j,(start,code) in enumerate(marks):
        stop=marks[j+1][0] if j+1<len(marks) else end
        body='\n'.join(lines[start:stop])
        raw=field(body,'属性')
        fixed={k:int(v) for k,v in attr_re.findall(raw or '')}
        free=re.search(r'(\d+)点属性自由分配',raw or '')
        cap=re.search(r'不超过(\d+)',raw or '')
        assert not raw or raw=='无' or fixed or free,(n,raw)
        node=dict(id=f'{n}-{code}',level=code,heading=lines[start],path=p['path'],
                  lines=[start+1,stop],price=field(body,'价格'),attributes=raw,fixed=fixed,
                  free=int(free[1]) if free else 0,cap=int(cap[1]) if cap else None,
                  pool=field(body,'能量池'),skills=field(body,'技能树'),traits=field(body,'特性'),
                  conversion=field(body,'加值转[换变]'))
        if node['traits']=='':
            node['traits']=body.split('特性：\n',1)[1].splitlines()[0]
        assert node['traits'],node['id']
        if once:
            assert node['price'].startswith(code+'+')
        result.append(node)
    return result


def build(spec):
    n,expected,form,bonus,skills,tags,summary=spec
    p=page(n)
    category=p['dir'].split('/')[1]
    once=form=='一次性'
    stages=nodes(n,expected,once)
    routes={}
    if n==75:
        for branch,levels in [(736,'2345678'),(737,'234'),(738,'2345678'),(2035,'567'),(2036,'5678'),(2037,'567')]:
            stages.extend(nodes(branch,levels))
        for name,parts in [('慈悲之柱',[(736,'2345678')]),('严厉之柱',[(738,'2345678')]),
                           ('偏恩之路',[(737,'234'),(2035,'567'),(736,'8')]),
                           ('均衡之路',[(737,'234'),(2036,'5678')]),
                           ('形偏之路',[(737,'234'),(2037,'567'),(738,'8')])]:
            routes[name]=['75-1']+[f'{num}-{level}' for num,levels in parts for level in levels]+['75-9']
        stages.sort(key=lambda x:x['level'])
    else:
        routes[p['title']]=[x['id'] for x in stages]
    ids={x['id'] for x in stages}
    assert len(ids)==len(stages) and ids==set().union(*routes.values())
    names=list(dict.fromkeys(k for x in stages for k in x['fixed']))
    pools=list(dict.fromkeys(x['pool'] for x in stages if x['pool']))
    if n==75:
        pools=['无']
    if len(pools)>1:
        pools.remove('无')
    first=next((x for x in stages if x['fixed'] or x['free']),None)
    converted=bonus not in (None,'内在')
    if converted:
        assert any(bonus+'加值' in (x['conversion'] or '') for x in stages)
    special=converted and bonus!={'改造':'增强','瞳术':'洞察'}.get(category)
    extra=tags.split()
    if special:
        extra.append('特殊转换·'+bonus)
    if first and any(set(x['fixed'])!=set(first['fixed']) for x in stages if x['fixed']):
        extra.append('属性组合变化')
    allocation='无属性' if not first else '自由分配' if first['free'] else {1:'单属性',2:'双属性'}.get(len(first['fixed']),'多属性')
    notes={75:'仅列常规路线。质点同级或下一级转向须按总纲核对，每级至多一次。',
           989:'天使之尘的分支，另见 n988.htm 总纲。',
           409:'S级能量池栏写无，开启轮回眼仍需查克拉。保留各级原文。',
           434:'精灵力原文为刻度，不归入能量池。',
           1489:'百战复生触发后的永久加值单独保留在效果中。'}
    return dict(id=p['path'],name=p['title'],category=category,directory=p['dir'],
                essence={'魔幻':'魔幻本质'}.get(field(p['content'],'本质'),field(p['content'],'本质')),form=form,rank=expected if once else None,
                bloodClass={2045:'人类',262:'非人类',1489:'黑暗生物',989:'光明生物',1729:'人类'}.get(n),
                human={2045:True,1729:True,262:False,1489:False,989:False}.get(n),
                attributes=names,allocation=allocation,firstAttributeNode=first['id'] if first else None,
                bonus='修行' if category=='修真' else bonus,conversion=('特殊转换' if special else '常规转换' if converted else
                                       '无转换' if bonus else '不适用'),
                pools=pools or None,skillTree=skills,tags=extra,summary=summary,
                note=notes.get(n),routes=routes,nodes=stages)


cards=[build(s) for s in specs]
assert len({c['id'] for c in cards})==len(cards)
assert {c['name'] for c in cards if c['conversion']=='特殊转换'}=={'精金虎骨','歼灭眼'}
out=ROOT/'enhancement-samples.json'
out.write_text(json.dumps(dict(version='RM3.1',sample=True,cards=cards),ensure_ascii=False,indent=2)+'\n',encoding='utf8')
report=['# RM3.1 本源图鉴 · 典型样本','',
        '属性按首次获得时展示，后续新增的属性在各级列出。分配形式是次要筛选，建议默认收起。一次性强化单独标支线，成长型按路线浏览。','',
        '| 强化 | 分类 | 形式 | 首次获得的属性 | 属性加值 | 能量池 | 技能树 |',
        '|---|---|---|---|---|---|---|']
details=[]
for c in cards:
    lookup={x['id']:x for x in c['nodes']}
    first=lookup.get(c['firstAttributeNode'])
    attr=first['attributes'] if first else '无'
    form=c['form']+(c['rank'] or '')
    kind=c['category']+(' · '+c['bloodClass'] if c['bloodClass'] else '')
    pool='、'.join(c['pools'] or ['未注明'])
    bonus=c['bonus'] or '无属性'
    if c['conversion']=='特殊转换':
        bonus='**'+bonus+'（特殊）**'
    report.append(f"| {c['name']} | {kind} | {form} | {attr} | {bonus} | {pool} | {'有' if c['skillTree'] else '无'} |")
    details.extend(['',f"## [{c['name']}]({c['id']})",'',c['summary'],'',
                    ' · '.join([c['allocation'],*c['tags']]),''])
    if c['note']:
        details.extend([c['note'],''])
    for name,route in c['routes'].items():
        if c['category']=='修真':
            assert [lookup[k]['level'] for k in route]==list('123456789')
        if len(c['routes'])>1:
            details.append('- '+name+'　'+' → '.join(f"[{lookup[k]['level']}]({lookup[k]['path']})" for k in route))
    details.append('')
    for x in c['nodes']:
        title=page(int(x['id'].split('-')[0]))['title']
        label=title+' · '+x['heading'] if c['category']=='修真' else x['level']+'级'
        parts=[f"[{label}]({x['path']})",x['price'],x['attributes'],x['traits']]
        details.append('- '+'　'.join(v for v in parts if v))
report.extend(['','能量池未注明与明确写无分开记录。修真属性统一按修行加值记录。卡巴拉各分支独立核对，不合并为一条路线。'])
report.extend(details)
out.with_suffix('.md').write_text('\n'.join(report)+'\n',encoding='utf8')
print(len(cards),sum(len(c['nodes']) for c in cards))
