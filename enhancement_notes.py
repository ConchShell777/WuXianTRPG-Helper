"""Apply the curated annotations after source extraction, before rendering."""
import json
import re

FILES={'blood-notes':{'血统'}, 'mods-notes':{'改造'}, 'other-notes':{'瞳术','修真'}}
EFFECTS={
    '快速治疗':'快速医疗','天生武器攻击':'天生武器','高速移动':'移动加速',
    '移动速度提升':'移动加速','生命值上限':'生命上限','生命上限提升':'生命上限',
    '额外移动':'额外移动动作','黑暗视野':'黑暗视觉','透视能力':'透视',
    '真实视野':'真实视觉','恢复生命':'生命恢复','加速移动':'移动加速',
}
COSTS={
    '失去基因锁位':'失去基因锁','基因锁丧失':'失去基因锁','无法洗点':'禁止洗点',
    '不能洗点':'禁止洗点','不可洗点':'禁止洗点','失去魔导书位':'失去魔导书',
    '丧失魔导书位':'失去魔导书','失去改造':'失去改造位','失去瞳术':'失去瞳术位',
    '魔导书禁修':'失去魔导书','信仰导向':'信仰限制','信仰限定':'信仰限制',
    '穿戴限制':'装备限制','装备受限':'装备限制','阵营限定':'阵营限制',
}
# Only normalize explicit names, never infer costs from the target of an attack.
NEGATIVE=re.compile(r'([^，,、；;：（）()\n]{1,32}?)\s*[（(]([^()（）\n]{0,12}负特性[^()（）\n]{0,8})[）)]')
def tone(tag):
    for group,pattern in (
        ('guard','防御|减免|吸收|抗性|护盾|免疫|豁免|反射|闪避|格挡|减伤|抵抗|护甲|防护|硬度|反制'),
        ('heal','医疗|治愈|恢复|治疗|再生|生命|复活|重生|回复|续命|自愈|复生|濒死'),
        ('sense','感知|视觉|侦测|洞察|视野|看破|预知|预警|侦查|探测|索敌|透视|追踪|听觉|嗅觉'),
        ('move','飞行|滑翔|位移|移动|传送|机动|瞬移|加速|穿墙|跳跃|步行|攀爬|潜水|水下|穿梭'),
        ('attack','攻击|武器|伤害|破甲|破魔|近战|射击|连击|反击|暴击|肉搏|白刃|射程|流血|致命'),
        ('other','召唤|操控|控制|变身|变形|变大|体积|分身|幻术|精神|魅惑|隐身|隐形|隐匿|干扰|诅咒|封印|恐惧|眩晕'),
    ):
        if re.search(pattern,tag):return group
    return 'support'


def clean(labels,aliases):
    assert isinstance(labels,list)
    return list(dict.fromkeys(aliases.get(t.strip(),t.strip()) for t in labels if t.strip()))


def apply_notes(root,cards):
    lookup={c['id']:c for c in cards}
    for stem,categories in FILES.items():
        path=root/(stem+'.json')
        data=json.loads(path.read_text(encoding='utf8'))
        expected={k for k,c in lookup.items() if c['category'] in categories}
        assert data.keys()==expected,(stem,expected-data.keys(),data.keys()-expected)
        for key,item in data.items():
            c=lookup[key]
            c['effects']=clean(item['effects'],EFFECTS)
            c['drawbacks']=clean(item['drawbacks'],COSTS)
            c['summary']=re.sub('。无。$', '。', item['summary'].strip())
            # Mentions of resurrection in names, prices or restrictions.
            if key in {f'n{i}.htm' for i in (1166,886,887,1648,1684,507,171,1111,*range(1737,1742))}:
                c['effects']=[t for t in c['effects'] if t!='复活']
                if key=='n1684.htm':c['effects'].append('禁止敌人复活')
                if key=='n1738.htm':c['effects'].append('环境免疫')
                if key=='n1739.htm':c['effects'].append('能力辨识')
                if key not in {'n887.htm','n507.htm','n1684.htm','n1166.htm'} and '复活限制' not in c['drawbacks']:
                    c['drawbacks'].append('复活限制')
            if key=='n1647.htm':
                c['effects']=[t for t in c['effects'] if t not in ('快速医疗','治疗','生命恢复')]+['再生','修理']
            if key=='n1166.htm':
                c['summary']='D级「斯巴达式训练」在肉搏、白刃、求生、运动中任选一项提升1级（上限4），肉身获得3点天生防御。'
            if key=='n1505.htm':
                c['summary']='D级选定个体差异后不可更改，后续能力随选择变化。「业力轮回」可在被杀后清空愿力刻度，返回符合条件的上次长休地点以灵体休息，期间仍可能被彻底杀死。'
                c['effects'].append('复活')
            if key=='n887.htm':
                c['summary']='以标准动作和1点意志力召唤一个Parka幽灵。可用移动动作指挥所有幽灵攻击或移动。'
            c['effects']=[t for t in dict.fromkeys(c['effects']) if t not in c['drawbacks']]
            assert c['summary'] and c['effects'],(key,c['summary'])
            evidence=[]
            for node in c['nodes']:
                if node.get('optional'):continue
                raw=node.get('traits') or ''
                for m in NEGATIVE.finditer(raw):
                    name=m[1].strip()
                    if not name:continue
                    evidence.append(dict(node=node['id'],level=node['level'],trait=m[0].strip()))
            c['negativeTraits']=evidence
            c['hasDrawback']=bool(c['drawbacks'] or evidence)
    return {t:tone(t) for c in cards for t in c['effects']}
