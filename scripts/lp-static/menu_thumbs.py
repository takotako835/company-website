"""7日間メニュー(PDF)の表紙と中のページを、1枚の小さな画像にする。
結果の画面の「LINEで届くプレゼント」に置く(2026年12月31日)。PDFを作り直したら、これも作り直す。
使い方: python scripts/lp-static/menu_thumbs.py   (PyMuPDF と Pillow が要る)
2027年1月1日 追加: 4ページ目(7日間メニュー)の1日目〜4日目を、スマホで字が読める大きさで切り出した画像も作る(menu-<力のid>-days.webp)。
出す先: public/menu/menu-<力のid>.webp と menu-<力のid>-days.webp(HPのLP用)。レンタルサーバー用には、書き出しの道具(yoyuu.cjs)がここから写す。
"""
import pathlib
import fitz
from PIL import Image, ImageDraw

REPO = pathlib.Path(__file__).resolve().parents[2]
PDF = REPO / 'output/納品_20261130_Segment3LP/01_サーバーにアップ/yoyuu/pdf'
OUT = REPO / 'public/menu'
W, H = 336, 400          # 画像の大きさ(表示は 112×133 ほど。3倍で作る)
PW = 250                 # 1ページの幅
LINE = (47, 42, 38)      # 墨色(ページのふち)
DAYS = (0.07, 0.170, 0.70, 0.555)  # 4ページ目から切る所(左・上・右・下。ページに対する割合)
DAYS_W = 760             # 切り出した画像の幅


def page(doc, n):
    px = doc[n].get_pixmap(dpi=110)
    im = Image.frombytes('RGB', (px.width, px.height), px.samples)
    im = im.resize((PW, round(PW * im.height / im.width)), Image.LANCZOS)
    ImageDraw.Draw(im).rectangle((0, 0, im.width - 1, im.height - 1), outline=LINE, width=2)
    return im


OUT.mkdir(exist_ok=True)
for power in ('goal', 'analysis', 'strategy', 'solve', 'comm'):
    doc = fitz.open(PDF / f'menu-{power}.pdf')
    if len(doc) != 6:
        raise SystemExit(f'menu-{power}.pdf が6ページではありません({len(doc)}ページ)')
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    canvas.paste(page(doc, 3), (W - PW, 0))      # うしろ: 4ページ目(7日間メニュー)
    canvas.paste(page(doc, 0), (0, H - round(PW * 842 / 595)))  # 手前: 表紙
    canvas.save(OUT / f'menu-{power}.webp', 'WEBP', quality=82, method=6)
    print(power, (OUT / f'menu-{power}.webp').stat().st_size)
    # 4ページ目の、見出しから4日目の途中まで。左の列(日・題・やること)だけを切る。表示は幅420pxまで(2倍で作る)
    px = doc[3].get_pixmap(dpi=150)
    p4 = Image.frombytes('RGB', (px.width, px.height), px.samples)
    box = (round(p4.width * DAYS[0]), round(p4.height * DAYS[1]), round(p4.width * DAYS[2]), round(p4.height * DAYS[3]))
    days = p4.crop(box)
    days = days.resize((DAYS_W, round(DAYS_W * days.height / days.width)), Image.LANCZOS)
    days.save(OUT / f'menu-{power}-days.webp', 'WEBP', quality=80, method=6)
    print(power, 'days', days.size, (OUT / f'menu-{power}-days.webp').stat().st_size)
