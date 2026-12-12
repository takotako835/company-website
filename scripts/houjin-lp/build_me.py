# ご本人用のページ(docs/content/Houjin/me.html)を、本編(index.html)から作る。
# 本編から、診断の章だけを残す。社長向けの文・料金・予約・LINEのボタンは、ページの中に入れない(見えないだけでなく、入っていない)。
# 題名と説明文も、中立のものにする(リンクをチャットに貼ったときに出るため)。
# 本編を直したら、必ずこれも実行する:  python scripts/houjin-lp/build_me.py
import re
s=open('docs/content/Houjin/index.html',encoding='utf-8').read()
def cut(a,b,new=''):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
# 題名・説明
s=re.sub(r'<title>.*?</title>','<title>仕事の進め方の診断(約2分)</title>',s,count=1)
s=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="仕事の場面を10個お見せします。ふだんの動き方に、いちばん近いものを選ぶだけです。約2分・登録は要りません。">',s,count=1)
# 本編は検索に載せるが、ご本人用のページは載せない
assert '<meta name="robots" content="index, follow">' in s
s=s.replace('<meta name="robots" content="index, follow">','<meta name="robots" content="noindex, nofollow">')
s=re.sub(r'<link rel="canonical" href="[^"]*">','<link rel="canonical" href="https://ywc-maido-okini.com/houjin/me.html">',s,count=1)
s=re.sub(r'<meta property="og:title" content="[^"]*">','<meta property="og:title" content="仕事の進め方の診断(約2分)">',s,count=1)
s=re.sub(r'<meta property="og:description" content="[^"]*">','<meta property="og:description" content="仕事の場面を10個お見せします。ふだんの動き方に、いちばん近いものを選ぶだけです。">',s,count=1)
s=re.sub(r'<meta property="og:url" content="[^"]*">','<meta property="og:url" content="https://ywc-maido-okini.com/houjin/me.html">',s,count=1)
s=re.sub(r'<meta property="og:image" content="[^"]*">','<meta property="og:image" content="https://ywc-maido-okini.com/houjin/img/ogp-me.png">',s,count=1)
s=re.sub(r'<meta property="og:site_name" content="[^"]*">','<meta property="og:site_name" content="仕事の進め方の診断">',s,count=1)
s=s.replace('<body>','<body class="guest">',1); assert 'class="guest"' in s
# 上の帯・ヘッダー・冒頭・目次を外す(プログラムが探す目印だけ、空のまま残す)
cut('<p class="biz-bar">','<main id="main">','')
i=s.index('<main id="main">'); j=s.index('<section class="sec white" id="diag"'); s=s[:i]+'<main id="main">\n<div class="hero" hidden></div>\n'+s[j:]
# 診断の章のあとは、すべて外す
i=s.index('<section class="sec white" id="diag"'); e=s.index('</section>',i)+10; j=s.index('</main>',e)
s=s[:e]+'\n<div id="contact" hidden></div><button type="button" id="cheer-share" hidden></button><p id="cheer-note" hidden></p>\n'+s[j:]
# フッター: 社名と、プライバシーポリシーだけ
i=s.index('<footer'); j=s.index('</footer>',i)+9
_c=s[s.index('<!--data-common-->'):s.index('<!--/data-common-->')]
s=s[:i]+'<footer class="dark"><div class="in"><p class="s">運営 maido&amp;crafts strategy株式会社</p><details class="fdata" id="data"><summary>このページで扱う情報について</summary><div class="fd">'+_c+'</div></details><ul style="display:flex!important"><li><a href="https://maido-crafts-website.onrender.com/privacy/">プライバシーポリシー</a></li></ul></div></footer>'+s[j:]
# 診断の章の中の、社長向けのもの(入口の説明・立場の選択・使い方・予約とLINE)を外す
cut('    <p class="no" aria-hidden="true"><b>02</b>','    <div id="dg" class="dg">','    <h1 id="h-dg" class="sr">仕事の進め方の診断</h1>\n')
cut('        <div class="dg-how2">','        <p class="note" style="margin-top:16px">※お名前や呼び名は、','        <div hidden><div class="dg-mode"></div><input id="dg-label"><button type="button" id="dg-other-go"></button><div id="dg-other-step"></div></div>\n')
s=re.sub(r'<p class="note" style="margin-top:16px">※お名前や呼び名は、.*?</p>','<p class="note" style="margin-top:16px">※お名前や呼び名は、どこにも送りません。診断を良くするために、どの答えが選ばれたかと点数を、お名前とは結びつけずに集めています(<a href="#data">くわしく</a>)。結果は、前回とくらべるために、この端末にだけ残ります。<a href="./method.html">診断の作り方</a></p>',s,count=1,flags=re.S)
# 結果の画面: 「ご本人にも測ってもらう」の枠・予約・LINE・流れの図・社長向けの注記を外す(目印だけ残す)
cut('            <div id="dg-zure" class="dg-zure" hidden>','            <p class="note yk">','            <div id="dg-zure" hidden><a id="dg-zure-line"></a><a id="dg-zure-mail"></a><button type="button" id="dg-zure-go"></button><p id="dg-zure-note"></p><p id="dg-ask"></p><button type="button" id="dg-ask-go"></button></div><a id="dg-form" hidden></a><a id="dg-line" hidden></a>\n')
s=re.sub(r'<p class="note yk">.*?</p>\n','',s,count=1,flags=re.S)
s=re.sub(r'<li id="act-next">.*?</li>','<li id="act-next" hidden><b id="act-next-t"></b><span id="act-next-d"></span><button type="button" id="dg-next-go"></button></li>',s,count=1,flags=re.S)
s=re.sub(r'<li id="act-team" hidden>.*?</li>','<li id="act-team" hidden><button type="button" id="dg-team"></button></li>',s,count=1,flags=re.S)
s=re.sub(r'<li id="act-card">.*?</li>','<li id="act-card" hidden><input type="checkbox" id="dg-card-hide"><button type="button" id="dg-card"></button></li>',s,count=1,flags=re.S)
s=re.sub(r'※10問の回答にもとづく目安です。能力や人事評価を決めるものではありません。入会後は、.*?</p>','※10問の回答にもとづく目安です。能力や人事評価を決めるものではありません。<a href="./method.html" target="_blank" rel="noopener">診断の作り方</a></p>',s,count=1,flags=re.S)
s=re.sub(r'    <p class="nx"><a href="#tokucho">.*?</p>\n','',s,count=1)
s=s.replace('右腕にしたい方や、秘書の方と一緒に見るときに。','ご自身の記録や、話すときの材料に。')
s=re.sub(r'<div class="sticky" id="sticky">.*?</div>','<div class="sticky" id="sticky" hidden></div>',s,count=1,flags=re.S)
s=re.sub(r'<ol class="path4 mini".*?</ol>','',s,count=1,flags=re.S)
# 念のため: 社長向けの言葉が、表示される文の中に残っていないかを確かめる(プログラムの中の文は別)
body=s[s.index('<body'):s.index('<script>')]
text=re.sub(r'<[^>]+>','',body)
bad=[w for w in ('育たない','右腕','60,000','読み解き','法人会員','料金','社長') if w in text]
assert not bad,[(w,text[max(0,text.index(w)-30):text.index(w)+20]) for w in bad]
open('docs/content/Houjin/me.html','w',encoding='utf-8').write(s); print('me.html',len(s))
