# Google アナリティクスの測定ID(G- で始まる番号)を、法人会員LPの3つのページにまとめて入れる。
#   入れる:   python scripts/houjin-lp/set_ga.py G-XXXXXXXXXX
#   止める:   python scripts/houjin-lp/set_ga.py off
# 入れたあとは、docs/content/Houjin/ の中身(index.html・me.html・method.html)を、サーバーに上げ直す。
import re,subprocess,sys
arg=sys.argv[1] if len(sys.argv)>1 else ''
gid='' if arg=='off' else arg
if gid and not re.fullmatch(r'G-[A-Z0-9]{6,14}',gid): sys.exit('測定IDは、G- で始まる番号です(例: G-AB12CD34EF)。')
for f in ('docs/content/Houjin/index.html','scripts/houjin-lp/build_method.py'):
    t=open(f,encoding='utf-8').read(); n=len(re.findall(r"window\.HOUJIN_GA_ID='[^']*';",t)); assert n==1,(f,n)
    open(f,'w',encoding='utf-8').write(re.sub(r"window\.HOUJIN_GA_ID='[^']*';","window.HOUJIN_GA_ID='%s';"%gid,t))
for b in ('scripts/houjin-lp/build_me.py','scripts/houjin-lp/build_method.py'): subprocess.run([sys.executable,b],check=True)
print('測定IDを入れました: '+gid if gid else '計測を止めました(何も送りません)。')
