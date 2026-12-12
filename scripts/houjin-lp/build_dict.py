"""法人会員LPの診断で集めるデータの一覧(docs/content/lp-houjin-data.md)を、index.html から作り直す。
使い方: python scripts/houjin-lp/build_dict.py
問いや選択肢の文を変えたら、index.html の DIAG_VER を上げてから、これを流す。"""
import re,pathlib
root=pathlib.Path(__file__).resolve().parents[2]
s=(root/'docs/content/Houjin/index.html').read_text(encoding='utf-8')
ver=re.search(r"DIAG_VER='([^']+)'",s).group(1)
body=s[s.index('var Q=['):s.index('var SET=[]')]
items=re.findall(r"\{f:(\d),s:'(.*?)',o:'(.*?)',m:'(.*?)',a:\[\['(.*?)',(\d)\],\['(.*?)',(\d)\],\['(.*?)',(\d)\]\]\}",body)
assert len(items)==20,len(items)
FK=['goal','analysis','strategy','solve','comm']; FN=['目標設定力','分析力','戦略立案力','問題解決力','コミュニケーション力']
names=re.findall(r"\{k:'(\w+)',n:'(.*?)'",s)
if len(names)>=5: FN=[n for _,n in names[:5]]
c=[0]*5; rows=[]
for it in items:
    f=int(it[0]); c[f]+=1
    opts={int(it[5]):it[4],int(it[7]):it[6],int(it[9]):it[8]}
    rows.append((FK[f]+str(c[f]),FN[f],it[1],it[2],it[3],opts))
o=[]
o.append(f'''# 法人会員LP 診断で集めるデータの一覧

`python scripts/houjin-lp/build_dict.py` で作り直す(手で書き換えない)。問いの版: **{ver}**

## 1. 考え方

- 集める先は Google アナリティクス(測定ID は index.html の `HOUJIN_GA_ID`)。呼び名・お名前・会社名・連絡先は送らない
- 1回の測定で、`diag_answer` が10件、`diag_result` が1件、ふたりで測ったご本人の分には `zure_result` が1件
- すべてに `ver`(問いの版)が付く。**問いや選択肢の文を変えたら、`DIAG_VER` を上げる**。版をまたいで足し合わせない
- 問いの番号(`goal1` など)は、index.html の `Q` の並び順で決まる。問いを足すときは、同じ力の最後に足す。並べ替えない

## 2. イベントと、付いてくる項目

| イベント | いつ | 項目 |
|---|---|---|
| diag_progress | 3問目・6問目・9問目に着いたとき | n(着いた問いの数)・who・ver |
| diag_answer | 測り終えたとき、10問ぶん | q(問いの番号)・pick(選んだ答えの点。3が型どおり)・pos(画面で上から何番目にあったか)・who・ind・ver |
| diag_result | 測り終えたとき | who・ind・total(合計)・band(合計の帯)・weak(いちばん低い力)・strong(いちばん高い力)・s_goal〜s_comm(力ごとの点)・paired・retake・delta(前回との差。測り直しのときだけ)・secs(かかった秒)・ver |
| zure_result | ふたりで測ったご本人が、測り終えたとき | zure(ズレ点)・zband(ズレ点の帯)・top(いちばんズレた力)・dir(other_high = 測った方が高く見ている / self_high = ご本人が高く見ている)・d_goal〜d_comm(測った方の点 − ご本人の点)・ind・ver |

- who: self = 経営者が自分を / other = 相手を測る / me = 管理職・社員が自分を
- ind: common・maker・shop・service・it
- weak・strong・top の値: goal・analysis・strategy・solve・comm・even(差なし)

## 3. 問いと、答えの番号

pick は、選んだ答えの点。3 が型どおり、1 がいちばん遠い。場面の文は、立場で替わる(経営者 / 相手を測る / 管理職・社員)。`{{ }}` は、業種で替わる言葉。
''')
for q,fn,st,ot,mt,opts in rows:
    o.append(f'### {q}({fn})\n\n- 経営者: {st}\n- 相手を測る: {ot}\n- 管理職・社員: {mt}\n\n| pick | 答え |\n|---|---|\n'+''.join(f'| {k} | {opts[k]} |\n' for k in (3,2,1)))
o.append('''## 4. 数がたまったら、見ること

| 見ること | 使う項目 | 分かること | 直すところ |
|---|---|---|---|
| 答えの偏り | diag_answer の q × pick | 9割が同じ答えを選ぶ問いは、差がつかない | その問いの場面か、選択肢 |
| 位置の偏り | diag_answer の pos | 上の答えばかり選ばれるなら、読まずに押している | 問いの長さ、問いの数 |
| 途中でやめる場所 | diag_progress の n | 何問目で離れるか | その前後の問い |
| 立場による違い | diag_result の who × s_〜 | 経営者の自己評価と、相手を測った点の差 | 記事や資料の材料 |
| 業種による違い | diag_result の ind × weak | 業種ごとに、弱い力が違うか | 業種別の案内、研修の題材 |
| ズレの傾向 | zure_result の top × dir | どの力で、どちら向きにズレやすいか | 読み解きで最初に聞くこと、記事の材料 |
| 測り直しの変化 | diag_result の retake = yes の delta | 3か月後に、点が動いているか | トレーニングの中身 |
| かかった時間 | diag_result の secs | 30秒未満は、読まずに押した分。集計から外す | (集計の決まり) |

## 5. 守ること

- 30件に満たない区分(たとえば「IT × 相手を測る」)は、割合を外に出さない。個人が推し量れてしまうため
- 外に出すときは、「このLPで測った方の集計」であることと、件数と期間を添える。世の中全体の数字のようには書かない
- 自分たちが確認で測った分も混ざる。公開の前後の日は、集計から外す
''')
(root/'docs/content/lp-houjin-data.md').write_text('\n'.join(o),encoding='utf-8'); print('lp-houjin-data.md',len(rows),'questions ver',ver)
