# LINEのAI相談の、相談の終わりの評価に使う2枚の絵を作る(押して選ぶ札)。
#   python scripts/linebot/ratecard.py  →  public/linebot/rate-good.png・rate-bad.png(600×600)
# 絵文字は使わず、◎と△の形を描く。色は、HPと同じ(生成り・墨色・オレンジ)。
# 押したときの動きは src/lib/linebot/lineMessages.ts の rateCard。絵を変えたら、そこの版(?v=)の数字を上げる。
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/linebot'
S, N = 2, 600
CREAM, INK, ORANGE, LINE = '#FDF9F3', '#2F2A26', '#F39800', '#DDD3C5'


def font(size):
    f = ImageFont.truetype('C:/Windows/Fonts/NotoSansJP-VF.ttf', size * S)
    f.set_variation_by_name('Bold')
    return f


def card(name, bg, fg, label, draw_icon, border=None):
    img = Image.new('RGB', (N * S, N * S), CREAM)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, N * S - 1, N * S - 1], radius=56 * S, fill=bg, outline=border, width=(6 * S if border else 0))
    draw_icon(d, 300 * S, 235 * S, fg, bg)
    d.text((300 * S, 440 * S), label, font=font(72), fill=fg, anchor='mt')
    img.resize((N, N), Image.LANCZOS).save(OUT / name, optimize=True)
    print(OUT / name, (OUT / name).stat().st_size // 1024, 'KB')


def good(d, cx, cy, fg, bg):  # ◎
    r = 150 * S
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=fg, width=30 * S)
    r = 78 * S
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=fg, width=30 * S)


def bad(d, cx, cy, fg, bg):  # △
    r = 165 * S
    pts = [(cx, cy - r), (cx + int(r * 0.95), cy + int(r * 0.78)), (cx - int(r * 0.95), cy + int(r * 0.78))]
    d.polygon(pts, fill=fg)
    k = 0.62
    inner = [(cx, cy - int(r * k) + 26 * S), (cx + int(r * 0.95 * k), cy + int(r * 0.78) - 30 * S), (cx - int(r * 0.95 * k), cy + int(r * 0.78) - 30 * S)]
    d.polygon(inner, fill=bg)


OUT.mkdir(parents=True, exist_ok=True)
card('rate-good.png', ORANGE, INK, '役に立った', good)
card('rate-bad.png', CREAM, INK, 'いまひとつ', bad, border=LINE)
