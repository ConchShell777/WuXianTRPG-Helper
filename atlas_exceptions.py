import re

LINKS={
 '芬里尔（六式）':('分体','长剑数值：','短剑数值：'),
 '赤龙帝之笼手':('衍生装备','赤龙帝之铠'),
 'roshan大魔王挑战券':('奖励','不朽之守护','奶酪'),
 '黑暗之杖':('合成','光与暗的交融·贤者之杖'),
 '圣者遗物':('合成','辉耀','圣剑'),
 '桃花华裳（出自 汉家江湖）':('起始装备','桃花坞训练服')
}

def adjust(page):
    if page['title']=='基础冷兵器模板':
        page['blocks']=list(templates(page['blocks'][0]['text']))
    for b in page['blocks']:
        if b['review'] and b['name'] in LINKS:
            typ,*names=LINKS[b['name']]
            b['related']=[dict(type=typ,name=n,start=b['text'].index('\n'+n+'\n本质')+1) for n in names]
            b['review']=[]
            if typ!='起始装备':
                b['relatedStart']=b['related'][0]['start']
                for key in ('分类','本质','体积','描述'):
                    if key in b['fields']:
                        b['fields'][key]=b['fields'][key][:1]

def templates(text):
    # 原表有空单元格，索引里的“刀”缺最后一格。以伤害列反推每行起点。
    upper=text.index('说明：')
    rows=list(re.finditer(r'(?m)^([^\n]+)\n\n(特殊|\d+L)\n\n',text))
    assert len(rows)==30
    def note(i,j):
        return dict(start=i,text=text[i:j].rstrip(),name=text[i:j].splitlines()[0],kind='说明',fields={},review=[])
    yield note(0,rows[0].start())
    for index,m in enumerate(rows):
        start=m.start()
        end=rows[index+1].start() if index+1<len(rows) else len(text)
        last=start<upper<end
        raw=text[start:upper if last else end].rstrip()
        name,damage,skill,category,form,size,*rest=raw.split('\n\n')
        assert size.isdigit()
        fields={'分类':[category],'专业':[skill],'体积':[size],'伤害类型':[form],
                '基本属性':['武器伤害'+damage],'特殊属性':rest}
        if start<upper:
            fields.update(价格=['10'],本质=['科技本质'])
        yield dict(start=start,name=name,text=raw,kind='候选物品',fields=fields,
                   review=[] if start<upper else ['远程模板未单独标价'],group='基础冷兵器模板')
        if last:
            yield note(upper,end)
