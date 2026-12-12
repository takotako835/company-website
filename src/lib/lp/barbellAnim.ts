/**
 * 広告LP /lp/yoyuu/ のアニメーション「まだ挙がらない」。原稿: docs/content/lp-yoyuu.md §24
 *
 * 見出しをそのまま絵にしたもの:
 *   バーベルが軽々と挙がる(100kg)→ 吹き出し形のプレート「で、結論は?」がかかる
 *   → 挙がらず、震えて止まる → 「だから、測る。」
 *
 * 時刻 t(秒)を渡すと、その瞬間の絵を canvas に描く。同じ関数を、LPの画面上の動きと、
 * 広告用GIFの書き出しの両方で使う(絵がずれないようにするため)。
 * 人物は描かない(見る人を笑う絵にしないため)。色と書体は LP専用のもの(docs/02 §2 例外)。
 * 吹き出しは墨色の地に明るい文字(明るい背景の上で、いちばん目立つように)
 */
export type AnimLayout = 'lp' | 'square' | 'vertical';

/** 1周の長さ(秒) */
export const ANIM_DURATION = 5;
/** 動きを減らす設定の人に見せる、止まった絵の時刻 */
export const ANIM_STILL_AT = 3.3;

// 明るい配色(2026年12月1日 変更): 生成りの地に、あたたかい墨色の線と文字。差し色はオレンジ
const BG = '#fdf9f3';
const FLOOR = '#eadfce';
const INK = '#2f2a26';
const ORANGE = '#f39800';
/** 文字に使うオレンジ(明るい地の上で読める濃さ) */
const ACCENT = '#b04e1a';
/** 締めの画面(キャッチコピー)の地。ページの濃い帯と同じ色 */
const DEEP = '#2f2a26';
/** 濃い地の上の文字 */
const CREAM = '#fdf9f3';
const JP = '"LP Gothic Black", -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", Meiryo, sans-serif';
const NUM = `"Anton", ${JP}`;

const clamp = (v: number, min = 0, max = 1): number => Math.min(max, Math.max(min, v));
/** 区間 [a, b] の中での進み具合(0〜1) */
const span = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
const easeOut = (x: number): number => 1 - (1 - x) ** 3;
const easeInOut = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x);

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 見出しの文を、数字だけ表示用書体+オレンジにして1行で描く。描いた幅を返す */
export function mixedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: 'left' | 'center',
  digitColor: string = ACCENT,
): void {
  const parts = text.split(/(\d+(?:kg)?)/).filter(Boolean);
  const fontOf = (part: string): string => (/^\d/.test(part) ? `400 ${size * 1.06}px ${NUM}` : `700 ${size}px ${JP}`);
  let width = 0;
  for (const part of parts) {
    ctx.font = fontOf(part);
    width += ctx.measureText(part).width;
  }
  let cursor = align === 'center' ? x - width / 2 : x;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const part of parts) {
    ctx.font = fontOf(part);
    ctx.fillStyle = /^\d/.test(part) ? digitColor : color;
    ctx.fillText(part, cursor, y);
    cursor += ctx.measureText(part).width;
  }
}

/** バーベル(バーと左右のプレート)を、中心 (cx, y) に描く */
export function barbell(ctx: CanvasRenderingContext2D, cx: number, y: number, u: number, length: number): void {
  const half = length / 2;
  // バー
  ctx.fillStyle = INK;
  roundRect(ctx, cx - half, y - 7 * u, length, 14 * u, 7 * u);
  ctx.fill();
  for (const side of [-1, 1]) {
    const edge = cx + side * half;
    // 外側の留め具
    ctx.fillStyle = INK;
    roundRect(ctx, edge - (side === 1 ? 0 : 26 * u), y - 16 * u, 26 * u, 32 * u, 5 * u);
    ctx.fill();
    // プレート(内側から 大・中・小)
    const plates: [number, number, number, string][] = [
      [142, 30, 200, ORANGE],
      [104, 26, 164, INK],
      [70, 22, 124, ORANGE],
    ];
    for (const [offset, w, h, color] of plates) {
      const px = edge - side * offset * u - (w * u) / 2;
      ctx.fillStyle = color;
      roundRect(ctx, px, y - (h * u) / 2, w * u, h * u, 8 * u);
      ctx.fill();
    }
  }
}

