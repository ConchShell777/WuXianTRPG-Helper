"""Merge RM3.1 enhancement exports, validate source links, and produce a reading index."""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

root = Path(__file__).resolve().parent / 'books' / 'rm31'
exports = {'血统':'blood', '改造':'mods', '瞳术':'eyes', '修真':'cultivation'}


def read(stem):
    return json.loads((root / (stem+'.json')).read_text(encoding='utf8'))


sources = {p['path']:p for p in read('index')['files'] if p['dir'].split('/')[0]=='资源部分'
           and p['dir'].split('/')[1:2] and p['dir'].split('/')[1] in exports}
lengths = {k:len(v['content'].split('\n')) for k,v in sources.items()}
linked = defaultdict(set)
reviews = defaultdict(list)
references = []
records = []
ids = set()
node_count = Counter()


def text(value, blank='—'):
    if value is None or value=='' or value==[]:
        return blank
    if isinstance(value,list):
        return '、'.join(text(x) for x in value)
    if isinstance(value,bool):
        return '有' if value else '无'
    return str(value).replace('|','｜').replace('\n',' ')


def link(name,path):
    return '['+text(name).replace('[','［').replace(']','］')+']('+path+')'


def check_path(path,category):
    assert path in sources and sources[path]['dir'].split('/')[1]==category,(category,path)
    assert (root/path).is_file(),path


def add_card(card,category):
    assert card['category']==category and card['name'].strip() and card['id'] not in ids,card['id']
    ids.add(card['id'])
    nodes=card['nodes']
    assert nodes,card['id']
    node_ids={node['id'] for node in nodes}
    assert len(node_ids)==len(nodes),card['id']
    for route in card.get('routes',{}).values():
        assert set(route)<=node_ids and len(route)==len(set(route)),card['id']
    for node in nodes:
        path=node['path']
        check_path(path,category)
        linked[path].add('主条目')
        if node.get('lines'):
            start,end=node['lines']
            assert 1<=start<=end<=lengths[path],(path,start,end,lengths[path])
    for ref in card.get('references') or []:
        path=ref if isinstance(ref,str) else ref['path']
        check_path(path,category)
        linked[path].add('关联页')
    node_count[category]+=len(nodes)
    records.append(card)


for category,stem in exports.items():
    data=read(stem)
    for ref in data.get('references',[]):
        check_path(ref['path'],category)
        references.append(ref)
        linked[ref['path']].add('附加兑换')
    for card in data['cards']:
        add_card(card,category)
    for row in data.get('review',[]):
        path=row if isinstance(row,str) else row['path']
        check_path(path,category)
        reason='待核对' if isinstance(row,str) else row.get('reason','待核对')
        reviews[path].append(reason)

for path in sources:
    if not linked[path] and not reviews[path]:
        reviews[path].append('尚未归入卡片或关联页')
        print('unassigned',path,sources[path]['title'])

by_path=defaultdict(list)
for c in records:
    for path in set(x['path'] for x in c['nodes']):
        by_path[path].append(c)

# Retain the manually checked abstracts when the source identifies a single card.
for sample in read('enhancement-samples')['cards']:
    matches=by_path[sample['id']]
    assert len(matches)==1,(sample['name'],len(matches))
    current=matches[0]
    for key in ('form','bonus','conversion','human','skillTree','rank','pools'):
        if current.get(key)!=sample.get(key):
            print('sample',sample['name'],key,current.get(key),sample.get(key))
    current['summary']=sample['summary']
    current['tags']=list(dict.fromkeys(current.get('tags',[])+sample['tags']))
    if sample.get('note') and not current.get('note'):
        current['note']=sample['note']

# Compare explicit transformations against the normalized card. Never infer a
# conversion solely from checks or temporary bonuses in the effect text.
for path,items in by_path.items():
    if items[0]['category'] not in ('改造','瞳术') or path=='n1524.htm':
        continue
    s=sources[path]['content']
    explicit=set(re.findall(r'^(?:加值转[换化变]|加值变化|加值改变|加值类型改变|外力入体)[：:].{0,48}?(器械|增强|洞察|亵渎|内在)加值',s,re.M))
    for bonus in explicit:
        if not any(bonus in text(c.get('bonus')) for c in items):
            reviews[path].append('原文明示'+bonus+'加值，请核对适用等级或分支')
            print('bonus',path,bonus,[c.get('bonus') for c in items][:3])


