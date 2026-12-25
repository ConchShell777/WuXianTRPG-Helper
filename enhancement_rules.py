"""RM3.1 强化卡的规则校正。索引只含常规节点，原文链接始终指向完整规则页。"""
import re
from itertools import combinations
from collections import defaultdict

DEFAULT = dict(D='D+600', C='C+1200', B='B+3600', A='A+7200', AA='AA+10800', S='S+14400')
# n2016.htm 撰写规则 · 改造模板
MOD_DEFAULT = dict(D='D+500', C='C+1000', B='B+2000', A='A+4000', S='S+8000')
# 人工核对过的选开节点。不能按 S 级或「选开」字样整页排除。
ORIGINAL_ONLY = {
    1181:'圣体小成',1195:'先天道体圣胎',1208:'大成霸体',7:'穿越银匙之门',
    99:'闪烁万劫',101:'碎裂星辰',216:'利维坦',459:'他人所塑造的自我',
    1639:'超高校级的希望',
}
IDENTITY={
 277:('人类','非人类','D级仍为人类，C级开始不再视为人类'),
 276:('非人类','光明生物','兑换时选定煌环，光为光明生物，暗为黑暗生物，其他为非人类'),
 1576:('非人类','人类','仅在计算前提时视为人类，兼有光明与黑暗生物的负面效果'),
 1188:('人类','非人类','D级为人类，C级选择暗裔化身后为非人类'),
 1245:('非人类','人类','兑换时选母胎血脉，人类分支视为人类，其他分支为非人类'),
 48:('黑暗生物','人类','默认黑暗生物，选开混血版为人类并失去黑暗生物特性'),
 115:('光明生物','人类','D级为光明生物，东方背景可视为混血人类，B级起剧情视为光元素生物'),
 1243:('非人类',None,'高阶狐疑特性仅在剧情中同时视为人类与兽人'),
}
# 编号是各卡片内部从 0 开始的节点顺序。
PATHS={
 2060:{'科技':[0,1,2,3],'士兵':[0,4,5,6,7]},
 1249:{'主头·力量头':[0,2,4,6],'副头·聪明头':[1,3,5,7]},
 1505:{**{name:[0,i,8,i+8,16,i+17,25] for i,name in enumerate('Monk Hunter Artificer Spearmaster Gourmand Rivulet Saint'.split(),1)},
       'Survivor → Enot':[0,8,16,17,25]},
 1624:{name:[0,i,4,5] for i,name in enumerate(['李杀神','王诛魔','刘斩仙'],1)},
 1168:{x:[0,i,i+4,9] for i,x in enumerate('青龙 白虎 朱雀 玄武'.split(),1)},
 1188:{'暗影刺客':[0,1,2,4],'暗裔化身':[0,1,3,5]},
 96:{'光明圣堂武士':[0,1,2,3,5],'黑暗圣堂武士':[0,1,2,4,6]},
 1173:{x:[0,1,i,6] for i,x in enumerate(['重剑','短刃','血质','奥秘'],2)},
 1236:{'神裔':[0,1,2,3,5],'魔裔':[0,1,2,4,5]},
 1477:{x:list(range(i*4,i*4+4)) for i,x in enumerate(['西之莉芙路','南之露西爱拉','北之伊斯雷'])},
 1054:{'战列舰':[0,1,2,4],'正航':[0,1,3,5]},
 274:{'教皇':[0,1,2,3,4],'告死天使':[0,1,2,3,5]},
 194:{'雷维翁英雄':[0,1,2,3],'雷灭卿（选开）':[0,1,2,4]},
 625:{'传送核心':[0,1],'生物场':[2,3]},
}
def stats(s):
    s=re.sub(r'\+(\d+)(力量|敏捷|耐力|智力|决心|感知|风度|操控|沉着)',r'\2+\1',s)
    return {a:int(v) for a,v in re.findall(r'(力量|敏捷|耐力|智力|决心|感知|风度|操控|沉着)\s*(?:[+＋]|获得)\s*(\d+)',s.replace('操纵','操控'))}


def unique(xs):
    return list(dict.fromkeys(xs))


