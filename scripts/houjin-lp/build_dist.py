"""サーバーに上げる版を作る。
docs/content/Houjin/(手を入れる元)から、output/納品_20261210_BizDaneLP/01_サーバーにアップ/houjin/ へ。
HTML・CSS・スクリプトの中の、内部向けの注記(コメント)と、行頭の空白・空行を取り除く。動きは変えない。
使い方: python scripts/houjin-lp/build_dist.py   (元を直したら、毎回流す。zip も作り直す)"""
import re,shutil,pathlib,sys
root=pathlib.Path(__file__).resolve().parents[2]
src=root/'docs/content/Houjin'
out=root/'output/納品_20261210_BizDaneLP/01_サーバーにアップ/houjin'
BS=chr(92)
NOTICE='<!-- (c) maido&crafts strategy株式会社。診断の問い・文・構成の、無断での転載と複製を禁じます。 -->\n'

def strip_js(js):
    """文字列の中は触らずに、// と /* */ の注記だけを消す。"""
    o=[];i=0;n=len(js);prev=''   # prev = 直前の、空白でない文字(正規表現の始まりかを見分ける)
    while i<n:
        c=js[i]
        if c in '\'"`':
            j=i+1
            while j<n and js[j]!=c:
                j+=2 if js[j]==BS else 1
            o.append(js[i:j+1]);i=j+1;prev=c;continue
        if c=='/' and i+1<n and js[i+1]=='/':
            j=js.find('\n',i);j=n if j<0 else j;i=j;continue
        if c=='/' and i+1<n and js[i+1]=='*':
            j=js.find('*/',i+2);i=n if j<0 else j+2;continue
        if c=='/' and prev in '(,=:[!&|?{};\n' :   # 正規表現
            j=i+1;cls=False
            while j<n and (js[j]!='/' or cls):
                if js[j]==BS: j+=1
                elif js[j]=='[': cls=True
                elif js[j]==']': cls=False
                j+=1
            o.append(js[i:j+1]);i=j+1;prev='/';continue
        o.append(c)
        if not c.isspace(): prev=c
        elif c=='\n' and prev not in ')]}' and False: pass
        i+=1
    s=''.join(o)
    return '\n'.join(l.strip() for l in s.split('\n') if l.strip())

def strip_css(css):
    css=re.sub(r'/\*.*?\*/','',css,flags=re.S)
    return '\n'.join(l.strip() for l in css.split('\n') if l.strip())

def build(html):
    parts=re.split(r'(<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>)',html,flags=re.S)
    res=[]
    for p in parts:
        m=re.match(r'(<script\b[^>]*>)(.*?)(</script>)$',p,flags=re.S)
        if m:
            body=m.group(2)
            res.append(m.group(1)+('\n'+strip_js(body)+'\n' if 'application/ld+json' not in m.group(1) else body)+m.group(3));continue
        m=re.match(r'(<style\b[^>]*>)(.*?)(</style>)$',p,flags=re.S)
        if m: res.append(m.group(1)+'\n'+strip_css(m.group(2))+'\n'+m.group(3));continue
        p=re.sub(r'<!--.*?-->','',p,flags=re.S)
        p='\n'.join(l.strip() for l in p.split('\n') if l.strip())
        res.append(p)
    h=''.join(res)
    i=h.lower().index('<html')
    return h[:i]+NOTICE+h[i:]

# OneDrive がフォルダをつかんでいることがあるので、消さずに上書きする。元にないファイルだけ、消す
shutil.copytree(src,out,dirs_exist_ok=True)
for f in out.rglob('*'):
    if f.is_file() and not (src/f.relative_to(out)).exists():
        try: f.unlink()
        except OSError: print('消せませんでした:',f)
for f in ['index.html','me.html','method.html']:
    a=(src/f).read_text(encoding='utf-8'); b=build(a)
    (out/f).write_text(b,encoding='utf-8',newline='\n')
    left=len(re.findall(r'<!--',b))-1
    print(f,len(a.encode('utf-8')),'->',len(b.encode('utf-8')),'bytes | 残った注記',left)
# 文節での折り返しを入れる(HP・広告LPと同じ決まり。scripts/houjin-lp/phrase-step.mjs)
import subprocess
node=shutil.which('node') or r'C:\Program Files\nodejs\node.exe'
subprocess.run([node,str(root/'scripts/houjin-lp/phrase-step.mjs'),str(out)],check=True,cwd=str(root))
z=out.parent.parent/'houjin_アップ用'
if z.with_suffix('.zip').exists(): z.with_suffix('.zip').unlink()
shutil.make_archive(str(z),'zip',str(out.parent)); print('zip ok')
