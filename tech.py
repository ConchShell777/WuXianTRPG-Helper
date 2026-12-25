"""科技本质目录：对照 RM3.1 原文整理条目边界及附加信息。"""
import re
from parse_items import parse

NOTES = {
    'Gerbera（喷射拳）': ('飞行 范围攻击 持续伤害', '迅捷动作移动5米并获1轮飞行，标准电池可喷射10次。另可用标准动作耗一枚电池，在稳定平面发射持续5轮的光束，或在空中对场景内所有其他单位造成2L能量伤害，狭小封闭空间再加1L。'),
    '正阳离子狙击步枪': ('麻痹', '需力量4。命中附加等于武器伤害数的麻痹点数，强韧豁免，不可叠加。大型能量电池供10发，整轮动作更换。'),
    '高周波木刀': ('麻痹 眩晕', '仅造成冲击伤害，溢出转为特殊眩晕，影响重伤昏迷判定，每轮减少1点。命中也可改为等量麻痹，强韧豁免，不叠加。'),
    '高周波木刀－不杀十年': ('麻痹 眩晕', '命中可放弃伤害改为等量麻痹，无法豁免，不可叠加。特殊眩晕点数不再每轮自然减少，影响昏迷时长。'),
    '人皮面具': ('伪装', '购买前确定相貌，之后不能更改。冒充指定目标的伪装检定获10DP器械加值，交涉与说服受3DP器械减值。仅能骗过面部识别，电子扫描或气味识别会识破。'),
    'COSPLAY套装': ('伪装', '订制指定形象的衣物，伪装成目标时获3DP器械加值。占用所仿装备的装备位，不提供其效果。'),
    '微型核聚变电池': ('储能', '一次性供电，容量为标准电池的100倍或大型电池的10倍。不会提高设备能量上限和充电速度，超出部分作为后备能源。'),
    '军用照明棒': ('照明', '半径20米明亮、40米昏暗，持续10分钟。水下两个范围都减半，狂风中持续时间减半。'),
    '烟雾弹': ('掩蔽', '半径10米内完全遮挡视线，范围内目标获5点掩蔽防御及5点躲藏环境加值，对外观察也受相同影响。持续1D10+5轮，每级大风缩短1轮。'),
    '扫描手雷': ('探测 追踪', '爆炸时扫描周边100米，向预设装置传输数据，可将已有装置侦查能力提升1级。远程接触攻击命中可粘附，随后以目标为扫描中心。'),
    '圣银弹': ('破甲 破魔', '限手枪弹、步枪弹、机枪弹。增加2点破甲与6点破魔，附魔法、神圣、银特性，攻击受2DP器械减值。'),
    '水银弹': ('额外伤害 持续伤害', '攻击−2DP，附银特性，对狼人额外造成2点恶性伤害。造成伤害时若其正在变身状态，每轮再受1点恶性伤害，可耐力豁免减免。'),
    '橡胶弹': ('冲击伤害', '仅限手枪、步枪和机枪弹，价格不变，射击只能造成冲击伤害。'),
    '破片弹': ('额外伤害', '攻击承受1DP器械减值，成功造成伤害后追加5点严重穿刺伤害。'),
    'D型毒品': ('防御', '获得等于耐力一半的天生防御，解除后承受20点不可避免的剧痛点数。对抗该毒品的强韧豁免受自身操控值的无名减值。'),
}
INTRO = {'特种弹药','各种导弹：','手雷系列','毒品','基础弹药：'}
PRICES = {'正阳离子狙击步枪':'D+1000','微型智能AI芯片组件':'C+1000','圣银弹':'50分1发','D型毒品':'C+1000','高级模块重力子放射线射出兵器':'BB+6000'}
CHILDREN = {'玩具','液态金属万能武器臂环','北京奥运火炬','重力子放射线射出兵器','0式斩舰刀','线性思考辅助型AI系统芯片试作版','高周波木刀'}

def refine(p):
    out = parse(p)
    if p['title']=='基础冷兵器模板':
        return out
    rows = []
    for old in out['blocks']:
        raw = old['text']
        start = old['start']
        if old['name']=='式榴弹':
            start = p['content'].rindex('M720-ZS',0,start)
            raw = p['content'][start:old['start']+len(raw)]
        if old['name']=='各种导弹：':
            raw = raw.split('M720-ZS')[0].rstrip()
        base = old['name']=='基础弹药：'
        pattern = r'(?m)^(?:基础[^：\n]+|火箭弹（炮弹）|[24]MMEC|暴矢弹|反器材弹|特种弹链)：' if base else r'(?m)^[^\n]+\n本质：[^\n]*本质'
        if old['name'] in ('HALCONNEN','个人超空间模块','式榴弹'):
            pattern = r'(?!)'
        cuts = sorted({0,len(raw),*(m.start() for m in re.finditer(pattern,raw))})
        for i,j in zip(cuts,cuts[1:]):
            s = re.sub(r'={8,}$','',raw[i:j].strip()).rstrip()
            if not s:
                continue
            row = parse(dict(p,content=s,title="科技条目"))['blocks'][0]
            row.update(start=start+i, text=s)
            name = row['name']
            fields = row['fields']
            if name in INTRO or name.endswith('可改造类型：') or name.startswith('爆炸物系列：'):
                row.update(kind='说明',review=[])
            elif base:
                row['name'],price = s.split('：',1)
                row.update(fields={'本质':['科技本质'],'分类':['消耗品'],'价格':[price.replace('所有种类都是','')]},review=[])
            elif name=='HALCONNEN':
                row['name']='HALCONNEN II 30MM半自动加农炮'
            elif name=='闪光弹：':
                row.update(name='闪光弹',review=[])
            elif name=='M720-ZS':
                row['name']='M720-ZS式榴弹'
            elif name=='88肆8钛金手机':
                fields['本质']=['科技本质']
            if name in PRICES:
                fields['价格']=[PRICES[name]]
                row['review']=[]
                if name=='正阳离子狙击步枪':
                    fields['本质']=['科技本质']
                if name=='微型智能AI芯片组件':
                    fields['分类']=[k for k in fields['分类'] if k!='C+1000']
            if i and old['name'] in CHILDREN:
                row['parent']=old['name']
            if p['title']=='弹药' and i and not base:
                row['group']=old['name'].rstrip('：')
            if name in NOTES and name!='闪光弹':
                tags, row['summary']=NOTES[name]
                row['tags']=tags.split()
            rows.append(row)
    out['blocks']=rows
    return out



