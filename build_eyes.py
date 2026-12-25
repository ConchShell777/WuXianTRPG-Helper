"""Extract RM3.1 eye upgrades. Run python build_eyes.py; line ranges are 1-based and inclusive."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'books' / 'rm31'
HEADER = re.compile(r'([DCBAS])级(?:[：: /].*)?$')
SKILLS = re.compile(r'(?:技能树|D级技能|D级幻智灵瞳专属法术|[^：:。]*D级[^：:。]*技能树)[：:]?$|B级技能树$')
ATTR = re.compile(r'(力量|敏捷|耐力|智力|感知|决心|风度|操控|沉着)\s*[+＋]\s*(\d+)')
# Manually assigned keywords reference the main upgrade, never appended purchasable skills.
KEYWORDS = {
 408:'石化 控制',409:'忍术 轮回眼',410:'忍术 月之魔像',411:'法术洞察',412:'魂视',
 413:'魔法探知 真实之眼',414:'扭曲',415:'绝对时间 愤怒',416:'绝对理智',417:'判别 裁决',
 418:'陷阱察觉 幻术识破 过去视 未来视',419:'感受 攻击加值 防御加值',420:'技能加值 永恒之枪',
 421:'瞄准',422:'诅咒 部位攻击 自伤',423:'视距提升',424:'直死',425:'心灵',
 426:'瞳人 侦测',427:'时间停滞 时间剥夺',428:'镭射 头盔位',429:'预知 命运操纵',
 430:'波视觉 波长改变 振幅改变',431:'察觉敌意 黑暗视觉',432:'六道',433:'空间 距离调整',
 434:'人类前提 身份改变 精灵力刻度',435:'幻觉免疫 看破变形 透视',436:'龙骨炮 多次攻击',
 437:'信仰限制 星界行者 能量恢复',438:'侦测',439:'破幻 透视',440:'意志代替反射',
 441:'旅行点',442:'重力',443:'控惑 魔幻侦查',444:'黑暗视觉 透视 真实视觉 信仰限制',
 445:'谎言识别 察言观色',446:'先攻 侦测 魔导书禁用',448:'机械演算 信息搜集 人类前提 生物分类限制',
 449:'战斗增幅 黑暗视觉 灵感视觉',450:'无所遁踪',451:'人类前提 黑暗视觉 灵感视觉',
 452:'幻术 施法',453:'进食',454:'道门仙丹 视力缺陷前提 信仰限制',455:'邪目凝视 真视',
 456:'真名看破 寿命代价',457:'灵魂魔法 因果报应',458:'命运之力',459:'模拟 失去魔导书',
 460:'信仰限制 黑暗视觉',461:'诅咒射线',462:'破幻 远见',463:'弓箭 额外攻击 视距提升 失去魔导书',
 464:'愤怒 自动开启 人类限制 失去修真位 失去魔导书',465:'信仰限制 黑暗视觉 灵感视觉',466:'锁定 内视',
 467:'盲视 看破变形 透视 法术增幅',468:'预知 过热刻度',
 680:'隐匿',681:'标记',682:'改变形象',683:'目夺',684:'记忆保护',685:'目凝',
 686:'麻痹',687:'死亡触发 灵体',688:'死亡触发 无法复活',
}
NOTES = {
 409:'S级能量池栏写无，开启轮回眼仍需查克拉。',418:'消耗绑定的已有能量池，不作为新提供的能量池。',
 434:'兑换时须为人类，兑换后变为黑暗生物。精灵力是刻度。',437:'S级不提供新属性。',
 448:'不能持有改变生物分类的资源，否则永久失去演算眼并锁死瞳术位。',
 464:'失去修真位及魔导书位。非人类血统会失去赤红眼并锁定瞳术位。',
 449:'狂徒决意临时提高力量，不计入常驻属性。',456:'选开可额外支付半寿命免占瞳术位，寿命延长效果失效。',
 459:'S级须ST选开并开启三阶基因锁。',468:'过热为刻度，达到上限后本场战斗不能再使用预知眼。',
}
def field(s,key):
    m=re.search(r'^'+key+r'[：:](.*)$',s,re.M)
    return m[1].strip() if m else None

def unique(items):
    return list(dict.fromkeys(items))

def build(p):
    n=int(p['path'][1:-4])
    lines=p['content'].split('\n')
    stop=next((i for i,l in enumerate(lines) if SKILLS.fullmatch(l.strip())),len(lines))
    text='\n'.join(lines[:stop])
    once='一次性瞳术' in text
    levels=[(i,m[1]) for i,l in enumerate(lines[:stop]) if (m:=HEADER.fullmatch(l.strip()))]
    rank=None
    if once:
        price=field(text,'价格')
        rank=levels[0][1] if levels else price[0]
        assert rank in 'DCBAS' and len(levels)<=1 and (not price or rank==price[0]),n
        levels=[(0,rank)]
    else:
        assert len(levels)>=2 and ''.join(l for _,l in levels) in 'DCBAS',(n,levels)
    nodes=[]
    for i,(start,level) in enumerate(levels):
        end=levels[i+1][0] if i+1<len(levels) else stop
        body='\n'.join(lines[start:end])
        raw=field(body,'属性')
        fixed={k:int(v) for k,v in ATTR.findall((raw or '').replace('操纵','操控'))}
        free=re.search(r'(\d+)点属性自由分配',raw or '')
        cap=re.search(r'不超过(\d+)',raw or '')
        assert not raw or raw=='无' or free or fixed,(n,level,raw)
        optional=n==459 and level=='S'
        nodes.append(dict(id=f'{n}-{level}',level=level,heading=lines[start],path=p['path'],
            lines=[start+1,end],price=field(body,'价格'),attributes=raw,fixed=fixed,
            free=int(free[1]) if free else 0,cap=int(cap[1]) if cap else None,pool=field(body,'能量池'),
            skills=field(body,'技能树'),traits=field(body,'特性'),conversion=field(body,'加值转[换化变]'),
            requirement=field(body,'前提'),optional=optional))
    prefix='\n'.join(lines[:levels[0][0]]) if not once else text
    converted={k for x in nodes for k in ('增强','洞察') if k in (x['conversion'] or '')}
    assert len(converted)<=1 and bool(converted)==('加值转换' in text),n
    first=next((x for x in nodes if x['fixed'] or x['free']),None)
    bonus=next(iter(converted),'内在' if first else None)
    tags=KEYWORDS[n].split()
    if bonus=='增强':
        tags.append('特殊转换·增强')
    if '选开' in text:
        tags.append('含选开规则')
    if '黑暗生物（负特性）' in text or '变为黑暗生物' in text:
        tags.append('黑暗生物')
    if re.search('负特性|正[一二三四五六七八九十]负',text):
        tags.append('含负特性')
    if re.search(r'(?:开启|关闭|启动)(?:本|此|该)瞳术',text) and n not in (464,687,688):
        tags.append('主动开启')
    if n>=680:
        tags.append('目瞳术系列')
    if first and any(set(x['fixed'])!=set(first['fixed']) for x in nodes):
        tags.append('属性组合变化')
    if first and first['free']:
        tags.append('自由分配')
    allocation='无属性' if not first else '自由分配' if first['free'] else {1:'单属性',2:'双属性'}.get(len(first['fixed']),'多属性')
    pools=unique(x['pool'] for x in nodes if x['pool'])
    if len(pools)>1 and '无' in pools:
        pools.remove('无')
    if not pools and re.search('没有能量池|无能量池',text):
        pools=['无']
    skill=any(x['skills'] and x['skills']!='无' for x in nodes)
    assert skill==(stop<len(lines)),(n,skill,stop,len(lines))
    notes=[NOTES[n]] if n in NOTES else []
    if any('操纵' in (x['attributes'] or '') for x in nodes):
        notes.append('属性栏的操纵按人物卡操控归类。')
    return dict(id=p['path'],name=p['title'],category='瞳术',directory=p['dir'],
        essence=(field(text,'本质') or '').rstrip('、') or None,form='一次性' if once else '成长',
        rank=rank,bloodClass=None,human=None,attributes=unique(k for x in nodes if not x['optional'] for k in x['fixed']),
        allocation=allocation,firstAttributeNode=first['id'] if first else None,
        bonus=bonus,conversion={'增强':'特殊转换','洞察':'常规转换','内在':'无转换',None:'不适用'}[bonus],
        pools=pools or None,skillTree=skill,tags=unique(tags),summary=None,note=''.join(notes) or None,
        requirement=field(prefix,'前提'),routes={p['title']:[x['id'] for x in nodes]},nodes=nodes,
        references=['n407.htm'] if '主动开启' in tags else [],skillStart=stop+1 if skill else None)

def main():
    source=[p for p in json.loads((ROOT/'index.json').read_text(encoding='utf8'))['files']
            if p['dir'].startswith('资源部分/瞳术')]
    cards=[build(p) for p in source if p['path']!='n407.htm']
    assert len({c['id'] for c in cards})==len(source)-1==len(KEYWORDS)
    assert {c['name'] for c in cards if c['conversion']=='特殊转换'}=={'歼灭眼'}
    review=[]
    for c in cards:
        assert all(x['traits'] for x in c['nodes']),c['name']
        if c['form']=='一次性' and not c['nodes'][0]['price']:
            review.append(dict(path=c['id'],reason='原文仅注明支线等级，未注明价格。'))
    from enhancement_rules import prepare
    prepare(cards,review,{int(p['path'][1:-4]):p for p in source})
    out=dict(version='RM3.1',cards=cards,review=review,
        references=[dict(path='n407.htm',reason='永久瞳术固化为附加兑换，需已有可开关瞳术。')])
    (ROOT/'eyes.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(len(cards),sum(len(c['nodes']) for c in cards),review)
if __name__=='__main__':
    main()