/** 吹き出しの形をしたプレート「で、結論は?」。下の先端がバーの中心 (cx, y) に乗る */
export function bubble(ctx: CanvasRenderingContext2D, cx: number, y: number, unit: number, scale: number): void {
  const u = unit * scale;
  const w = 540 * u;
  const h = 150 * u;
  const tail = 30 * u;
  const top = y - tail - h;
  ctx.fillStyle = INK;
  roundRect(ctx, cx - w / 2, top, w, h, 28 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 28 * u, top + h - 1);
  ctx.lineTo(cx + 28 * u, top + h - 1);
  ctx.lineTo(cx, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = BG;
  ctx.font = `800 ${62 * u}px ${JP}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('「で、結論は?」', cx, top + h / 2 + 2 * u);
}

/**
 * 時刻 t(秒)の絵を描く。
 * layout: lp = LPの中(横長・見出しは描かない)/ square = 広告の正方形 / vertical = 広告の縦型
 */
export function drawBarbell(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  time: number,
  layout: AnimLayout,
): void {
  const t = ((time % ANIM_DURATION) + ANIM_DURATION) % ANIM_DURATION;
  const ad = layout !== 'lp';
  const u = ad ? W / 1080 : W / 760; // 絵の基準の大きさ
  const cx = W / 2;

  // 絵の縦の配置
  const floor = layout === 'vertical' ? H * 0.62 : layout === 'square' ? H * 0.72 : H * 0.8;
  const rest = floor - 150 * u; // バーが下にあるときの高さ
  const lift = (layout === 'lp' ? 104 : 250) * u; // 挙がる高さ
  const length = (layout === 'lp' ? 690 : 920) * u;

  // ===== 動き =====
  // 0〜1.8秒: 3回、軽々と挙がる
  // 1.8〜2.4秒: 吹き出しのプレートが落ちてきて、バーに乗る
  // 2.4〜3.6秒: 挙げようとするが、少し浮いて震え、戻る
  // 3.6〜5.0秒: 「だから、測る。」
  let barY = rest;
  if (t < 1.8) {
    const rep = (t % 0.6) / 0.6;
    barY = rest - lift * (0.5 - 0.5 * Math.cos(2 * Math.PI * rep));
  }
  const drop = span(t, 1.8, 2.3);
  const landed = t >= 2.3;
  if (t >= 2.25 && t < 2.5) barY = rest + 10 * u * Math.sin(Math.PI * span(t, 2.25, 2.5)); // 乗った重みで少し沈む
  let shake = 0;
  if (t >= 2.5 && t < 3.6) {
    const effort = Math.sin(Math.PI * span(t, 2.5, 3.6)); // 力を入れて、抜ける
    barY = rest - lift * 0.1 * effort;
    shake = Math.sin(t * 55) * 5 * u * effort;
  }
  const outro = easeInOut(span(t, 3.6, 4.0));

  // ===== 背景 =====
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  // 床の線
  ctx.fillStyle = FLOOR;
  ctx.fillRect(cx - length * 0.62, floor, length * 1.24, 4 * u);

  // ===== 広告用の見出し(LPでは、ページの見出しと重なるので描かない) =====
  if (ad) {
    const top = layout === 'vertical' ? H * 0.13 : H * 0.11;
    const size = (layout === 'vertical' ? 76 : 68) * u;
    ctx.globalAlpha = 0.72;
    mixedLine(ctx, 'ベンチプレスは100kg挙がる。', cx, top, size, INK, 'center');
    ctx.globalAlpha = clamp(span(t, 1.9, 2.4));
    ctx.fillStyle = INK;
    ctx.font = `800 ${size}px ${JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('部長の「で、結論は?」は、', cx, top + size * 1.45);
    ctx.globalAlpha = clamp(span(t, 2.7, 3.1));
    ctx.fillText('まだ挙がらない。', cx, top + size * 2.9);
    ctx.globalAlpha = 1;
  }

  // 広告では、何の広告かが最初から分かるよう、下に診断の名前を出しておく
  if (ad) {
    const base = layout === 'vertical' ? H * 0.8 : H - 96 * u;
    ctx.fillStyle = INK;
    ctx.font = `800 ${(layout === 'vertical' ? 54 : 44) * u}px ${JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('仕事の戦闘力診断', cx, base);
    mixedLine(ctx, '11問・約2分・無料', cx, base + (layout === 'vertical' ? 76 : 58) * u, (layout === 'vertical' ? 40 : 32) * u, INK, 'center');
  }

  // ===== バーベル =====
  barbell(ctx, cx + shake, barY, u, length);

  // 重さの数字(挙がっている間だけ、バーの上に)
  if (t < 1.8) {
    ctx.fillStyle = ACCENT;
    ctx.font = `400 ${(layout === 'lp' ? 64 : 120) * u}px ${NUM}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('100kg', cx, barY - 40 * u);
  }

  // ===== 吹き出しのプレート =====
  if (t >= 1.8) {
    const from = -200 * u;
    const y = landed ? barY - 7 * u : from + (rest - 7 * u - from) * easeOut(drop);
    bubble(ctx, cx + shake, y, u, layout === 'lp' ? 0.68 : 1);
  }

  // LPでは、絵の下に小さく一言
  if (!ad) {
    ctx.font = `700 ${32 * u}px ${JP}`; // 画面上で13px以上になる大きさ
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = INK;
    ctx.globalAlpha = 0.8 * (1 - outro);
    ctx.fillText(t < 1.8 ? 'ベンチプレスは、挙がる。' : '「で、結論は?」は、まだ挙がらない。', cx, floor + 58 * u);
    ctx.globalAlpha = 1;
  }

  // ===== 締め: 余裕は、鍛えられる。だから、測る。 =====
  if (outro > 0) {
    ctx.globalAlpha = outro;
    ctx.fillStyle = DEEP;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = outro;
    const mid = layout === 'vertical' ? H * 0.4 : layout === 'square' ? H * 0.38 : H * 0.4;
    // キャッチコピー(前半は白、後半は差し色)
    const copySize = (layout === 'lp' ? 62 : 96) * u;
    ctx.font = `900 ${copySize}px ${JP}`;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    const head = '余裕は、';
    const tail = '鍛えられる。';
    const headW = ctx.measureText(head).width;
    const tailW = ctx.measureText(tail).width;
    const startX = cx - (headW + tailW) / 2;
    ctx.fillStyle = CREAM;
    ctx.fillText(head, startX, mid);
    ctx.fillStyle = ORANGE;
    ctx.fillText(tail, startX + headW, mid);
    // 下線(オレンジ)
    const lineW = (layout === 'lp' ? 120 : 180) * u * easeOut(span(t, 3.8, 4.3));
    ctx.fillStyle = ORANGE;
    ctx.fillRect(cx - lineW / 2, mid + 34 * u, lineW, 8 * u);
    ctx.textAlign = 'center';
    ctx.fillStyle = CREAM;
    ctx.font = `800 ${(layout === 'lp' ? 34 : 52) * u}px ${JP}`;
    ctx.fillText('だから、測る。', cx, mid + (layout === 'lp' ? 104 : 136) * u);
    if (ad) {
      ctx.fillStyle = CREAM;
      ctx.font = `700 ${46 * u}px ${JP}`;
      ctx.fillText('仕事の戦闘力診断', cx, mid + 230 * u);
      mixedLine(ctx, '11問・約2分・無料', cx, mid + 296 * u, 38 * u, CREAM, 'center', ORANGE);
      ctx.globalAlpha = 0.7 * outro;
      ctx.fillStyle = CREAM;
      ctx.font = `700 ${28 * u}px ${JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('maido&crafts strategy株式会社', cx, H - 70 * u);
    } else {
      mixedLine(ctx, '11問・約2分で、仕事の戦闘力を。', cx, mid + 160 * u, 30 * u, CREAM, 'center', ORANGE);
    }
    ctx.globalAlpha = 1;
  }
}

/** 「測定中」の長さ(秒)。結果の前に置く、短い間 */
export const MEASURE_DURATION = 2.4;

/**
 * サービスの印「中の芯」を描く(形は src/components/ui/BrandMark.astro と同じ。120の升目)。
 * x・y は左上、size は一辺。frame は枠の色。core(0〜1)は、オレンジの芯が上から下へ伸びた割合、
 * frameAlpha(0〜1)は、枠の濃さ(動画の最後で、芯が通ってから枠が出る動きに使う)
 */
export function brandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  frame: string,
  core = 1,
  frameAlpha = 1,
): void {
  const k = size / 120;
  const alpha = ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha = alpha * frameAlpha;
  ctx.strokeStyle = frame;
  ctx.lineWidth = 16 * k;
  ctx.lineJoin = 'miter';
  ctx.strokeRect(x + 20 * k, y + 36 * k, 80 * k, 48 * k);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(x + 52 * k, y + 4 * k, 16 * k, 112 * k * Math.min(1, Math.max(0, core)));
  ctx.restore();
}

/**
 * 「測定中」の絵。5つの力の目盛りが揺れ、数字が回り、測定の線が上から下へ走る。
 * 体組成計に乗って、数字が出るのを待つあの数秒のつもり。
 * 集計そのものは一瞬で終わっている。これは結果を見る前の間を作るための演出で、長くしない
 */
export function drawMeasuring(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  time: number,
  labels: string[],
): void {
  const u = W / 760;
  const left = 48 * u;
  const right = W - 48 * u;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // 見出し(点が増えていく)
  ctx.fillStyle = INK;
  ctx.font = `800 ${44 * u}px ${JP}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // 左上に、サービスの印を小さく置く。芯は、下の測定の線と同じ調子で、上から下へくり返し伸びる(芯を測っている、という絵)
  const markSize = 52 * u;
  const cycle = (time * 0.85) % 1;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(left + (52 / 120) * markSize, 44 * u + (4 / 120) * markSize, (16 / 120) * markSize, (112 / 120) * markSize);
  brandMark(ctx, left, 44 * u, markSize, INK, Math.min(1, cycle * 1.25));
  ctx.fillStyle = INK;
  ctx.fillText('測定中' + '・'.repeat(1 + (Math.floor(time * 3) % 3)), left + markSize + 14 * u, 92 * u);

  // 回る数字(時刻から決まる、でたらめな3桁)
  const spin = 100 + Math.floor(Math.abs(Math.sin(Math.floor(time * 14) * 12.9898)) * 400);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = `400 ${30 * u}px ${NUM}`;
  ctx.fillText('/ 500', right, 92 * u);
  const slash = ctx.measureText('/ 500').width;
  ctx.fillStyle = ACCENT;
  ctx.font = `400 ${88 * u}px ${NUM}`;
  ctx.fillText(String(spin), right - slash - 14 * u, 96 * u);

  // 5つの力の目盛り
  const trackX = left + 290 * u;
  const trackW = right - trackX;
  labels.slice(0, 5).forEach((label, index) => {
    const y = (168 + index * 58) * u;
    ctx.fillStyle = INK;
    ctx.font = `700 ${24 * u}px ${JP}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, left, y);
    roundRect(ctx, trackX, y - 7 * u, trackW, 14 * u, 7 * u);
    ctx.fillStyle = FLOOR;
    ctx.fill();
    const level = 0.5 + 0.42 * Math.sin(time * 5.2 + index * 1.37);
    roundRect(ctx, trackX, y - 7 * u, Math.max(14 * u, trackW * level), 14 * u, 7 * u);
    ctx.fillStyle = ORANGE;
    ctx.fill();
  });

  // 測定の線
  const top = 132 * u;
  const bottom = H - 26 * u;
  const pos = top + (bottom - top) * ((time * 0.85) % 1);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = INK;
  ctx.fillRect(left - 16 * u, pos, right - left + 32 * u, 3 * u);
  ctx.globalAlpha = 1;
}
