"""Bind RM3.1 upgrade text to the route that grants it."""
import re
from enhancement_stages import annotate

# One-based branch numbers in source node order. Zero marks shared stages.
ORDER={
 2060:'01112222',1168:'0123412340',1173:'0012340',1188:'001212',
 1236:'000120',1249:'12'*4,274:'000012',96:'0001212',1477:'111122223333',
 1485:'01234567'*5,1054:'001212',1370:'0111222',625:'1122',194:'00012',
 1505:'01234567012345670812345670',
}
EMBEDDED={31,98,201,1683,510,1647,1644,1621,1049}
def split_node(page,n,names,lines):
    a,b=n['lines']
    groups={x:[x] for x in names}
    if page==1049:
        if n['level']!='D':
            index=0 if n['level']=='C' else -1
            n['routes']=[x for x in names if x.split(' · ')[-1].split(' → ')[index]==n['heading']]
            assert n['routes'],n['id']
            return [n]
        groups={x.split(' · ')[0]:[r for r in names if r.startswith(x.split(' · ')[0]+' · ')] for x in names}
    if page==98:
        parts=[re.split('[·与]',x) for x in names]
        groups={key:[x for x,terms in zip(names,parts) if key in terms] for terms in parts for key in terms}
    cuts=[]
    for i in range(a-1,b):
        label=lines[i].strip().split('：')[0]
        if page==31:label=label.split('（')[-1].rstrip('）')
        if label in groups:cuts.append((i+1,label))
    if not cuts:return [n]
    assert {r for _,x in cuts for r in groups[x]}==set(names),n['id']
    tail=next((i+1 for i in range(cuts[-1][0],b) if lines[i].startswith(('梦想之力：','护法妖鬼：','加值转换：'))),b+1)
    if page==510 and n['level']=='C':
        tail=next(i+1 for i in range(cuts[-1][0],b) if lines[i].startswith('天龙八部：'))
    if page==31:tail=cuts[-1][0]+1
    base=dict(n,lines=[a,cuts[0][0]-1],attributes=n['attributes'] if page in (98,1049) else None,options={})
    result=[base]
    for idx,(start,name) in enumerate(cuts):
        end=cuts[idx+1][0]-1 if idx+1<len(cuts) else tail-1
        text=[s.strip() for s in lines[start-1:end] if s.strip()]
        attr=next((s.split('：',1)[1] for s in text if '：' in s and re.search(r'力量|敏捷|耐力|智力|决心|感知|风度|操控|沉着',s) and (s.startswith(name) or '属性：' in s)),None)
        if page==31:attr=text[0].split('：',1)[1].split('。')[0]
        traits='、'.join(s.split('：')[0] for s in text[1:] if '：' in s and '属性：' not in s and len(s.split('：')[0])<24)
        result.append(dict(n,id=n['id']+'@'+str(idx),routes=groups[name],heading=name,
          lines=[start,end],attributes=attr,traits=traits,conversion=None,skills=None,fixed={},options={},free=0))
    if tail<=b:
        result.append(dict(base,id=n['id']+'@shared',lines=[tail,b],traits='',heading='共同效果'))
    return result

def bind(cards,sources,tones):
    split=[]
    for c in cards:
        if not c.get('branches'):continue
        page=int(c['id'].split('.')[0][1:])
        names=[b['name'] for b in c['branches']]
        if page in EMBEDDED:
            rows=[x for n in c['nodes'] for x in split_node(page,n,names,sources[n['path']]['content'].split('\n'))]
            view=dict(c,nodes=rows)
            split.append((c,view))
            continue
        for i,n in enumerate(c['nodes']):
            heading=n['heading'].rstrip('：')
            if page in ORDER:
                order=ORDER[page]
                assert len(order)==len(c['nodes']),page
                index=int(order[i])
                routes=[names[index-1]] if index else []
            else:routes=[x for x in names if x.rstrip('：')==heading]
            if routes:n['routes']=routes
        if page==1246:
            c['nodes'][24]['summary']='「美食力量」传奇耐力带来的生命值按三倍计算。继续提升已选路线。'
            tags={3:'施法强化 移动提升',4:'弹药生成',5:'天生武器强化 伤势稳定',6:'施法强化',
                  8:'范围攻击 近战强化',11:'冲锋强化',12:'治疗',15:'防御削弱',16:'弹药生成 投掷强化',
                  17:'冲锋强化',18:'施法强化',20:'装备强化',21:'动作减免 施法强化',23:'冲锋强化 肉搏强化',
                  24:'能量上限 施法强化',26:'生命上限',27:'施法强化',30:'能量恢复'}
            for idx,t in tags.items():
                n=c['nodes'][idx-1]
                n['effects']=list(dict.fromkeys([x for x in n['effects'] if x!='属性加值']+t.split()))
            c['effects']=list(dict.fromkeys(t for n in c['nodes'] for t in n['effects']))
    colors={}
    annotate([v for _,v in split],sources,colors)
    tones.update(colors)
    for card,view in split:
        card['branchStages']=view['nodes']
        for n in view['nodes']:
            if n['id']=='510-1@shared':
                n['drawbacks']=['失去修真位','黑暗生物判定']
                n['hasDrawback']=True
                n['summary']='开启妖力池与对应等级的妖力通用技能树，变为黑暗生物。本改造与修真不兼容。'
            if n['id']=='510-2@0':n['effects']=['额外伤害','亵渎伤害']
            if n['id']=='510-2@1':n['effects']=['额外攻击','冲锋强化']
            if n['id']=='510-3@1':n['effects']=['防御强化','属性替代']
            if n['id']=='510-4@1':n['effects'].append('位移')
            if n['id'].startswith('31-') and n.get('routes'):
                a,b=n['lines']
                n['summary']=''.join(sources[n['path']]['content'].split('\n')[a-1:b]).removesuffix('Followers')
            if n['id']=='201-1@1':n['effects']=['防御强化','盔甲减值减免']
            if n['id']=='201-1@2':n['effects']=['移动提升','困难地形免疫']
        view['effects']=list(dict.fromkeys(t for n in view['nodes'] for t in n['effects']))
        for key in ('effects','drawbacks','hasDrawback'):card[key]=view[key]
    from enhancement_notes import tone
    tones.update({t:tone(t) for c in cards for t in c['effects']})
