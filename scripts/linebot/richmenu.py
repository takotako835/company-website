# LINEのAI相談の、トークの下に出るメニュー(リッチメニュー)の絵を作る。
#   python scripts/linebot/richmenu.py  →  public/linebot/richmenu.png(2500×1200)
# 押せる場所の区切りは、src/lib/linebot/richmenu.ts の AREAS と同じにする(片方を変えたら、もう片方も)。
# 色は、広告LPと同じ(生成り・墨色・オレンジ)。LINEの決まり: 幅800〜2500・高さ250以上・幅÷高さ1.45以上・1MBまで。
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/linebot/richmenu.png'
S = 2  # 大きく描いて、縮める(ふちをなめらかにする)
W, H, TOP = 2500, 1200, 680
CREAM, INK, ORANGE, LINE, MUTED = '#FDF9F3', '#2F2A26', '#F39800', '#DDD3C5', '#6A625A'


def font(size):
    f = ImageFont.truetype('C:/Windows/Fonts/NotoSansJP-VF.ttf', size * S)
    f.set_variation_by_name('Bold')
    return f


img = Image.new('RGB', (W * S, H * S), CREAM)
d = ImageDraw.Draw(img)
P = lambda *v: [x * S for x in v]


def label(cx, y, text, size, color):
    d.text((cx * S, y * S), text, font=font(size), fill=color, anchor='mt')


# ── 上の段: 相談を始める(オレンジ)・相談を終える(墨色)
d.rectangle(P(0, 0, 1250, TOP), fill=ORANGE)
d.rectangle(P(1250, 0, W, TOP), fill=INK)

# 始める: 吹き出し
cx, cy = 625, 250
d.rounded_rectangle(P(cx - 150, cy - 110, cx + 150, cy + 80), radius=44 * S, fill=INK)
d.polygon(P(cx - 80, cy + 70, cx - 20, cy + 70, cx - 95, cy + 150), fill=INK)
for dx in (-70, 0, 70):
    d.ellipse(P(cx + dx - 17, cy - 32, cx + dx + 17, cy + 2), fill=ORANGE)
label(625, 430, '相談を始める', 112, INK)
label(625, 580, 'maido!', 52, INK)

# 終える: 丸に、しるし
cx, cy = 1875, 255
d.ellipse(P(cx - 125, cy - 125, cx + 125, cy + 125), outline=CREAM, width=18 * S)
d.line(P(cx - 62, cy + 2, cx - 16, cy + 50, cx + 68, cy - 46), fill=CREAM, width=22 * S, joint='curve')
label(1875, 430, '相談を終える', 112, CREAM)
label(1875, 580, 'おおきに!', 52, CREAM)

# ── 下の段: 5つ
CW = W // 5
for i in range(1, 5):
    d.line(P(CW * i, TOP + 60, CW * i, H - 60), fill=LINE, width=4 * S)


def icon_left(cx, cy):  # 残り: 目盛りのある輪
    d.arc(P(cx - 80, cy - 80, cx + 80, cy + 80), 0, 360, fill=LINE, width=20 * S)
    d.arc(P(cx - 80, cy - 80, cx + 80, cy + 80), -90, 150, fill=ORANGE, width=20 * S)


def icon_book(cx, cy):  # これまでの型: 開いた手帳
    d.rounded_rectangle(P(cx - 96, cy - 74, cx - 6, cy + 74), radius=12 * S, fill=INK)
    d.rounded_rectangle(P(cx + 6, cy - 74, cx + 96, cy + 74), radius=12 * S, fill=INK)
    for dy in (-34, 0, 34):
        d.line(P(cx - 76, cy + dy, cx - 26, cy + dy), fill=CREAM, width=8 * S)
        d.line(P(cx + 26, cy + dy, cx + 76, cy + dy), fill=ORANGE, width=8 * S)


def icon_help(cx, cy):  # 使い方: 丸に「?」
    d.ellipse(P(cx - 84, cy - 84, cx + 84, cy + 84), outline=INK, width=14 * S)
    d.text((cx * S, cy * S), '?', font=font(110), fill=INK, anchor='mm')


def icon_person(cx, cy):  # 個別相談: 人が2人
    for dx, col in ((-52, INK), (52, ORANGE)):
        d.ellipse(P(cx + dx - 34, cy - 84, cx + dx + 34, cy - 16), fill=col)
        d.pieslice(P(cx + dx - 62, cy - 2, cx + dx + 62, cy + 170), 180, 360, fill=col)


def icon_home(cx, cy):  # ホームページ: 家
    d.polygon(P(cx, cy - 92, cx + 104, cy - 4, cx - 104, cy - 4), fill=INK)
    d.rectangle(P(cx - 70, cy - 6, cx + 70, cy + 84), fill=INK)
    d.rectangle(P(cx - 22, cy + 22, cx + 22, cy + 84), fill=CREAM)


ITEMS = ((icon_left, '残りを見る', '回数に数えません'), (icon_book, 'これまでの型', '続けた記録'), (icon_help, '使い方', ''), (icon_person, '個別相談', '人に見てもらう'), (icon_home, 'ホームページ', ''))
for i, (icon, name, sub) in enumerate(ITEMS):
    cx = CW * i + CW // 2
    icon(cx, TOP + 160)
    label(cx, TOP + 296, name, 60, INK)
    if sub:
        label(cx, TOP + 390, sub, 40, MUTED)

OUT.parent.mkdir(parents=True, exist_ok=True)
img.resize((W, H), Image.LANCZOS).save(OUT, optimize=True)
print(OUT, OUT.stat().st_size // 1024, 'KB')
