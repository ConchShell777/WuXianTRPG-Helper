"""Stage annotations from the inclusive source line ranges of RM3.1 nodes."""
import re
from enhancement_notes import tone

MATCH={
    '禁止洗点':'不能洗点|无法洗点|禁止洗点|不可洗点','信仰限制':'信仰导向',
    '装备限制':'不能穿|无法穿|不可穿|无法装备','失去基因锁':'失去.{0,6}基因锁',
    '复活限制':'无法复活|不能复活|复活价格',
}
import stage_combat, stage_guard, stage_sense, stage_costs

# Only explicit effect categories may enter the filter. Never promote a trait title.
RULES={
 '飞行':r'获得.{0,42}飞行(?:速度|能力|移动|机动)|(?:可以|能够|允许你).{0,10}飞行|飞行速度(?:提升|增加|为|等同)|机动性为',
 '移动提升':r'(?:陆行|移动|奔跑|行走)速度(?:永久|额外|再|得到|获得|将|均|直接|可以|基础|上限){0,3}(?:增加|提高|提升|翻倍|加倍|[+＋])|(?:增加|提高|提升|获得).{0,10}米.{0,4}移动速度',
 '额外动作':r'额外(?:获得|拥有|得到|进行|执行|使用|的|一个|一次|一|[0-9两二三四五]+|个|再|做出|做|采取){1,6}(?:标准|迅捷|移动|反射|整轮|自由)?动作|(?:获得|拥有|增加).{0,8}额外的?.{0,3}动作|额外进行一次移动',
 '动作减免':r'(?:改为|变为|缩短为|减少为|降低为)(?:一个|一次)?(?:迅捷动作|自由动作|移动动作|无需动作)|动作.{0,4}降低一(?:个)?等级',
 '先攻提升':r'先攻.{0,10}(?:增加|提高|提升|加值|附加成功|[+＋])|获得.{0,12}先攻加值',
 '传送':r'(?:你可以|你能够|你获得|你将自己|你立即).{0,18}(?:瞬移|传送至|传送到|瞬间移动|传送能力)|(?:你|自身)传送(?:到|至)',
 '水下行动':r'水下呼吸|水中呼吸|获得.{0,25}游泳速度|在水[中下].{0,8}(?:自由|正常)(?:行动|呼吸|移动)',
 '穿墙':r'可以.{0,8}穿[过越透].{0,5}(?:障碍物|墙壁|固体)',
 '攀爬':r'获得.{0,25}攀爬速度|可以.{0,6}在.{0,8}墙壁上.{0,4}(?:移动|行走)',
 '属性替代':r'(?:力量|敏捷|耐力|感知|智力|决心|沉着|操控|风度)(?:值)?(?:代替|替代|取代|来代替|来替代)',
 '属性自由分配':r'自由分配.{0,8}属性|属性.{0,8}自由分配',
 '属性上限突破':r'突破.{0,8}属性上限|属性上限.{0,5}(?:提高|增加|突破)',
 '技能提升':r'技能.{0,6}(?:提升|提高|增加)[一二三123]级|技能等级[+＋]|技能上选择.{0,5}提升',
 '附加成功':r'获得.{0,18}附加成功|附加成功[+＋]',
 '能量恢复':r'(?:恢复|回复|回满).{0,18}(?:能量|源能|真元力|真气|魔力|法力|灵力)|能量恢复速度.{0,3}(?:提升|提高)',
 '能量上限':r'(?:能量池?|源能|真元力|真气|魔力|法力|灵力)(?:值|池)?上限.{0,6}(?:增加|提高|提升|加值|翻倍|[+＋])',
 '意志力恢复':r'(?:回复|恢复|重获).{0,10}意志力',
 '召唤':r'(?:你可以|你能够|你将|你能|你获得|可以使用).{0,18}召唤|召唤出',
 '分身':r'(?:创造|制造|产生|生成|获得|形成|召唤).{0,12}分身',
 '变身':r'(?:你可以|你能够|你能|你将|你获得).{0,14}(?:变身|变化为|变形为|变成|化身为)|进入.{0,10}形态',
 '体积提升':r'体[型积].{0,6}(?:增加|提升|提高|变大|[+＋])',
 '装备强化':r'(?:武器|护甲|装备).{0,8}(?:获得|增加).{0,12}(?:特性|硬度|破甲|伤害加值)',
 '施法强化':r'(?:施法|法术).{0,10}(?:附加成功|加值|难度降低|消耗降低|等级提高)',
 '能耗降低':r'(?:能量|魔力|真气|法力|能耗).{0,6}(?:消耗减|消耗降|消耗降低|消耗减半|减半)',
 '寿命延长':r'寿命.{0,6}(?:延长|增加|无限|翻倍)|不再衰老|免疫衰老',
}
RULES={k:re.compile(v) for k,v in RULES.items()}
META=re.compile(r'^(?:属性.{0,4}|价格|需求|前提|条件|本质|特性|特殊|描述|技能树|能量池|先决条件|兑换价格|加值类型)[:：]')
ACTION=re.compile('获得|拥有|可以|能够|使得|免疫|增加|提升|额外|恢复|无法|不能|消耗|忽略|降低|变为|受到|每当|视为|检定|豁免|伤害|加值|成功数')

