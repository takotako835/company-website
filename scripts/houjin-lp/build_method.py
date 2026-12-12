# 法人会員LPの「診断の作り方」(docs/content/Houjin/method.html)を書き出す。
# 設問と力の対応は、LP(index.html)の設問から読み取る。設問を直したら、これを実行し直す:
#   python scripts/houjin-lp/build_method.py
import re,html
src='docs/content/Houjin/index.html'; s=open(src,encoding='utf-8').read()
i=s.index('  var Q=['); j=s.index('  var SET=[]',i)
items=re.findall(r"\{f:(\d),s:'([^']*)',o:'([^']*)',m:'([^']*)',a:\[(.*?)\]\}",s[i:j]); assert len(items)==20
vc=re.search(r"common:\{([^}]*)\}",s).group(1); V=dict(re.findall(r"(\w+):'([^']*)'",vc))
tx=lambda t:re.sub(r'\{(\w+)\}',lambda m:V[m.group(1)],t)
F=[('目標設定力','どこへ、行くのか','動く前に、期限と「どうなっていれば合格か」を決める。'),('現状分析力','いま、どこにいるのか','思い込みではなく、事実から始める。'),('戦略思考力','どの道で、行くのか','やることと、やらないことを決める。'),('問題解決力','詰まったら、どう抜くか','起きたことの手前までさかのぼり、いちばん効く1か所を変える。'),('コミュニケーション力','それを、人にどう渡すか','結論から話す。相手の引っかかりを、先に聞く。')]
ind=sum(1 for it in items if '{' in ''.join(it))
qs=''
for fi,(n,q,d) in enumerate(F):
    rows=''.join('<li>%s</li>'%html.escape(tx(st)) for f,st,o,m,a in items if int(f)==fi)
    qs+='<div class="fq"><h3><span>0%d</span>%s<small>%s</small></h3><p class="def">%s</p><ol>%s</ol></div>\n'%(fi+1,n,q,d,rows)
