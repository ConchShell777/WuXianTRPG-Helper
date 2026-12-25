import re
from parse_items import parse, HEADER

NOTES = {
 '学徒长袍':('盔甲防御4/4，可转为偏斜防御。具备自动清洁和1点物理伤害吸收，每吸收1点消耗1点魔力。','偏斜防御 伤害吸收'),
 '野蛮人头盔':('针对咽喉以上特定部位的攻击减值再加5。佩戴者近战获得3点破甲和2个附加成功，搭配野蛮人盔甲时威吓检定再获1个附加成功。','破甲 部位防护'),
 '先锋之盾':('力量需求7。生命上限提高6，新增生命初次视为恶性伤害，需治疗。持盾获得快速医疗和再生各1点，格挡额外获得12点盾牌防御和2个防御附加成功。','格挡 再生 快速医疗'),
 '纳米生化装':('默认力量模式，另含隐形模式。敏捷和护盾模式需分别购买。每次切换花费整轮动作和10点能量，另有50米地图探测、通讯与三防。','隐身 探测 通讯'),
 '钻石马铠':('适用于生物载具，购买前可设定大小和形状。盔甲防御10/10，盔甲减值4，提供2点全伤害吸收。飞行等附魔另购。','伤害吸收'),
 'NBC作战动力盔甲':('力量获得2点器械加值，提供三防、1点全能量抗力及1点物理伤害减免。附带C-14电磁冲锋枪，盔甲可用时该枪拥有无限弹药。','三防 伤害减免 无限弹药'),
 '列巴':('不被视为武器，可作轮子和锅。用它格挡时获得3点掩蔽防御，对方用法棍攻击时改为12点。','格挡'),
 '八尺琼勾玉：':('风度获得+5神圣加值，神圣防御加值等于风度附加成功。检定不会大失败，每天可重投一次任意检定。','重投'),
}
PARTS = {'钻石马铠':'附魔-飞行','纳米生化装':'力量模式','标准铁血护甲':'铁血腕刃',
         'NBC作战动力盔甲':'C-14“穿透型”电磁冲锋枪','绿灯戒指':'绿灯战甲'}

def refine(p):
    page = parse(p)
    out = []
    for b in page['blocks']:
        name,raw = b['name'],b['text']
        if name.endswith('套装') or name in ('基座战甲','先锋之盾','蝙蝠战衣'):
            group = name.endswith('套装') or name=='基座战甲'
            cuts = {0,len(raw),*(m.start() for m in HEADER.finditer(raw))}
            if name=='基座战甲':
                cuts.add(raw.index('\n强化法阵\n')+1)
            cuts = sorted(cuts)
            for i,j in zip(cuts,cuts[1:]):
                for part in parse(dict(p,content=raw[i:j]))['blocks']:
                    part['start'] += b['start']+i
                    if group:
                        part['group']=name
                        if (not i and not part['fields'].get('价格')) or part['name']=='强化法阵':
                            part.update(kind='说明',review=[])
                    out.append(part)
            continue
        if name in PARTS:
            pos = raw.index('\n'+PARTS[name]+'\n')+1
            b['fields']=parse(dict(p,content=raw[:pos]))['blocks'][0]['fields']
            b['relatedStart']=pos
            b['review']=[]
        if name=='异常编号378：惰性盔甲':
            b['fields']['价格']=['C+1000']
            b['review']=[]
        if name=='八尺琼勾玉：':
            b['review']=[]
        out.append(b)
    for b in out:
        if b['name'] in NOTES:
            summary,tags=NOTES[b['name']]
            b.update(summary=summary,tags=tags.split())
    page['blocks']=out
    return page

