"""汇总 RM3.1，保留原文摘录与人工摘要的区别。"""
from atlas_exceptions import adjust
from atlas_batches import merge_batch, merge_remaining
import csv
import json
import re
from collections import Counter
from importlib import import_module
from parse_items import ROOT, eligible

ATTR = '力量|敏捷|耐力|智力|感知|决心|风度|操控|沉着'
# 自动匹配只生成待核对线索，不等于确认获得该能力。
RULES = {
 '机动':'飞行 传送 瞬移 穿墙 加速',
 '防护':'伤害吸收 伤害减免 护盾 偏斜防御 伤害转移',
 '生存':'治疗 再生 复活 快速医疗 免死',
 '侦查':'探测 真实视觉 黑暗视觉 追踪 反隐',
 '隐蔽':'隐身 隐形 易容 伪装',
 '控制':'眩晕 定身 束缚 恐惧 沉默',
 '攻击':'额外攻击 反击 追击 范围伤害 持续伤害',
 '后勤':'通讯 翻译 储物 修复',
 '反制':'驱散 净化 封印 反魔法',
 '召唤':'召唤 分身 造物',
}
TAGS = {k:g for g,words in RULES.items() for k in words.split()}
MATCH = re.compile('|'.join(sorted(TAGS,key=len,reverse=True)))

def category(page,b):
    title = page['title']
    section = page['dir']
    typ = '/'.join(b['fields'].get('分类',[])[:1])
    if '消耗品' in section or title=='消耗品' or re.search('消耗品|药水|丹药|爆炸物|弹药',typ):
        return '消耗品'
    if '防具' in section or '防具' in title or re.search('轻甲|重甲|盾牌|头盔|大盾|小盾',typ):
        return '防具'
    if title=='基础冷兵器模板':
        return '防具' if typ=='盾' else '武器'
    if '系列武器' in section or '武器' in title or re.search('武器|剑|弓|弩|匕首|拳套|步枪|手枪|战锤|长刀',typ):
        return '武器'
    return '辅助物品'

def enrich(p,b):
    b['id']=p['path']+'#'+str(b['start'])
    if b['kind']!='候选物品':
        return
    b['categoryHint']=category(p,b)
    body=b['text'][:b.get('relatedStart')]
    lines=[s.strip() for s in body.splitlines()[1:] if s.strip()]
    clues={}
    for i,s in enumerate(lines):
        if re.match('^(描述|价格|本质|分类|体积|前提|需求)[：:]',s):
            continue
        for word in MATCH.findall(s):
            clues.setdefault(word,[]).append(i)
    b['tagHints']=clues
    b['traits']=list(dict.fromkeys(re.findall(r'【([^【】\n]{1,20})】',' '.join(
        s for s in lines if re.match(r'^(?:武器|盔甲|盾牌|基本|特殊|基础).{0,4}属性[：:]',s)))))
    b['requirements']=[s for s in lines if re.match('^(需求|前提|前置|使用前提|前期|前台)[：:]',s)]
    b['checkHints']=list(dict.fromkeys(re.findall('(?:'+ATTR+r')\s*[+＋]\s*[\u4e00-\u9fff]{1,5}(?=进行|检定|对抗|[，。 ）])',body)))
    b['bonusHints']=[s for s in lines if re.search('(?:'+ATTR+').{0,8}(?:获得|加值|提升|增加)',s)]
    original = [s for s in lines if not re.match(r'^(?:本质|价格|分类|体积|兑换价格|物品分类|前提|需求|前置)[：:]',s)]
    # 机制以效果栏为准。仅调整预览，详情始终使用未经裁剪的 b['text']。
    effect_lines=[s for s in original if re.match(r'^效果\s*[：:]\s*\S',s)]
    if effect_lines:
        original=[s for s in original if not re.match(r'^(?:物品)?描述\s*[：:]',s)]
    if b['name']=='蛛行药水' and effect_lines:
        original=effect_lines
    if b['name']=='蛛行药水' or len(body)<=150 or (len(original)==1 and len(original[0])<=140):
        b.pop('summary',None)
        b['originalPreview']='\n'.join(original) or body
        return
    if not b.get('summary'):
        # 逐字保留首个效果段，避免把截断的句子误当成完整摘要。
        effects=[s for s in lines if not re.match('^(?:描述|本质|分类|价格|体积|需求|前提|前置|.{0,6}属性)[：:]',s)]
        b['excerpt']=next(iter(effect_lines),None) or next((s for s in effects if len(s)>10),'')

def clean(text):
    return re.sub(r'={8,}|\s','',text)

def validate(p,page):
    end=0
    for b in page['blocks']:
        i=b['start']
        assert i>=end and p['content'].startswith(b['text'],i), (p['path'],i,b['name'])
        assert not clean(p['content'][end:i]),(p['path'],end,i)
        end=i+len(b['text'])
    assert not clean(p['content'][end:]),p['path']

def main():
    pages=[]
    for p in json.loads((ROOT/'index.json').read_text(encoding='utf8'))['files']:
        if not eligible(p):
            continue
        module=next((m for k,m in [('科技本质','tech'),('魔幻本质','magic'),('特异本质','special')] if k in p['dir']),'armor')
        page=import_module(module).refine(p)
        adjust(page)
        validate(p,page)
        for b in page['blocks']:
            enrich(page,b)
        pages.append(page)
    rows=[b for p in pages for b in p['blocks']]
    assert len(set(b['id'] for b in rows))==len(rows)
    merge_batch(pages)
    merge_remaining(pages)
    print(len(pages),Counter(b['kind'] for b in rows),sum(bool(b.get('summary')) for b in rows),
          sum(bool(b.get('review')) for b in rows))
    (ROOT/'atlas.json').write_text(json.dumps(dict(tagGroups=TAGS,pages=pages),ensure_ascii=False,indent=2),encoding='utf8')
    samples=['# RM3.1 物品摘要样例','按原书目录排序。分类为程序初判，展开可核对原文。']
    for p in pages:
        for b in p['blocks']:
            if b.get('batch'):
                continue
            if b.get('originalPreview') and b.get('tags'):
                samples.extend(['## '+b['name']+'（原文摘录）',b['originalPreview'].replace('\n','  \n'),
                    '<details><summary>查看完整原文</summary>',b['text'].replace('\n','  \n'),'</details>'])
            elif b.get('summary'):
                samples.extend(['## '+b['name'],p['title']+' · '+b['categoryHint']+' · '+' / '.join(b['tags']),b['summary'],
                    '<details><summary>核对原文</summary>',b['text'].replace('\n','  \n'),'</details>'])
    (ROOT/'摘要样例.md').write_text('\n\n'.join(samples),encoding='utf8')
    with (ROOT/'atlas-review.tsv').open('w',encoding='utf-8-sig',newline='') as out:
        w=csv.writer(out,delimiter='\t')
        w.writerow(['来源','页面','名称','复核原因'])
        for p in pages:
            for b in p['blocks']:
                if b['review']:
                    w.writerow([b['id'],p['title'],b['name'],'、'.join(b['review'])])

if __name__=='__main__':
    main()