# Manually checked effects not reliably captured by a single sentence.
REVIEWED = {
    '1554-15':'水下行动','1557-4':'能量上限 能量恢复','1557-5':'能量上限 能量恢复',
    '1561-1':'武器收纳','1561-2':'武器收纳','1561-3':'装备供能','1561-4':'无需睡眠',
    '1561-5':'破甲 肉搏强化','1561-6':'能量上限 能量恢复','1524-1':'改造容量提升',
    '1527-1':'燃烧免疫','1532-1':'飞行机动提升','1532-2':'免疫措手不及',
    '733-4':'腐蚀伤害','733-5':'持续伤害','733-6':'毒素强化','733-7':'毒素强化',
    '733-8':'属性伤害恢复','733-9':'麻痹','733-10':'剧痛','733-21':'掘地移动',
    '1627-5':'获得装备','1627-6':'额外瞳术','626-7':'伪装','626-8':'语言理解',
    '626-9':'生命上限 部位攻击免疫','626-10':'能量上限','626-14':'强制命中',
    '626-15':'成功率调整','626-19':'随机强化','173-1':'领域展开 环境免疫',
    '173-3':'神格提升','1116-1':'专长获取','1146-1':'攻击强化 附加成功',
    '415-D':'属性加值','680-C':'隐匿','681-C':'视野共享','682-C':'伪装',
    '684-C':'记忆保护','685-D':'过去回溯','687-C':'灵体化 附身',
    '1525-5':'时间停止','614-1':'能量恢复','614-4':'环境适应','418-A':'过去回溯',
    '429-D':'预知','462-C':'识破幻术','462-B':'视距提升','437-S':'施法强化',
    '1797-9':'神格提升','1799-9':'神格提升','1802-9':'神格提升',
}
def digest(lines,n,names):
    candidates=[]
    for line in lines:
        line=line.strip()
        if not line or META.match(line) or line==n['heading']:continue
        label,sep,body=line.partition('：')
        title=label if sep and len(label)<=20 else ''
        for sentence in re.split('(?<=[。！？])',body if title else line):
            if not ACTION.search(sentence) or len(sentence)<6:continue
            score=3*any(name in title for name in names)+2*bool(title)+int(len(sentence)<=96)
            score+=2*bool(re.search(r'获得|免疫|消耗|[+＋]\d|豁免|检定',sentence))
            candidates.append((score,title,sentence))
            break
    if candidates:
        parts=[]
        for _,title,sentence in sorted(candidates,key=lambda x:-x[0]):
            if parts and (not title or len(parts[0])+len(sentence)>125):continue
            parts.append(('「'+title+'」' if title else '')+sentence)
            if len(parts)==2:break
        text=''.join(parts)
        return text if len(text)<=145 else text[:140]+'…'
    return ' · '.join(str(n.get(k)) for k in ('traits','attributes','skills','pool') if n.get(k) not in (None,'','无','无。')) or n.get('heading') or n['price']

