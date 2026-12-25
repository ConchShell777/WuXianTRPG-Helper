"""明确记录每批来源，源文变动时阻止将旧摘要套用到其他物品。"""
import json
import re
from pathlib import Path
from collections import Counter

BASE = Path(__file__).parent / 'batch01'
CATEGORIES = {
    '辅助物品': {0,22,25},
    '消耗品': {72},
    '武器': {156,191,194,203,237},
}

def read_notes():
    ids = json.loads((BASE/'ids.json').read_text(encoding='utf8'))
    if len(ids)!=300 or len(set(ids))!=300:
        raise ValueError('批次编号重复或数量不符')
    for j in range(3):
        inputs = {}
        for row in (BASE/f'input{j}.txt').read_text(encoding='utf-8-sig').splitlines():
            i,text = row.split(' ',1)
            inputs[int(i)] = text
        for row in (BASE/f'notes{j}.txt').read_text(encoding='utf-8-sig').splitlines():
            if not row.strip():
                continue
            number,labels,preview = map(str.strip,row.split('|'))
            i = int(number)
            if i%3!=j or not labels or not preview:
                raise ValueError(row)
            yield i,ids[i],inputs.pop(i),labels.split(),preview
        if inputs:
            raise ValueError(f'缺少编号 {list(inputs)}')

def merge_batch(pages):
    lookup={b['id']:(p,b) for p in pages for b in p['blocks']}
    report=[]
    counts=Counter()
    for i,key,source,tags,preview in read_notes():
        p,b=lookup[key]
        if source!=b['text'].replace('\n','|') or b.get('batch') or b.get('summary') or b.get('originalPreview'):
            raise ValueError(f'{key} 原文或整理状态已改变')
        b['batch']='01'
        b['tags']=list(dict.fromkeys(tags))
        for category,indices in CATEGORIES.items():
            if i in indices:
                b['categoryHint']=category
        b.pop('excerpt',None)
        if preview=='=':
            lines=[s for s in b['text'].splitlines()[1:] if s.strip() and not re.match(
                r'^(本质|分类|体积|价格|兑换价格|物品分类)[：:]',s)]
            if any(re.match(r'^效果[：:]',s) for s in lines):
                lines=[s for s in lines if not re.match(r'^(物品)?描述[：:]',s)]
            b['originalPreview']='\n'.join(lines) or b['text']
            kind='原文摘录'
        else:
            b['summary']=preview
            kind='摘要'
        counts[kind]+=1
        counts[b['categoryHint']]+=1
        label=' · '.join(b['tags'])
        price=b['fields']['价格'][0]
        source=p['dir'].removeprefix('资源部分/物品/')+' / '+p['title']
        if b.get('parent'):
            source+=' / '+b['parent']
        report.append((i,[f"### {i+1:03d}　{b['name']}",
            f"{b['categoryHint']}　·　{price}　·　{kind}　·　{label}",
            (b.get('summary') or b['originalPreview']).replace('\n','  \n'),
            f'<details><summary>核对完整原文 · {source}</summary>',
            b['text'].replace('\n','  \n'),'</details>']))
    if len(report)!=300:
        raise ValueError('未达到300条')
    lines=['# RM3.1 物品整理 · 第 1 批','　｜　'.join(f'{k} {counts[k]}' for k in ['武器','防具','辅助物品','消耗品','摘要','原文摘录'])]
    for _,parts in sorted(report):
        lines.extend(parts)
    (BASE/'第1批物品.md').write_text('\n\n'.join(lines),encoding='utf8')
    print(counts)

def merge_remaining(pages):
    folder=BASE.with_name('batch02')
    source=json.loads((folder/'items.json').read_text(encoding='utf8'))
    current={b['id']:b for p in pages for b in p['blocks'] if b['kind']=='候选物品'}
    expected={k for k,b in current.items() if not b.get('tags')}
    if expected!={b['id'] for b in source} or len(expected)!=len(source):
        raise ValueError('第二批与未整理清单不一致')
    aliases={'范围攻击':'范围伤害','减伤':'伤害减免','隐形':'隐身','晕眩':'眩晕','友方增益':'群体增益','回蓝':'回能'}
    for j in range(4):
        for row in (folder/f'part{j}.txt').read_text(encoding='utf-8-sig').splitlines():
            if not row.strip():
                continue
            num,labels,preview=map(str.strip,row.split('|'))
            i=int(num)
            old=source[i]
            b=current[old['id']]
            if not (i>=0 and i%4==j and labels and preview and b['text']==old['text']):
                raise ValueError(row)
            expected.remove(b['id'])
            b['batch']='02'
            b['tags']=list(dict.fromkeys(aliases.get(t,t) for t in labels.split()))
            if preview=='=':
                if not b.get('originalPreview'):
                    raise ValueError(row)
            else:
                b.pop('originalPreview',None)
                b.pop('excerpt',None)
                b['summary']=preview
            if i in {165,611,659,662,681,682,683,739,740,741,1154,1156,1157,1163,1168,1170}:
                b['categoryHint']='武器'
            if i==114:
                b['categoryHint']='辅助物品'
            if i==653:
                b['categoryHint']='防具'
    if expected:
        raise ValueError(f'未完成 {len(expected)} 条')
    for b in current.values():
        if not b.get('tags') or bool(b.get('originalPreview'))==bool(b.get('summary')):
            raise ValueError(b['id'])
    print(Counter('摘要' if b.get('summary') else '原文' for b in current.values()))

    report=[]
    for p in pages:
        for b in p['blocks']:
            if b['kind']!='候选物品':
                continue
            report.append(dict(name=b['name'],price=(b['fields'].get('价格') or ['未标价'])[0],
                categoryHint=b['categoryHint'],source=p['dir']+' / '+p['title'],batch=b.get('batch','00'),
                type='摘要' if b.get('summary') else '原文摘录',tags=b['tags'],text=b['text'],
                preview=b.get('summary') or b['originalPreview']))
    html=(folder/'preview.template').read_text(encoding='utf8')
    data=json.dumps(report,ensure_ascii=False).replace('<',r'\u003c')
    (folder/'物品整理核对.html').write_text(html.replace('DATA_HERE',data),encoding='utf8')