page='''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>診断の作り方|中身の、パーソナルジム 法人会員</title>
<meta name="description" content="法人会員の診断(全10問)が、何を測り、どう点数を出し、何が分かって何が分からないのかを、そのまま書いたページです。">
<meta property="og:type" content="article">
<meta property="og:title" content="診断の作り方|中身の、パーソナルジム 法人向け">
<meta property="og:description" content="法人会員の診断(全10問)が、何を測り、どう点数を出し、何が分かって何が分からないのかを、そのまま書いたページです。">
<meta property="og:url" content="https://ywc-maido-okini.com/houjin/method.html">
<meta property="og:image" content="https://ywc-maido-okini.com/houjin/img/ogp.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://ywc-maido-okini.com/houjin/method.html">
<link rel="icon" href="./img/favicon.png" type="image/png" sizes="32x32">
<meta name="theme-color" content="#2F2A26">
<script>
/* 計測(Google アナリティクス)。下の '' に、測定ID(G- で始まる番号)を入れると、数え始めます。空のままなら、何も送りません。
   入れ方: python scripts/houjin-lp/set_ga.py G-XXXXXXXXXX (3つのページにまとめて入ります)
   このページから送るのは、開かれた回数だけです。 */
window.HOUJIN_GA_ID='G-N9DX0WZTEB';
if(location.protocol==='http:'&&location.hostname.indexOf('.')>0){location.replace('https://'+location.host+location.pathname+location.search+location.hash)}
(function(){var id=window.HOUJIN_GA_ID;window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
window.hjTrack=function(n,p){try{if(id)gtag('event',n,p||{})}catch(e){}};if(!id)return;
var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.appendChild(s);
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});gtag('set','allow_google_signals',false);gtag('set','allow_ad_personalization_signals',false);gtag('js',new Date());gtag('config',id);})();
</script>
<style>
@font-face{font-family:Anton;font-style:normal;font-weight:400;font-display:swap;src:url(./fonts/anton-latin.woff2)format("woff2");unicode-range:U+20-7E,U+A0-FF}
:root{--cream:#fdf9f3;--chalk:#f6efe6;--carbon:#2f2a26;--muted:#6a625a;--accent:#c2571e;--orange:#f39800;--rule:rgba(47,42,38,.2);
--sans:-apple-system,BlinkMacSystemFont,"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif;--num:Anton,"Arial Narrow",var(--sans)}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:var(--cream);color:var(--carbon);font-family:var(--sans);font-size:16px;line-height:1.9;font-feature-settings:"palt";word-break:auto-phrase;line-break:strict;overflow-wrap:anywhere;-webkit-font-smoothing:antialiased}
h1,h2,h3,p,ul,ol,dl,dd{margin:0}ul,ol{padding:0;list-style:none}a{color:inherit}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.bar{display:flex;align-items:center;gap:12px;background:var(--orange);font-size:13px;padding:8px 20px;margin:0}
.bar b{font-weight:900;letter-spacing:.2em;border:2px solid #2f2a26;padding:2px 8px 2px 10px}
.bar a{margin:-8px 0 -8px auto;font-weight:700;text-underline-offset:3px;min-height:44px;display:inline-flex;align-items:center}
.head{background:#2f2a26;color:#fdf9f3;padding:40px 0 56px}
.in{max-width:800px;margin:0 auto;padding:0 20px}
.tag{display:inline-flex;align-items:center;gap:10px;font-size:13px;font-weight:700;letter-spacing:.12em;color:#d8cec2}
.tag::before{content:"";width:28px;height:2px;background:var(--orange)}
h1{font-size:32px;line-height:1.35;font-weight:900;margin-top:16px}
.head p.l{margin-top:16px;max-width:34em;color:#d8cec2}
.sec{padding:56px 0}.sec.chalk{background:var(--chalk)}.sec.white{background:#fff}
.no{display:flex;align-items:flex-end;gap:16px}
.no b{font-family:var(--num);font-weight:400;font-size:44px;line-height:.8}
.no i{flex:1;height:1px;background:var(--rule);margin-bottom:2px}
.no span{font-size:13px;line-height:1;font-weight:700;letter-spacing:.2em;color:var(--muted)}
h2{font-size:24px;line-height:1.45;font-weight:700;margin:24px 0 20px}
.key{font-size:20px;line-height:1.7;font-weight:700;max-width:30em}
.lead{max-width:36em;margin-top:12px}
.note{font-size:13px;line-height:1.8;color:var(--muted);margin-top:12px}
.fq{border-top:1px solid var(--carbon);padding:20px 0 8px;margin-top:24px}
.listh{margin-top:48px;font-size:20px;line-height:1.5}
.listh small{display:block;font-size:13px;font-weight:700;color:var(--muted);margin-top:2px}
.fq h3{font-size:20px;line-height:1.5;display:flex;flex-wrap:wrap;align-items:baseline;gap:0 14px}
.fq h3 span{font-family:var(--num);font-weight:400;font-size:24px;color:var(--muted)}
.fq h3 small{font-size:13px;font-weight:700;color:var(--muted)}
.fq .def{font-size:14px;color:var(--muted);margin-top:4px}
.fq ol{margin-top:10px;border-bottom:1px solid var(--rule)}
.fq li{border-top:1px solid var(--rule);padding:10px 0;font-size:16px;line-height:1.7}
table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}
th,td{border-top:1px solid var(--rule);padding:10px 6px;text-align:center;font-weight:400}
thead th{font-size:13px;font-weight:700;color:var(--muted);border-top:0}
td.n{font-family:var(--num);font-size:24px}
tr:last-child td,tr:last-child th{border-bottom:1px solid var(--rule)}
.rows{border-bottom:1px solid var(--rule);margin-top:16px}
.rows li{display:grid;grid-template-columns:3.25rem 1fr;gap:16px;border-top:1px solid var(--rule);padding:16px 0}
.rows .k{font-family:var(--num);font-size:28px;line-height:1;color:var(--muted)}
.rows b{display:block;font-size:18px;line-height:1.6}
.rows small{display:block;font-size:14px;line-height:1.8;color:var(--muted);margin-top:4px}
.two{display:grid;gap:0}
.two > div{border-top:1px solid var(--carbon);padding:20px 0}
.two h3{font-size:18px}
.two ul{margin-top:8px}
.two li{position:relative;padding:6px 0 6px 20px;font-size:16px;line-height:1.7}
.two li::before{content:"";position:absolute;left:0;top:16px;width:8px;height:8px;background:var(--orange)}
.two .x li::before{background:var(--muted)}
@media(min-width:768px){.sec{padding:88px 0}h1{font-size:44px}h2{font-size:32px}.no b{font-size:56px}.two{grid-template-columns:1fr 1fr}.two > div:first-child{padding-right:32px}.two > div + div{padding-left:32px;border-left:1px solid var(--rule)}}
.btn{display:inline-flex;align-items:center;gap:16px;border-radius:9999px;background:var(--orange);color:#2f2a26;font-weight:700;text-decoration:none;padding:14px 28px;min-height:52px;margin-top:24px}
footer{background:#2f2a26;color:#d8cec2;text-align:center;padding:32px 20px;font-size:13px}
footer a{display:inline-flex;min-height:44px;align-items:center;margin:0 12px;text-decoration:none}
footer .ga{max-width:36em;margin:12px auto 0;line-height:1.9}
footer .ga a{display:inline;margin:0;text-decoration:underline;text-underline-offset:3px}
</style>
</head>
<body>
<p class="bar"><b>法人向け</b><a href="./">法人会員のページに戻る</a></p>
<header class="head"><div class="in">
  <p class="tag">中身の、パーソナルジム 法人会員</p>
  <h1>診断の作り方</h1>
  <p class="l">この点数は、何を測っているのか。どう出しているのか。何が分かって、何が分からないのか。作った側から、そのまま書きます。</p>
</div></header>
<main>
<section class="sec"><div class="in">
  <p class="no" aria-hidden="true"><b>01</b><i></i><span>測っているもの</span></p>
  <h2>測っているのは、仕事が進む5つの順番です。</h2>
  <p class="key">能力の高さではなく、ふだんの「動き方」を聞いています。</p>
  <p class="lead">問いは、仕事の場面です。3つの動き方から、いちばん近いものを選びます。選んだ動き方が、講座で扱う型にどれだけ近いかを、点にしています。</p>
  <p class="lead">問いは全部で20問あります。1回に出すのは10問で、5つの力に2問ずつです。測り直すと、前回出なかった問いが先に出ます。</p>
</div></section>
<section class="sec white"><div class="in">
  <p class="no" aria-hidden="true"><b>02</b><i></i><span>問いと力の対応</span></p>
  <h2>20問は、5つの力に4問ずつ対応しています。</h2>
  <p class="lead">同じ場面を、測る方の立場に合わせて、3通りの言い方で出しています。たとえば、報告の場面は次のようになります。</p>
  <ul class="rows">
    <li><span class="k">A</span><span><b>経営者の方が、ご自身を測るとき</b><small>「社員に、方針を説明するとき。」</small></span></li>
    <li><span class="k">B</span><span><b>相手(右腕にしたい人・部下)を測るとき</b><small>「その方が、あなたに報告をするとき。」</small></span></li>
    <li><span class="k">C</span><span><b>管理職・社員の方が、ご自身を測るとき</b><small>「上司に、報告をするとき。」</small></span></li>
  </ul>
  <h3 class="listh">20問の一覧<small>Aの言い方(経営者の方が、ご自身を測るとき)で載せています</small></h3>
'''+qs+'''  <p class="note">※業種を選ぶと、20問のうち%d問で、場面の言葉がその業種のものに替わります(売上の落ち方、クレーム、ミス、遅れ、競合の動きなど)。点のつけ方は変わりません。</p>
  <p class="note">※どの答えが何点かは、載せていません。答えを覚えて測ると、点数が動き方を表さなくなるためです。</p>
</div></section>
<section class="sec"><div class="in">
  <p class="no" aria-hidden="true"><b>03</b><i></i><span>点数の出し方</span></p>
  <h2>1問は3・2・1点。2問の合計を、100点に直します。</h2>
  <ul class="rows">
    <li><span class="k">1</span><span><b>1問ごとに、3・2・1点</b><small>型にいちばん近い動き方が3点、途中までできている動き方が2点、型から遠い動き方が1点です。2点も、悪い答えではありません。</small></span></li>
    <li><span class="k">2</span><span><b>1つの力は、2問の合計(2〜6点)</b><small>下の表で、40〜100点に直します。</small></span></li>
    <li><span class="k">3</span><span><b>5つの力を足して、合計(200〜500点)</b><small>いちばん低い合計は、200点です。0点にはなりません。</small></span></li>
  </ul>
  <table>
    <thead><tr><th scope="row">2問の合計</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th></tr></thead>
    <tbody><tr><th scope="row">その力の点数</th><td class="n">40</td><td class="n">55</td><td class="n">70</td><td class="n">85</td><td class="n">100</td></tr></tbody>
  </table>
  <p class="note">※1問ぶんの差は、15点です。ですから、15点の差は誤差の範囲と考えてください。30点以上の差を、違いの目安にしています。</p>
</div></section>
<section class="sec chalk"><div class="in">
  <p class="no" aria-hidden="true"><b>04</b><i></i><span>分かること・分からないこと</span></p>
  <h2>点数の細かい差には、意味を持たせていません。</h2>
  <p class="key">見ていただきたいのは、「ふたりのズレ」と「前と後の変化」です。</p>
  <div class="two">
    <div><h3>分かること</h3><ul>
      <li>5つの力のうち、どこがいちばん弱そうか。</li>
      <li>測った方の見立てと、ご本人の自己評価が、どの力でズレているか。</li>
      <li>日を置いて測ったとき、どの力が動いたか(30点以上の差)。</li>
    </ul></div>
    <div class="x"><h3>分からないこと</h3><ul>
      <li>能力の高さそのもの。人事評価や、昇進の判断には使えません。</li>
      <li>ほかの会社や、ほかの人とくらべた位置。平均や偏差値は、出していません。</li>
      <li>これからの成果。点数が高ければ成果が出る、とは言えません。</li>
    </ul></div>
  </div>
  <p class="lead" style="margin-top:28px"><b>ズレ点について。</b>ふたりの数字が並んだとき、5つの力それぞれの差を足した数字を、「ズレ点」として出しています(0〜300点)。どちらが高くても、差の大きさだけを足します。どちらが高く見ているかは、結果の画面に、力ごとに出ます。0に近いほど、ふたりの見え方がそろっています。どちらが正しいかを表す数字ではありません。</p>
  <p class="lead">自分で答える診断は、自分をどう見ているかが、そのまま出ます。相手を測る診断は、測る方の見方が出ます。だから、2人の数字を並べると、見え方の違いが分かります。</p>
</div></section>
<section class="sec"><div class="in">
  <p class="no" aria-hidden="true"><b>05</b><i></i><span>正直に書いておくこと</span></p>
  <h2>まだ、していないことがあります。</h2>
  <ul class="rows">
    <li><span class="k">1</span><span><b>統計での検証は、まだ行っていません。</b><small>同じ人が続けて測ったときに点が安定するか、点数が実際の仕事ぶりと合うか。この2つの検証は、していません。2026年12月から、どの答えが選ばれたかと点数を、お名前や呼び名とは結びつけずに集め始めました。数がたまったら、答えの偏りを見て、問いを直します。直したときは、このページに書きます。</small></span></li>
    <li><span class="k">2</span><span><b>問いは、講座の内容から当社が作りました。</b><small>5つの力と、その型は、代表が行っている講座で扱っているものです。外部の検査をもとにしたものではありません。</small></span></li>
    <li><span class="k">3</span><span><b>記録は、測った端末にだけ残ります。</b><small>名前は入りません。機種を変えると引き継がれないので、結果はPDFかLINEで控えを残してください。</small></span></li>
  </ul>
  <p class="lead" style="margin-top:28px">入会後は、この診断の結果を参考に、トレーニングの内容をお一人ずつ組み立てます。点数は、話を始めるための材料です。</p>
  <p><a class="btn" href="./#diag">2分で、測ってみる</a></p>
  <p class="note">ご本人に測ってもらうときは、<a href="./me.html">ご本人用のページ</a>(診断だけが開きます)をお使いください。ふたりの数字を並べるには、相手を測った結果の画面にある「ご本人に送るリンクをコピー」から送ります。</p>
</div></section>
</main>
<footer><p>運営 maido&amp;crafts strategy株式会社</p><p class="ga">このページは、改善のために、Google LLC の「Google アナリティクス」で、開かれた回数を数えています。診断のページでは、選ばれた答えと点数を、お名前や呼び名とは結びつけずに集めています。<a href="./#data">くわしく</a></p><p><a href="./">法人会員のページ</a><a href="https://maido-crafts-website.onrender.com/privacy/">プライバシーポリシー</a></p></footer>
</body>
</html>
'''%ind
open('docs/content/Houjin/method.html','w',encoding='utf-8').write(page); print('method.html',len(page),'industry items',ind)
