/**
 * SNS広告用の動画(筋トレ版・15秒・縦型 1080×1920)。音なし・字幕だけで伝わる作り。
 *
 * 流れ(LPの見出しと同じ言葉で始め、同じコピーで終える):
 *   0.0〜 3.2秒  ベンチプレスは100kg挙がる。(バーベルが3回、軽々と挙がる)
 *   3.2〜 6.6秒  部長の「で、結論は?」は、まだ挙がらない。(吹き出しのプレートがかかり、挙がらない)
 *   6.6〜 9.4秒  性格では、ありません。鍛えれば変わる、5つの力の問題です。(5つの力が順に出る)
 *   9.4〜12.3秒  だから、測る。500点満点で、いま何点でしょう。(五角形のグラフと、回る数字 → ???)
 *  12.3〜15.0秒  余裕は、鍛えられる。仕事の戦闘力診断|11問・約2分・無料
 *
 * 決まり: 「!」・成果の約束・料金・期限は入れない。点数は「???」で終える(見る人の点数を決めつけない)。
 * 大事な文字は、上 270px・下 360px の内側に置く(リールやストーリーズの画面の部品に隠れないように)。
 * 絵(バーベル・吹き出し)と色・書体は、LPの冒頭の動き(src/lib/lp/barbellAnim.ts)と同じものを使う。
 * 書き出し: node scripts/ad-video/build.mjs
 */
import { barbell, brandMark, bubble, mixedLine, roundRect } from '../../src/lib/lp/barbellAnim';

export const AD15_DURATION = 15;
/** 内容の確認用に止め絵を書き出す時刻(秒) */
export const AD15_STILLS = [1.2, 5.2, 8.9, 11.8, 14.2];

export const BG = '#fdf9f3';
export const FLOOR = '#eadfce';
export const INK = '#2f2a26';
export const ORANGE = '#f39800';
export const ACCENT = '#c2571e';
export const DEEP = '#2f2a26';
export const CREAM = '#fdf9f3';
export const JP = '"LP Gothic Black", -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", Meiryo, sans-serif';
export const NUM = `"Anton", ${JP}`;
export const POWERS = ['目標設定力', '現状分析力', '戦略思考力', '問題解決力', 'コミュニケーション力'];

export const clamp = (v: number, min = 0, max = 1): number => Math.min(max, Math.max(min, v));
export const span = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
export const easeOut = (x: number): number => 1 - (1 - x) ** 3;
export const easeInOut = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x);

type Ctx = CanvasRenderingContext2D;

export function text(ctx: Ctx, value: string, x: number, y: number, size: number, color: string, alpha = 1, align: CanvasTextAlign = 'center'): void {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px ${JP}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
  ctx.globalAlpha = 1;
}

/** 目盛りの線(このLPのただ1つの模様。「測る」を表す) */
export function ruler(ctx: Ctx, y: number, color: string, alpha: number): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (let i = 0, x = 90; x <= 990; x += 18, i++) {
    const long = i % 5 === 0;
    ctx.fillRect(x, y - (long ? 26 : 12), 3, long ? 26 : 12);
  }
  ctx.globalAlpha = 1;
}

/** 何の広告かが最初から分かるよう、下に診断の名前を出しておく */
function nameTag(ctx: Ctx, color: string, digit: string, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, '仕事の戦闘力診断', 540, 1452, 54, color, alpha);
  ctx.globalAlpha = alpha;
  mixedLine(ctx, '11問・約2分・無料', 540, 1524, 40, color, 'center', digit);
  ctx.globalAlpha = 1;
}

