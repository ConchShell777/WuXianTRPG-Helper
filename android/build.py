import os, subprocess, json, zipfile
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
sdk=Path(os.environ['ANDROID_HOME'])
jdk=Path(os.environ['JAVA_HOME'])/'bin'
tools=sdk/'build-tools/36.0.0'
jar=sdk/'platforms/android-36/android.jar'
out=Path('out')
for sub in ['classes','dex']:(out/sub).mkdir(parents=True,exist_ok=True)
def run(*cmd):
    subprocess.run(list(map(str,cmd)),check=True)
run(tools/'aapt2.exe','compile','--dir','res','-o','out/res.zip')
run(tools/'aapt2.exe','link','-I',jar,'--manifest','AndroidManifest.xml','-o','out/raw.apk','out/res.zip')
run(jdk/'javac.exe','-encoding','UTF-8','-source','8','-target','8','-classpath',jar,'-d','out/classes','MainActivity.java')
run(jdk/'java.exe','-cp',tools/'lib/d8.jar','com.android.tools.r8.D8','--min-api','26','--lib',jar,'--output','out/dex',*Path('out/classes').rglob('*.class'))
root=Path('..')
apk=root/'dist/Wuxian-TRPG-0.1.6.apk'
apk.parent.mkdir(exist_ok=True)
with zipfile.ZipFile('out/raw.apk','a',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
    z.write('out/dex/classes.dex','classes.dex')
    z.writestr('assets/library','['+(root/'books/rm31/book.json').read_text('utf-8-sig')+']')
    for path in ['favorites.js','favorites.css','book.svg','enhancements.html','enhancement-data.js','abilities.html','abilities.js','audit-titles.js','audit-schools.js','audit-arts.js','ability-split.js','ability-tags.js','ability-traits.js','assess.js','atlas.html','atlas.css','atlas.js','terms.js','books/rm31/abilities.json','books/rm31/atlas.json','search.html','character.html','library.js','pool-data.js','huanwu.js','mobile.css','mobile.js',*[p.name for p in root.glob('character*.js')]]:
        data=(root/path).read_text('utf-8-sig')
        if path=='search.html':
            data=data[:data.index('<script>')]+data[data.index('</script>')+9:]
        if path=='mobile.js':
            data=data.replace("matchMedia('","matchMedia('all, ",1)
        if path=='mobile.css':
            data=data.replace('@media(max-width:800px),(pointer:coarse) and (max-width:1100px)','@media all')
        z.writestr('assets/'+path,data)
    for prefix in ['','books/rm31/']:
        index=prefix+'index.json'
        z.write(root/index,'assets/'+index)
        for item in json.loads((root/index).read_text('utf-8-sig'))['files']:
            path=prefix+item['path']
            z.write(root/path,'assets/'+path)
run(tools/'zipalign.exe','-f','4','out/raw.apk','out/aligned.apk')
signer=[jdk/'java.exe','-jar',tools/'lib/apksigner.jar']
run(*signer,'sign','--ks',Path.home()/'.android/debug.keystore','--ks-key-alias','androiddebugkey','--ks-pass','pass:android','--out',apk,'out/aligned.apk')
run(*signer,'verify','--verbose',apk)
with zipfile.ZipFile(apk) as z:
    assert z.testzip() is None
    print(apk,len(z.namelist()),apk.stat().st_size)