def annotate(cards,sources,tones):
    tones.clear()
    pages={k:v['content'].split('\n') for k,v in sources.items()}
    for c in cards:
        rank=''
        nodes=[n for n in c['nodes'] if not n.get('optional')]
        for n in nodes:
            level=n['level'] or ''
            if level.isdigit():
                m=re.match('[DCBAS]{1,2}',(n['price'] or '').upper())
                if m:rank=m[0]
            else:rank=level
            n['stageRank']=rank or '无支线'
            start,end=n['lines']
            lines=pages[n['path']][start-1:end]
            raw='\n'.join(lines)
            traits=n.get('traits') or ''
            names=[s.strip() for s in re.split('[、，,；;]|[（(][^）)]*[）)]',traits) if 2<=len(s.strip())<=15 and not s.startswith(('无。','详见','见下'))]
            single=len(nodes)==1
            for field in ('drawbacks',):
                n[field]=[t for t in c[field] if single or t in raw or (t in MATCH and re.search(MATCH[t],raw))]
            for item in c['negativeTraits']:
                if item['node']==n['id']:
                    name=re.split('[（(]',item['trait'])[0].strip()
                    if name and name not in n['drawbacks']:n['drawbacks'].append(name)
            body='\n'.join(re.sub(r'^[^：。]{1,22}：','',line.strip()) for line in lines
                            if not META.match(line.strip()) and line.strip()!=n['heading'])
            effects=[k for k,pattern in RULES.items() if pattern.search(body)]
            for module in (stage_combat,stage_guard,stage_sense):
                effects.extend(module.classify(body))
            if n.get('conversion') and n['conversion']!='无':effects.append('加值转换')
            if n.get('free'):effects.append('属性自由分配')
            supplements={
                '962-1':['情绪感知','法术侦测','心灵抗性'],
                '962-2':['心灵抗性','措手不及反应'],
                '962-3':['再生','属性替代'],
                '962-5':['真实视觉','心灵免疫','视距提升'],
                '1138-1':['硬度提升','部位攻击免疫','天生武器强化','加值转换'],
                '1766-3':['天生防御','闪避防御','防弹'],'1766-4':['体积提升','伤害减免'],
                '1766-5':['疾病免疫','毒素免疫'],'1766-6':['肉搏强化','武术训练'],
                '1789-10':['反预言','因果律免疫'],'1789-11':['肉搏强化','防御强化'],
                '1789-12':['超凡神圣能力免疫'],'1271-7':['无限寿命','时间停止中行动'],
            }
            n['effects']=list(dict.fromkeys(supplements.get(n['id'],effects + REVIEWED.get(n['id'],'').split())))
            if not n['effects']:
                if n.get('skills') not in (None,'','无','无。') and '开启' in n['skills']:n['effects'].append('技能树解锁')
                if n.get('fixed') or n.get('attributes') not in (None,'','无','无。'):n['effects'].append('属性加值')
            n['summary']=c['summary'] if single else digest(lines,n,names)
            if n['id']=='962-2':
                n['summary']='「吾主在此」无需动作，每支出1点源能可抵消一项心灵不良状态带来的1点减值，持续一个场景或15分钟，取较长者。「灵魂道标」未穿重装甲且未使用盾牌时，措手不及仍可使用反射动作。'
            assert n['summary'],n['id']
            for t in n['effects']:tones[t]=tone(t)
        stage_costs.apply(c,nodes,pages)
        c['effects']=list(dict.fromkeys(t for n in nodes for t in n['effects']))