def price_node(x,category,lines):
    k=int(x['path'][1:-4])
    i=int(x['id'].split('-')[-1])-1 if category!='瞳术' else 0
    level=x['level']
    start,end=x['lines']
    block=lines[start-1:end]
    price=x.get('price')
    source='原文'
    if category=='血统':
        # 附属技能或物品的价格不能作为该级血统价格。
        near=[]
        for l in block:
            if l.startswith(('特性：','特殊：','技能树：','描述：')):break
            near.append(l)
        found=re.search(r'^(?:价格[：:]?\s*|[DCBAS]+级[：:]\s*)?([DCBAS]+\s*[+＋]\s*\d+)', '\n'.join(near),re.M|re.I)
        if found:
            price=re.sub(r'\s','',found[1]).replace('＋','+').upper()
        elif price and (not price.startswith(level) or '价格：'+price not in near):
            price=None
    if k==1054:
        level='DCBBAA'[i]
        price=dict(D='D+500',C='C+1000',B='B+2000',A='A+4000')[level]
        x['heading']=['驱逐舰','巡洋舰','战列巡洋舰','轻航','战列舰','正航'][i]+'改造'
        source='舰型标题'
    if k in (1049,1053):
        level=('DCCCBBBBAAAA' if k==1049 else 'DDDCCBBAASS')[i]
        price=level+'+'+str((1000 if k==1049 else 500)*2**'DCBAS'.index(level))
        source='同级共用'
    if k in (165,1052) and not price:
        m=re.search(r'级[：:]([DCBAS]+\+\d+)', '\n'.join(block))
        if m:price=m[1]
    if k==255 and i==0:
        price='C+2000'
        x['requirement']='另购狼之螺旋（1000点）'
    if not price and category in ('血统','瞳术') and level in DEFAULT:
        price=DEFAULT[level]
        source=category+'默认'
    if not price and category=='改造' and level in MOD_DEFAULT:
        price=MOD_DEFAULT[level]
        source='改造默认'
    x.update(price=price,level=level,priceSource=source if price else '未注明')


def split_cards(c,k,lines):
    nodes=c['nodes']
    if k==733:
        nodes=[]
        starts=[i for i,l in enumerate(lines) if l.startswith('价格：')]+[len(lines)+1]
        for i,(start,end) in enumerate(zip(starts,starts[1:]),1):
            fields=dict(l.split('：',1) for l in lines[start:end-1] if '：' in l)
            raw=fields.get('属性','')
            price=fields['价格']
            nodes.append(dict(id=f'733-{i}',level=price[0] if '+' in price else None,path=c['id'],
                lines=[start,end-1],price=price,priceSource='原文',attributes=raw or None,
                fixed=stats(raw),free=0,cap=None,skills=None,pool=None,traits=fields.get('特性'),
                requirement=fields.get('先决条件'),slot=fields.get('部位'),conversion=None,
                bonus='增强' if '增强加值' in raw else None))
    anchors=[i for i,l in enumerate(lines) if l.startswith('价格：')][:len(nodes)]
    assert len(anchors)==len(nodes)
    headings=[]
    for i in anchors:
        j=next(t for t in range(i-1,-1,-1) if lines[t].strip())
        headings.append(j)
    for i,(j,x) in enumerate(zip(headings,nodes)):
        name=lines[j].strip()
        if k==1627 and i==0:
            name='基础萌化'
            j=0
        if k==1639:
            assert name.startswith('超高校级'),name
        stop=headings[i+1] if i+1<len(headings) else x['lines'][1]
        x.update(heading=name,lines=[j+1,stop])
        if k==1639 and i==len(nodes)-1:
            continue
        fixed=list(x['fixed'])
        tree=x['skills']
        tags=[c['name']]
        bonus=x.get('bonus') or ('内在' if fixed or x['free'] else None)
        conversion={None:'不适用','内在':'无转换','增强':'常规转换'}.get(bonus,'特殊转换')
        hint={1639:'按支线逐级解锁，同级属性取高，跨级叠加。',1627:'追加项目须先购买基础萌化。',734:'雷兽能力组，核对部位及前提。',
              733:'显性与隐性植入互斥，隐性属性持续生效，强化继承基础改造的部位与植入方式。'}[k]
        if k==1639:
            x['requirement']=next(l[3:] for l in lines if l.startswith('前提：'))
        if k==733:
            tags.append('附属强化' if '强化' in name else '基础改造')
            if x['slot']:tags.append(x['slot'])
        yield dict(c,id=c['id']+'#'+x['id'],parent=c['name'],name=name,nodes=[x],form='独立项目',
                   rank=x['level'],attributes=fixed,firstAttributeNode=x['id'] if fixed or x['free'] else None,
                   allocation='自由分配' if x['free'] else {0:'无属性',1:'单属性',2:'双属性'}.get(len(fixed),'多属性'),
                   tags=tags,bonus=bonus,conversion=conversion,conditional=x.get('conditional',[]),
                   routes={name:[x['id']]},skillTree=tree!='无' if tree else None,
                   pools=[x['pool']] if x['pool'] else None,requirement=x.get('requirement'),
                   note=hint if i or k!=1627 else None)


