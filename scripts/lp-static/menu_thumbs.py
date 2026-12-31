"""7日間メニュー(PDF)の表紙と中のページを、1枚の小さな画像にする。
結果の画面の「LINEで届くプレゼント」に置く(2026年12月31日)。PDFを作り直したら、これも作り直す。
使い方: python scripts/lp-static/menu_thumbs.py   (PyMuPDF と Pillow が要る)
出す先: public/menu/menu-<力のid>.webp(HPのLP用)。レンタルサーバー用には、書き出しの道具(yoyuu.cjs)がここから写す。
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
