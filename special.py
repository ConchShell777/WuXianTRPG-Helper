"""特异物品：按独立定价分件，保留依附装备与成套效果的上下文。"""
import re
from parse_items import parse

SAMPLES = {
    '杏仁水': ('治愈感冒、咳嗽等轻微疾病并消除2点情绪不良点数，下次长休前不能再次触发。每瓶另提供约700卡路里。', ['治疗','补给']),
    '绿色杏仁水': ('治愈轻微疾病并消除2点不良点数，下次长休前不能再次触发。每瓶另提供约700卡路里。', ['治疗','补给']),
    '红色杏仁水': ('治愈轻微疾病，下次长休时将1点生命值变为完好。下次长休结束前不能再次获得此效果。每瓶另提供约700卡路里。', ['治疗','补给']),
    '异常编号417：麻布斗篷': ('持续获得B级特异本质反侦察，无法被模糊定位。计算除剧痛外的不良点数进入严重、毁灭状态的阈值时，相关属性视为高3点。', ['反侦查']),
    '异常编号194：百夫长头盔': ('任何豁免均可额外检定一次取优。智力获得2点器械加值，但内在加值减少2点，缺额转为相应内在减值。', ['豁免']),
    '异常编号126：须弥靴': ('传奇敏捷提供的基础移动速度按等级累加，在翻倍前计算。兑换者每次结算少收入D+1000，不存在主神的团无法购买。', ['加速']),
    '异常编号141：街头霸王': ('近战能力可花3意志力，按传奇力量增加成功数，本轮按传奇耐力提升闪避防御。每天只能战斗传奇耐力×2轮，超限后陷入无助直到战斗结束。', ['闪避']),
    '诚刀?铨': ('持有时免疫C级以下影响心灵效果，防御获6点洞察加值。花1意志力和标准动作对看到刀的有心智目标接触攻击，命中不造成伤害，改按两次意志检定差值加3施加精神束缚，每目标限生效一次。', ['束缚','免疫']),
    '从者手表': ('人造生命体可领取亲自完成条件的奖励。需另付CC+2500升级后才能领取普遍奖励。佩戴认主，进入其他轮回小队敏感范围时可能暴露身份。', ['认主']),
    '精灵球腰带': ('最多挂载六个精灵球，视为持有在手中，使用前无需取出。', ['储物']),
    '球套': ('对抗偷窃或击落精灵球的效果时获得1点器械加值。', ['防护']),
    '族谱': ('标准动作认视距内知情自愿者为父母，建立B级因果律和诅咒关系。每位在世父母提供1点攻击检定增强加值，上限为攻击主属性。对方可用标准动作断绝关系。', ['因果']),
}
for model,limit in zip('ABC',(10,50,300)):
    SAMPLES[f'空白变形胶囊{model}型'] = (f'绑定体积不超过{limit}的单件非液体物品，以移动动作在物品和胶囊间转换。不能收纳成堆物品，任一方被毁都会毁掉另一方。',['储物'])

# 只有可独立购买的项目才能作为新条目，套装配件和变身产物不参与切分。
CUT = re.compile(r'(?m)^.{1,48}\n本质[：:](?:特异|自然)本质\n(?:价格|分数)[：:](?!无法购买|特殊)|^人物使用.{1,32}核心硬币变|={8,}')
NOTES = {'白触发套装','程序与软剑奇物组','梦幻精灵球','白加黑药片系列','队伍转换道具系列','攻击料理系列','罐头小机械'}
ATTACHED = {
    '“龟·核心”硬币':'龟之盾',
    'IXA变身器（原型机）':'假面骑士IXA铠甲', '司马缸':'小型饭缸-司马缸衍生物',
    'ooo驱动器':'假面骑士ooo（纯盔甲）', '福娃套装包':'贝贝',
    '【Hell\'s Ray】（地狱之光）':'致命刃扇', '光明刀':'黑暗剑',
    '风险投资公司保单':'人身意外险', '酒虫':'级别：特级酒虫',
    '精灵球/超级球/特级球/究极球':'大师球',
}

def refine(p):
    page = parse(p)
    out = []
    for old in page['blocks']:
        text = old['text']
        cuts = {0,len(text)}
        for m in CUT.finditer(text):
            if m[0].startswith('='):
                cuts.update(m.span())
            elif old['name'] not in ATTACHED and not m[0].startswith('原典：'):
                cuts.add(m.start())
        if old['name']=='梦幻精灵球':
            cuts.add(text.index('\n大师球\n')+1)
        cuts = sorted(cuts)
        for left,right in zip(cuts,cuts[1:]):
            raw = text[left:right].strip()
            if not raw or re.fullmatch('={8,}',raw):
                continue
            name = raw.splitlines()[0]
            sub = raw
            if name in ATTACHED:
                sub = raw.split('\n'+ATTACHED[name]+'\n')[0]
            if name=='精灵球腰带':
                sub = raw.split('\n大师球\n')[0]
            if name=='针刺步枪':
                sub = sub.replace('本质：type-31','描述：type-31')
            sub = sub.replace('\n分数：','\n价格：')
            b = parse(dict(p,content=sub))['blocks'][0]
            b.update(start=old['start']+text.index(raw,left),text=raw)
            if name in NOTES or name.startswith('ST可以以任何理由禁止PC') or name in ('大师球','治愈球') or (p['path']=='n348.htm' and (name.endswith('联组') or name.startswith(('核心硬币：','人物使用')))):
                b.update(kind='说明',review=[],fields={})
            if name in SAMPLES:
                b['summary'],b['tags'] = SAMPLES[name]
            out.append(b)
    page['blocks']=out
    return page