/** 場面1・2: バーベルは挙がる。「で、結論は?」は挙がらない */
function sceneBarbell(ctx: Ctx, t: number, alpha: number): void {
  if (alpha <= 0) return;
  const cx = 540;
  const floor = 1190;
  const rest = floor - 150;
  const lift = 250;
  const length = 920;

  // 0.3〜3.0秒: 3回、軽々と挙がる(1回 0.9秒)
  let barY = rest;
  if (t >= 0.3 && t < 3.0) {
    const rep = ((t - 0.3) % 0.9) / 0.9;
    barY = rest - lift * (0.5 - 0.5 * Math.cos(2 * Math.PI * rep));
  }
  // 3.2〜3.8秒: 吹き出しのプレートが落ちてきて、バーに乗る
  const drop = span(t, 3.2, 3.8);
  const landed = t >= 3.8;
  if (t >= 3.75 && t < 4.05) barY = rest + 12 * Math.sin(Math.PI * span(t, 3.75, 4.05)); // 乗った重みで沈む
  // 4.3〜6.3秒: 2回、挙げようとする。少し浮いて震え、戻る
  let shake = 0;
  if (t >= 4.3 && t < 6.3) {
    const effort = Math.abs(Math.sin(2 * Math.PI * span(t, 4.3, 6.3)));
    barY = rest - lift * 0.11 * effort;
    shake = Math.sin(t * 55) * 6 * effort;
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  // 床の線
  ctx.fillStyle = FLOOR;
  ctx.fillRect(cx - length * 0.56, floor, length * 1.12, 4);
  ctx.restore();

  // 見出し(LPの最初の見出しと同じ文)。2行目が出たら、1行目は一段弱くする
  const weak = 1 - 0.5 * span(t, 3.2, 3.8);
  ctx.globalAlpha = alpha * easeOut(span(t, 0, 0.35)) * weak;
  mixedLine(ctx, 'ベンチプレスは100kg挙がる。', cx, 450, 68, INK, 'center');
  ctx.globalAlpha = 1;
  text(ctx, '部長の「で、結論は?」は、', cx, 562, 68, INK, alpha * span(t, 3.3, 3.7));
  text(ctx, 'まだ挙がらない。', cx, 674, 68, INK, alpha * span(t, 4.5, 4.9));

  ctx.save();
  ctx.globalAlpha = alpha;
  barbell(ctx, cx + shake, barY, 1, length);
  // 重さの数字(挙がっている間だけ、バーの上に)
  if (t < 3.0) {
    ctx.fillStyle = ACCENT;
    ctx.font = `400 120px ${NUM}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('100kg', cx, barY - 40);
  }
  if (t >= 3.2) {
    const from = 420;
    const y = landed ? barY - 7 : from + (rest - 7 - from) * easeOut(drop);
    ctx.globalAlpha = alpha * (landed ? 1 : span(t, 3.2, 3.4));
    bubble(ctx, cx + shake, y, 1, 1);
  }
  ctx.restore();
}

/** 場面3: 性格ではない。鍛えれば変わる、5つの力 */
function scenePowers(ctx: Ctx, t: number, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, '性格では、ありません。', 540, 500, 84, INK, alpha * easeOut(span(t, 6.7, 7.0)));
  const sub = alpha * easeOut(span(t, 7.3, 7.6));
  text(ctx, '鍛えれば変わる、', 540, 620, 60, INK, sub);
  ctx.globalAlpha = sub;
  mixedLine(ctx, '5つの力の問題です。', 540, 706, 60, INK, 'center');
  ctx.globalAlpha = 1;

  // 5つの力が、上から順に出る。目盛りは、力ごとに違う長さまで伸びる
  const levels = [0.86, 0.52, 0.7, 0.92, 0.38];
  POWERS.forEach((name, index) => {
    const start = 7.8 + index * 0.2;
    const show = easeOut(span(t, start, start + 0.3));
    if (show <= 0) return;
    const y = 880 + index * 96;
    text(ctx, name, 96, y + 16, 44, INK, alpha * show, 'left');
    const trackX = 590;
    const trackW = 394;
    ctx.globalAlpha = alpha * show;
    roundRect(ctx, trackX, y - 9, trackW, 18, 9);
    ctx.fillStyle = FLOOR;
    ctx.fill();
    const grow = easeOut(span(t, start + 0.1, start + 0.7));
    roundRect(ctx, trackX, y - 9, Math.max(18, trackW * levels[index]! * grow), 18, 9);
    ctx.fillStyle = index === 4 ? INK : ORANGE; // いちばん短い1本だけ色を変える(次に鍛える1か所)
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

/** 場面4: だから、測る。五角形のグラフと、回る数字 */
function sceneMeasure(ctx: Ctx, t: number, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, 'だから、測る。', 540, 480, 88, INK, alpha * easeOut(span(t, 9.5, 9.8)));
  ctx.globalAlpha = alpha * easeOut(span(t, 10.0, 10.3));
  mixedLine(ctx, '500点満点で、いま何点でしょう。', 540, 568, 46, INK, 'center');
  ctx.globalAlpha = 1;

  // 回る数字。最後は「???」で止める(見る人の点数は、測るまで分からない)
  const settled = t >= 11.5;
  const spin = 100 + Math.floor(Math.abs(Math.sin(Math.floor(t * 14) * 12.9898)) * 400);
  const scoreAlpha = alpha * span(t, 10.1, 10.4);
  if (scoreAlpha > 0) {
    const label = settled ? '???' : String(spin);
    ctx.globalAlpha = scoreAlpha;
    ctx.font = `400 132px ${NUM}`;
    const numW = ctx.measureText(label).width;
    ctx.font = `400 56px ${NUM}`;
    const tailW = ctx.measureText(' / 500').width;
    const left = 540 - (numW + tailW) / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `400 132px ${NUM}`;
    ctx.fillStyle = ACCENT;
    ctx.fillText(label, left, 730);
    ctx.font = `400 56px ${NUM}`;
    ctx.fillStyle = INK;
    ctx.fillText(' / 500', left + numW, 730);
    ctx.globalAlpha = 1;
  }

  // 五角形のグラフ
  const cx = 540;
  const cy = 1080;
  const R = 236;
  const point = (index: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const grid = alpha * span(t, 9.6, 10.0);
  if (grid > 0) {
    ctx.globalAlpha = grid;
    ctx.strokeStyle = FLOOR;
    ctx.lineWidth = 3;
    for (const k of [1, 0.66, 0.33]) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const [x, y] = point(i, R * k);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(...point(i, R));
      ctx.stroke();
    }
    // 力の名前
    const labelAt: [number, number, CanvasTextAlign][] = [
      [cx, cy - R - 26, 'center'],
      [cx + R * 0.95 + 18, cy - R * 0.31 + 12, 'left'],
      [cx + R * 0.59 + 14, cy + R * 0.81 + 52, 'center'],
      [cx - R * 0.59 - 14, cy + R * 0.81 + 52, 'center'],
      [cx - R * 0.95 - 18, cy - R * 0.31 + 12, 'right'],
    ];
    // 並びは、上から時計回りに コミュニケーション力・目標設定力・現状分析力・戦略思考力・問題解決力(LPの結果画面と同じ)
    const order = [4, 0, 1, 2, 3];
    order.forEach((powerIndex, i) => {
      const [x, y, align] = labelAt[i]!;
      text(ctx, POWERS[powerIndex]!, x, y, 38, INK, grid, align);
    });
    ctx.globalAlpha = 1;
  }
  // 中の形。測っている間は揺れ、最後は点線の「見本の形」で止まる
  const grow = easeOut(span(t, 10.1, 10.9));
  if (grow > 0) {
    const base = [0.55, 0.4, 0.62, 0.78, 0.86];
    const wobble = settled ? 0 : 0.1 * (1 - span(t, 11.2, 11.5));
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const r = R * grow * clamp(base[i]! + wobble * Math.sin(t * 9 + i * 1.7), 0.2, 1);
      const [x, y] = point(i, r);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(243, 152, 0, 0.22)';
    ctx.fill();
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 6;
    ctx.setLineDash(settled ? [18, 12] : []);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
}

/**
 * サービスの印と名前(動画の最後の画面に出す。2026年12月9日 追加)。
 * x は、align が left なら左端、center なら中心。y は印の上端。p(0〜1)で、芯が上から下へ通り、あとから枠と名前が出る
 */
export const SERVICE_NAME = '中身の、パーソナルジム。';
export function brandLockup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  p: number,
  align: 'left' | 'center' = 'center',
): void {
  if (p <= 0) return;
  const fontSize = size * 0.5;
  const gap = size * 0.24;
  ctx.save();
  ctx.font = `900 ${fontSize}px ${JP}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  // 読点は「芯のかけら」(オレンジの斜めの短い線)で描く。形は src/components/ui/ServiceName.astro と同じ
  const [head, tail] = SERVICE_NAME.split('、');
  const headWidth = ctx.measureText(head).width;
  const shard = fontSize * 0.62;
  const width = size + gap + headWidth + shard + ctx.measureText(tail).width;
  const left = align === 'center' ? x - width / 2 : x;
  const rest = easeOut(span(p, 0.45, 1));
  ctx.globalAlpha = 1;
  brandMark(ctx, left, y, size, color, easeOut(span(p, 0, 0.6)), rest);
  ctx.globalAlpha = rest;
  ctx.fillStyle = color;
  const textX = left + size + gap;
  const textY = y + size / 2 + fontSize * 0.04;
  ctx.fillText(head, textX, textY);
  ctx.fillText(tail, textX + headWidth + shard, textY);
  const u = fontSize / 100;
  const sx = textX + headWidth;
  const sy = textY - fontSize / 2;
  ctx.fillStyle = '#f39800';
  ctx.beginPath();
  ctx.moveTo(sx + 5 * u, sy + 52 * u);
  ctx.lineTo(sx + 25 * u, sy + 52 * u);
  ctx.lineTo(sx + 42 * u, sy + 78 * u);
  ctx.lineTo(sx + 22 * u, sy + 78 * u);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 場面5: 余裕は、鍛えられる。 */
function sceneClose(ctx: Ctx, t: number): void {
  const fade = easeInOut(span(t, 12.3, 12.7));
  if (fade <= 0) return;
  ctx.globalAlpha = fade;
  ctx.fillStyle = DEEP;
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.globalAlpha = 1;
  ruler(ctx, 330, CREAM, 0.35 * fade);

  const mid = 800;
  const copy = fade * easeOut(span(t, 12.5, 12.9));
  ctx.globalAlpha = copy;
  ctx.font = `900 96px ${JP}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const head = '余裕は、';
  const tail = '鍛えられる。';
  const headW = ctx.measureText(head).width;
  const tailW = ctx.measureText(tail).width;
  const startX = 540 - (headW + tailW) / 2;
  ctx.fillStyle = CREAM;
  ctx.fillText(head, startX, mid);
  ctx.fillStyle = ORANGE;
  ctx.fillText(tail, startX + headW, mid);
  // 下線(オレンジ)
  const lineW = 180 * easeOut(span(t, 12.8, 13.3));
  ctx.fillRect(540 - lineW / 2, mid + 38, lineW, 8);
  ctx.globalAlpha = 1;

  const info = fade * easeOut(span(t, 13.1, 13.5));
  text(ctx, '仕事の戦闘力診断', 540, mid + 250, 64, CREAM, info);
  ctx.globalAlpha = info;
  mixedLine(ctx, '11問・約2分・無料', 540, mid + 332, 46, CREAM, 'center', ORANGE);
  ctx.globalAlpha = 1;
  brandLockup(ctx, 540, 1380, 84, CREAM, span(t, 13.3, 14.0));
  text(ctx, 'maido&crafts strategy株式会社', 540, 1530, 30, CREAM, 0.7 * info);
}

/** 時刻 t(秒)の絵を、1080×1920 の座標で描く(canvas の大きさが違うときは、呼ぶ側で拡大・縮小する) */
export function drawAd15(ctx: CanvasRenderingContext2D, time: number): void {
  const t = clamp(time, 0, AD15_DURATION);
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, 1080, 1920);

  if (t < 12.8) {
    ruler(ctx, 330, INK, 0.3);
    // 場面の切り替えは、短く重ねて消す
    sceneBarbell(ctx, t, 1 - span(t, 6.35, 6.65));
    scenePowers(ctx, t, span(t, 6.6, 6.8) * (1 - span(t, 9.15, 9.45)));
    sceneMeasure(ctx, t, span(t, 9.4, 9.6));
    nameTag(ctx, INK, ACCENT, 1);
  }
  sceneClose(ctx, t);
}