from enhancement_notes import apply_notes
tones=apply_notes(root,records)
from enhancement_stages import annotate
annotate(records,sources,tones)
from enhancement_routes import bind
bind(records,sources,tones)
from reviewed_effects import TAGS as effects
from reviewed_blood_costs import TAGS as blood_costs
from reviewed_other_costs import TAGS as other_costs
from enhancement_notes import tone

# Use the displayed stage IDs, including split branches, not a page or a rank.
assert not blood_costs.keys() & other_costs.keys()
reviewed={'effects':effects,'drawbacks':{**blood_costs,**other_costs}}
seen={key:set() for key in reviewed}
for c in records:
    for n in c.get('branchStages',c['nodes']):
        if n.get('optional'):continue
        for key,changes in reviewed.items():
            uid=n['id']
            if uid not in changes:continue
            tags=changes[uid]
            assert uid not in seen[key] and isinstance(tags,list) and tags and all(isinstance(t,str) and t.strip()==t and t for t in tags),uid
            seen[key].add(uid)
            n[key]=list(dict.fromkeys(n[key]+tags))
            c[key]=list(dict.fromkeys(c[key]+tags))
            if key=='effects':
                tones.update({t:tone(t) for t in tags})
            else:
                c['hasDrawback']=n['hasDrawback']=True
for key,changes in reviewed.items():
    assert seen[key]==changes.keys(),changes.keys()-seen[key]
for filename,title in [('stage-effects-review','功能效果'),('stage-costs-review','负面特性')]:
    key='effects' if title=='功能效果' else 'drawbacks'
    done=[]
    pending=['# 待核对的阶段'+title,'','按图鉴实际展示的阶段和分支统计。分支说明或共通段落可能没有独立效果。','',
             '| 强化 | 阶段 | 摘要 |','|---|---|---|']
    for c in records:
        for n in c.get('branchStages',c['nodes']):
            if n.get('optional'): continue
            if n['id'] in reviewed[key]:
                start,end=n['lines']
                labels='、'.join(n[key])
                done.append(f"| [{c['name']}]({n['path']}) | {n['stageRank']} · {n['heading']} | {labels} | {start}–{end} |")
            missing=not n['effects'] if title=='功能效果' else n['hasDrawback'] and not n['drawbacks']
            if missing:
                excerpt=n['summary'].replace('|','／').replace(chr(10),' ')
                pending.append(f"| [{c['name']}]({n['path']}) | {n['stageRank']} · {n['heading']} | {excerpt} |")
    pending[0]='# 阶段'+title+'核对记录'
    pending[4:6]=['## 待核对']+(pending[4:6] if len(pending)>6 else ['','本批无未标记阶段。'])
    pending+=['',f'## 已补标签（{len(done)} 项）','','| 强化 | 阶段 | 标签 | 索引原文行号 |','|---|---|---|---|',*done]
    (root/(filename+'.md')).write_text(chr(10).join(pending)+chr(10),encoding='utf8')
summary=['# RM3.1 本源图鉴整理索引','',
         '点击名称可查原文。固定属性列汇总各级出现过的属性，不表示初始等级全部获得。自由分配和分支条件另列，未注明与明确写无分开记录。','',
         '| 类别 | 原书页 | 强化卡 | 节点 | 一次性 | 特殊转换 |','|---|---:|---:|---:|---:|---:|']
