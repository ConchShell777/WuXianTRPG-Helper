"""RM3.1 魔幻物品。分隔线可能粘连上一段，套装、徽章与不同等级需分别保留。"""
import re
from parse_items import parse

NOTES = {
    '黑曜石制匕首': ('对无助目标举行1小时仪式，智力＋神秘学检定DC4。无论成败均可剥皮披身，失败使目标承受3点不可避免的恶性伤害，成功则复制其外貌与身体特征，每成功数持续1天，目标死亡时立即失效。','易容'),
    '阿耆尼': ('需决心6。命中可额外造成等于力量附加成功数的火焰严重伤害，持有者力量、耐力各获1点器械加值。','额外伤害 火焰'),
    '魔瓶': ('内有3口生命泉水。移动动作饮一口，可恢复6点严重或冲击伤害、2点恶性伤害或3点心智属性通用能量，三选一。用尽后可用水或饮料灌满，每天最多补满3次，泉水离瓶超过1分钟失效。','治疗 回能'),
    '灵水': ('灵力使用者以标准动作饮用，恢复4点灵力疲劳。','回能'),
    '蛛行药水': ('','攀爬'),
    '充能药剂': ('移动动作饮用，此后1小时内每次恢复自身刻度时额外恢复1点。','回能'),
    '雪莲子': ('标准动作服用，选择可由长休息恢复的生理属性能量池，回复3点，东方系能量额外回复1点。','回能'),
    '还神丹': ('标准动作服用，选择可由长休息恢复的心智属性能量池，回复3点。','回能'),
    '生命力药剂': ('迅捷动作饮用，生命值上限提高10点，持续一场景。新增生命槽初始填满A伤，战斗结束时优先扣除被A伤填满的额外生命上限。','生命上限'),
    '赤血丹': ('服用后7天内首次失去全部完好生命时触发，一场景内不会因伤势昏迷。','防昏迷'),
    '白汞丹': ('承受等同自身耐力值的不可避免的严重伤害，选择一个通用能量池恢复等量能量。','回能'),
    '杀意丹': ('伤害上限永久提升等同传奇决心的点数，双眼变赤红，对亢奋异常点数的豁免承受3点内在减值。','伤害上限'),
    '明镜止水': ('绑定一个通用能量池，选择不可更改，上限增加10点，失去护符后失效。受到的麻痹点数可降低3点，可用于合成高功率闪光灯。','能量上限 麻痹抗性'),
    '幽冥神油': ('涂层使近战武器获得【幽冥】，也能令弹药、箭矢、爆炸物伤害具有【幽冥】，包括爆炸范围伤害。直接涂在远程武器上无效。','幽冥'),
}

CUTS = {
    'n471':r'[DCBA]级(?=\n价格：)',
    'n473':r'湛蓝玫瑰|白象牙|散华|夜叉|白楼剑|楼陀罗|完全解放：真白のジャスティ',
    'n474':r'恐鳌之心',
    'n475':r'必灭的黄蔷薇（Gae.Buidhe）|怜悯之刃',
    'n478':r'梅金吉奥德',
    'n479':r'紫金红葫芦(?=\n价格：)',
    'n480':r'魔棒|魔杖|魂之灵瓮的卷轴',
    'n1512':r'化魔武装|魔装束|灵魔武铠',
    'n1513':r'.{1,4}之徽章(?=\n价格：)|虎踞龙盘|虎啸龙吟|虎爪龙牙',
    'n1106':r'黑暗之杖|魂压式可变结构搭载转轮机关枪|圣剑Langrisser·封印状态|魔剑Alhazard·封印状态',
    'n1108':r'高功率闪光灯|夜魇天仪|青龙灵木环|朱雀烈火翼|玄武流水冠|白虎锐金爪|麒麟厚土靴|缺损的宝珠|欺诈宝珠',
}

def refine(p):
    page = parse(p)
    key = p['path'].split('.')[0]
    result = []
    for b in page['blocks']:
        s = b['text']
        cuts = {0,len(s)}
        for match in re.finditer('={8,}',s):
            cuts.update(match.span())
        if key in CUTS:
            cuts.update(m.start() for m in re.finditer('^(?:'+CUTS[key]+')$',s,re.M))
        boundaries = sorted(cuts)
        for a,z in zip(boundaries,boundaries[1:]):
            t = s[a:z].strip()
            if not t or re.fullmatch('={8,}',t):
                continue
            off = b['start'] + s.index(t,a,z)
            row = parse(dict(p,content=t))['blocks'][0] if len(cuts)>2 else b
            row.update(text=t,start=off)
            n = row['name']
            f = row['fields']
            # 只在原始组合块内标注说明，避免同名装备误判。
            if ((key=='n479' and n in ('A级法宝：','南明离火剑')) or
                (key=='n659' and (n=='灵魂石' or n.startswith('魔法卷轴是'))) or
                (len(cuts)>2 and a==0 and n in ('七夜短刀','散夜对剑','魔装束','VenusBlood系列徽章','虎翼龙纹配','光与暗的永恒','五圣兽套装'))):
                row.update(kind='说明',review=[])
            if key=='n471' and re.fullmatch('[DCBA]级',n):
                row['name']='七夜短刀（'+n+'）'
            if key=='n1513' and n in ('虎踞龙盘','虎啸龙吟','虎爪龙牙'):
                row['name']='虎翼龙纹配·'+n
            if key=='n480' and '魔幻本质' in f.get('分类',[]):
                f['本质']=['魔幻本质']
                f['分类']=[x for x in f['分类'] if x!='魔幻本质']
            if m:=re.search('^价格；(.+)$',t,re.M):
                f['价格']=[m[1]]
                row['review']=[]
            prices=f.get('价格',[])
            if prices and not prices[0] and (m:=re.search(r'^价格：\n([^\n]+)',t,re.M)):
                prices[0]=m[1]
            if len(prices)>1 and (key in ('n487','n488','n489','n490','n480') or
                    n in ('魔杖','史器-古刀灵宝','破阵','阴阳玉','八云之衣','楼陀罗')):
                row['additionalPrices']=prices[1:]
                f['价格']=prices[:1]
                row['review']=[]
            if n in ('八云紫的折扇','八云卍伞','八云之衣'):
                row['additionalPrices']=re.findall(r'^价格：(.+)$',t,re.M)[1:]
                row['review']=[]
            if n in NOTES:
                summary,tags=NOTES[n]
                row.update(summary=summary,tags=tags.split())
            result.append(row)
    page['blocks']=result
    return page