def enrich(c,k,lines):
    ns=c['nodes']
    tags=c['tags']
    if k==1053:
        ns[1]['lines'][1]=ns[2]['lines'][1]
        ns.pop(2)  # 汇编器的描述后重复写了一次「属性：无」。
        titles=['工具·丑恶','汇编器·不安定','基因组·贪欲','磁盘·无感动','存取·残酷','档案·色欲','壳层·拒绝','别名·愚钝','内核·无神论','杀手·物质主义']
        for x,title in zip(ns,titles):x['heading']=title
        c['note']='每级两项必须全部购买才可升级。数据覆盖同时只能登录一项。'
        c['routes']={c['name']:[x['id'] for x in ns]}
    if k in (942,943,944):
        c['routes']={c['name']:[x['id'] for x in ns]}
    if 941<=k<=945:
        c['note']='按魔物娘总纲，每层默认选一种，允许改变进化方向。兼修只在选开规则下生效。'
    if k==1249:
        c['note']='主副头分别兑换，双头模式需要ST和全员同意。'
    if k==194:
        ns[-1]['optional']=True
        ns[-1]['requirement']='亲手或间接的杀害死过队友'
    if k==274:
        c['note']='选开时兑换S级需要起源：流动或起源：稳定。'
    if k==485:
        c['note']='按支线从低到高购买，同级购买顺序自选。'
    if k in (22,508,941,945,485,1049):
        title_lines=[lines[i-1].strip() for i,l in enumerate(lines) if l.startswith('属性：')]
        if k==508:title_lines=[lines[i-1].strip() for i,l in enumerate(lines) if l.startswith('价格：')]
        if k==1049:title_lines[0]='星际陆战队新兵'
        for x,title in zip(ns,title_lines):
            if k!=485:x['heading']=title
            if k==508:
                x['dynamic']=re.findall(r'(..)\+X',x['attributes'])
                x['dynamicValues']={'D':2,'C':3,'B':4,'A':6,'S':8}
        if k==508:
            c['note']='每级限选一项，所有已购项目的 X 同步取当前等级数值。'
        if k==22:c['note']='同级默认选一，兼购叠加为选开。'
    if k==98:
        ns[0]['options']={'巨兽':{'力量':2},'猎手':{'敏捷':2}}
        ns[1]['options']={l.split('：')[0]:stats(l) for l in lines if re.fullmatch(r'.{4}：..\+3',l)}
        ns[1]['choose']=2
    if k in ORIGINAL_ONLY and k!=1639:
        last=ns.pop()
        assert 'S' in last['level']
        c['originalOnly']=[ORIGINAL_ONLY[k]]
        tags[:]=[t for t in tags if t not in ('属性组合变化','含选开规则','模拟','含负特性')]
        if len({tuple(sorted(x['fixed'])) for x in ns})>1:tags.append('属性组合变化')
        if '负特性' in '\n'.join(lines[:last['lines'][0]-1]):tags.append('含负特性')
        c['routes']={c['name']:[n['id'] for n in ns]}
        c['pools']=unique(n['pool'] for n in ns if n['pool']) or None
        if c['pools'] and len(c['pools'])>1 and '无' in c['pools']:c['pools'].remove('无')
        if all(n.get('skills')=='无' for n in ns):c['skillTree']=False
        if k in (1181,1195,1208,7):
            tags[:]=[t for t in tags if t not in ('分支或条件需核对','特殊分配')]
            c['allocation']={1:'单属性',2:'双属性'}.get(len(ns[0]['fixed']),'多属性')
    if k in IDENTITY:
        base,other,note=IDENTITY[k]
        c.update(bloodClass=base,bloodClasses=[base],human=base=='人类',
                 identityClasses=[base,other] if other else [base],identityHint=note)
        c['tags']=tags=[note]+[t for t in tags if t!='特殊身份']
        if k==276:c['identityClasses'].append('黑暗生物')
    if k in (1848,943,1856):
        kind='光明生物' if k==1856 else '黑暗生物'
        c.update(bloodClass=kind,bloodClasses=[kind],human=False)
    if k in (170,880):
        for i,x in enumerate(ns,1):
            x['heading']=('第'+str(i)+'层' if k==170 else '危险等级 '+str(i))+' · '+x['level']+'级'
        c['routes']={c['name']:[n['id'] for n in ns]}
    if k in PATHS:
        c['routes']={name:[ns[i]['id'] for i in seq] for name,seq in PATHS[k].items()}
    if k in (1246,1485):
        stride=6 if k==1246 else 8
        routes={}
        for i in range(1,stride):
            title=ns[i]['heading'].strip('：')
            routes[title]=[x['id'] for j,x in enumerate(ns) if j%stride in (0,i)]
        c['routes']=routes
    if k in (485,1624):
        titles=[lines[i-1].strip() for i,l in enumerate(lines) if l.startswith('价格：')]
        for name,x in zip(titles,ns):
            x['heading']=name
            body=lines[x['lines'][0]-1:x['lines'][1]]
            for i,l in enumerate(body[:-1]):
                if l.startswith('属性：') and re.match(r'^(力量|敏捷|耐力|智力|感知|决心|操控|风度|沉着)\+\d+$',body[i+1]):
                    x['attributes']+=' '+body[i+1]
                    x['fixed'].update(stats(body[i+1]))
    if k in (1646,184,1686,171,889):
        cond={1646:['力量','敏捷'],184:['风度']}.get(k,[])
        c.update(conditional=cond,bonus='器械' if cond else None,allocation='条件属性' if cond else '无属性',
                 conversion='特殊转换' if cond else '不适用')
        tags.append({1646:'穿战姬甲生效',184:'穿极制服生效',1686:'仅增强载具',171:'临时能量加值',889:'无固定属性'}[k])
        if cond:tags.append('特殊转换·器械')
        for x in ns:
            x['fixed']={}
            x['conditional']=cond
            x['bonus']=c['bonus']
    if k==1751:
        ns[0]['options']={'力量':{'力量':2},'敏捷':{'敏捷':2}}
    if k==1245:
        ns[0]['options']={race+'·'+a:{a:2} for race,pair in zip(['人类','精灵','矮人','兽人'],
            [('智力','操控'),('敏捷','风度'),('力量','沉着'),('力量','决心')]) for a in pair}
    for x in ns:
        body=lines[x['lines'][0]-1:x['lines'][1]]
        if k in (201,510,1621,1683):
            x['options']={body[i-1].strip():stats(l) for i,l in enumerate(body) if l.startswith('——属性：')}
        if k in (1647,1644):
            choices={l.split('：')[0]:stats(l) for l in body if re.match(
                r'^(?:发条骑士|绒布巫师|纸片天使|积木怪兽（嘎呜）|救世骑士|救世巫师|救世天使|救世积木龙|[羽甲鳞尾]赫)：(?:.{2}(?:获得|\+)|\+)',l)}
            if k==1647 and x['level']=='S':
                rename=dict(zip(['救世骑士','救世巫师','救世天使','救世积木龙'],['发条骑士','绒布巫师','纸片天使','积木怪兽（嘎呜）']))
                choices={rename[key]:v for key,v in choices.items()}
            if choices:x['options']=choices
    if k==255:
        for x in ns:
            x['fixed'].update(stats(x['attributes'].replace('耐久','耐力')))
        c['note']='C级须另购狼之螺旋（1000点）。原文耐久按耐力索引。'
    if k==31:
        for x in ns:
            x['options']={key.split('（')[-1].rstrip('）'):val for key,val in x['options'].items()}
    branches=defaultdict(list)
    for x in ns:
        for name,vals in x.get('options',{}).items():
            branches[name].extend(vals)
    if not branches and len(c['routes'])>1:
        for name,ids in c['routes'].items():
            for x in ns:
                if x['id'] in ids:branches[name].extend(x['fixed'])
    if k==98:
        branches={a+'·'+'与'.join(pair):list(v)+[attr for b in pair for attr in ns[1]['options'][b]]
                  for a,v in ns[0]['options'].items() for pair in combinations(ns[1]['options'],2)}
    if branches:
        if any(x.get('options') for x in ns):
            common={a for x in ns for a in x['fixed']}
        else:
            common=set.intersection(*(set(v) for v in branches.values()))
        c['branches']=[dict(name=name,attributes=unique([a for a in allfixed(ns) if a in common]+vals))
                       for name,vals in branches.items()]
        c['allocation']='特殊分配'
        tags.append('分支可选')
    if k in (508,22,941,945,485,1049):
        c['branches']=[dict(name=x['heading'],attributes=unique(list(x['fixed'])+x.get('dynamic',[])),level=x['level'],node=x['id']) for x in ns]
        c['branchMode']='按级选择' if k!=485 else '同级可兼购'
    if k==1049:
        # D级战团风格和C级分支分别选择。灰骑士须有精神力天赋，且不能来自血天使。
        styles={l.split('：')[0]:stats(l) for l in lines[:39] if re.match(r'^.{1,8}：..\+1',l) and not l.startswith('属性')}
        assert len(styles)==7
        ns[0]['options']=styles
        for x in ns:
            start,end=x['lines']
            for i in range(start-1,end-1):
                if lines[i].startswith('属性：') and re.match(r'^..\+\d',lines[i+1]):
                    x['attributes']=lines[i][3:]+' '+lines[i+1]
                    x['fixed'].update(stats(lines[i+1]))
        tracks={'血天使':[1,4,8],'黑暗圣殿武士':[2,5,9],'太空野狼':[3,6,10],
                '黑暗圣殿武士 → 灰骑士':[2,7,11],'太空野狼 → 灰骑士':[3,7,11]}
        c['routes']={t:[ns[i]['id'] for i in [0]+idx] for t,idx in tracks.items()}
        c['branches']=[dict(name=style+' · '+t,attributes=unique(list(v)+allfixed([ns[i] for i in [0]+idx])))
                       for style,v in styles.items() for t,idx in tracks.items()]
        c['note']='C级锁定分支。具有精神力天赋且未选择血天使时，B级转为灰骑士。'
        c.pop('branchMode')
    if k==1245:
        for b in c['branches']:
            b['bloodClass']='人类' if b['name'].startswith('人类') else '非人类'
    if k==1188:
        for b in c['branches']:
            b['bloodClass']='非人类' if b['name']=='暗裔化身' else '人类'
    c['attributes']=unique(allfixed(ns)+[a for branch in c.get('branches',[]) for a in branch['attributes']])
    if k in (201,510,1621,1683,1644,1647,31):
        c['firstAttributeNode']=next((x['id'] for x in ns if x['fixed'] or x.get('options')),None)


def allfixed(ns):
    return unique(a for x in ns for a in x['fixed'])


def prepare(cards,review,pages):
    result=[]
    for c in cards:
        k=int(c['id'][1:].split('.')[0])
        lines=pages[k]['content'].split('\n')
        for x in c['nodes']:
            price_node(x,c['category'],pages[int(x['path'][1:-4])]['content'].split('\n'))
        if k in (1639,1627,734,733):
            result.extend(split_cards(c,k,lines))
        else:
            enrich(c,k,lines)
            result.append(c)
    cards[:]=result
    done={456,468,1181,1195,1208,7,1243,1245,1188,48,115,1054,170,880,1751,1686,1646,184,171,889,
          201,510,1644,1647,1168,96,1477,1173,1236,274,194,625,1639,1627,734,31,1246,1485}
    done.update([98,1505,2060,1249,22,941,942,943,944,945,485,1053,1621,1683,1624,508,1049,733])
    review[:]=[r for r in review if int(r['path'][1:-4]) not in done]
    for c in cards:
        if int(c['id'][1:].split('.')[0]) in done:
            c['tags']=[v for v in c['tags'] if v!='分支或条件需核对']
            if c.get('note') and '需核对' in c['note']:c['note']=None