sections=[]
for category in exports:
    group=[c for c in records if c['category']==category]
    pagecount=sum(x['dir'].split('/')[1]==category for x in sources.values())
    once=sum('一次性' in c['form'] for c in group)
    special=sum('特殊' in str(c.get('conversion')) for c in group)
    summary.append(f'| {category} | {pagecount} | {len(group)} | {node_count[category]} | {once} | {special} |')
    print(category,pagecount,len(group),node_count[category],once,special)
    start=len(sections)
    sections.extend(['','## '+category,'',
        '| 名称 | 分类 | 形式 | 固定属性或分配方式 | 加值 | 能量池 | 技能树 |',
        '|---|---|---|---|---|---|---|'])
    for c in group:
        path=c['nodes'][0]['path']
        subtype=c.get('bloodClass') or c.get('system') or c.get('essence')
        attrs=c.get('attributes') or c.get('allocation')
        form=c['form']+(' '+text(c['rank']) if '一次性' in c['form'] and c.get('rank') else '')
        bonus=text(c.get('bonus'))
        if '特殊' in text(c.get('conversion')):
            bonus='**'+bonus+'（特殊）**'
        sections.append('| '+' | '.join([link(c['name'],path),text(subtype),form,text(attrs),bonus,
            text(c.get('pools'),'未注明'),text(c.get('skillTree'),'未注明')])+' |')
    details=['# RM3.1 '+category+'整理清单','',
             '属性按各级原文列出。章节内可能有互斥路线、附属能力或选开规则，请按前提判断。未注明的价格不推算。','']
    for ref in references:
        if sources[ref['path']]['dir'].split('/')[1]==category:
            details.extend([link(sources[ref['path']]['title'],ref['path'])+'　'+ref['reason'],''])
    details.extend(sections[start:])
    details.extend(['','## 各级原文摘录'])
    for c in group:
        path=c['nodes'][0]['path']
        details.extend(['','### '+link(c['name'],path),'',text(c['directory'])+'　'+text(c['tags'],'')])
        for key in ('requirement','summary','note'):
            if c.get(key):
                details.extend(['',text(c[key])])
        if c['effects']:
            details.extend(['','**功能效果**　'+text(c['effects'])])
        if c['drawbacks']:
            details.extend(['','**负面与限制**　'+text(c['drawbacks'])])
        if c['negativeTraits']:
            details.extend(['','**原文标记**　'+text(list(dict.fromkeys(v['trait'] for v in c['negativeTraits'])))])
        if reviews.get(path):
            details.extend(['','本页待核对项　'+text(reviews[path])])
        details.extend(['','| 等级或项目 | 价格 | 属性 | 本级特性 |','|---|---|---|---|'])
        for node in c['nodes']:
            heading=node.get('heading') or node.get('level') or c['name']
            price=text(node.get('price'),'未注明')
            if node.get('priceSource','').endswith('默认'):
                price+='（'+node['priceSource']+'）'
            details.append('| '+' | '.join([link(heading,node['path']),price,
                           text(node.get('attributes')),text(node.get('traits'),'见原文')])+' |')
    stem='cultivation-notes' if category=='修真' else exports[category]
    (root/(stem+'.md')).write_text('\n'.join(details)+'\n',encoding='utf8')

summary+=['','## 特殊转换速查','','| 条目 | 类别 | 加值类型 |','|---|---|---|']
for c in records:
    if '特殊' in text(c.get('conversion')):
        summary.append('| '+link(c['name'],c['nodes'][0]['path'])+' | '+c['category']+' | '+text(c.get('bonus'))+' |')
report=['# RM3.1 强化来源核对表','','逐页列出强化卡、总纲、技能说明和待核对内容。','',
        '| 原书目录 | 原书页 | 用途 | 备注 |','|---|---|---|---|']
for path,p in sources.items():
    report.append('| '+' | '.join([text(p['dir'][5:]),link(p['title'],path),
                  text(sorted(linked[path]),'单独列出'),text(reviews.get(path))])+' |')
for stem,lines in [('enhancements',summary+sections),('enhancements-review',report)]:
    (root/(stem+'.md')).write_text('\n'.join(lines)+'\n',encoding='utf8')
(root/'enhancements.json').write_text(json.dumps(dict(version='RM3.1',cards=records,review=reviews,references=references,tones=tones),
                                     ensure_ascii=False,indent=2)+'\n',encoding='utf8')

preview=[]
for card in records:
    row={k:card[k] for k in ('id','category','name','form','rank','attributes','allocation','branches',
         'branchMode','conditional','bloodClass','bloodClasses','identityClasses','identityHint',
         'bonus','conversion','parent','note','effects','drawbacks','hasDrawback','negativeTraits','summary') if k in card}
    row['nodes']=[{k:x.get(k) for k in ('id','path','lines','pool','skills','heading','routes','attributes','price','priceSource','traits','stageRank','summary','effects','drawbacks','hasDrawback')} for x in card.get('branchStages',card['nodes'])]
    preview.append(row)
template=Path(__file__).with_name('enhancement_preview.template.html').read_text(encoding='utf8')
# Serve the application outside /books, which is sandboxed by the launcher.
app=root.parent.parent
pages={n['path']:sources[n['path']]['content'] for c in records for n in c['nodes']}
data={'cards':preview,'tones':tones,'pages':pages}
(app/'enhancement-data.js').write_text('const enhancementData='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
(app/'enhancements.html').write_text(template.replace('__BASE__','./'),encoding='utf8')
(root/'enhancement-preview.html').write_text(template.replace('__BASE__','../../'),encoding='utf8')
