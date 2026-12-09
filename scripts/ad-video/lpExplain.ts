/**
 * LPに置く、サービス説明の動画(約45秒・1080×1350)。筋トレ版と美容版を、同じ組み立てで作る。音なし・字幕だけで伝わる作り。
 * 読むのが大変な方が、この1本でLP全体の話をつかめるようにする。書いてあることは、すべてLPの本文にあること。
 *
 * 演出の決まり(2026年12月7日・CMの作り方で見直した):
 *   - 最初のコマから見出しが出ている(何も映っていない時間を作らない)
 *   - 1場面に、言いたいことは1つ。文は大きく、少なく
 *   - 上の目盛りは、進み具合を示す(あとどれくらいかが分かる)。このLPの模様「測る」を、そのまま役目にする
 *   - 場面は、下から上がって入り、上へ抜ける(紙をめくる向きをそろえる)
 *   - 最後に、冒頭の絵をもう一度見せる(挙がらないまま/空欄のまま)。その上にコピーを置き、「だから測る」で終える
 *
 * 流れ(秒):
 *   0.0  冒頭(筋トレ版: バーベル/美容版: 2枚のラベル)
 *   5.8  性格では、ありません。5つの力の問題です。
 *  10.0  流れは、3つです。
 *  13.2  1 測る    20.0  2 受け取る    26.4  3 相談する
 *  33.8  続けたい方だけ、コースへ
 *  38.2  余裕は、鍛えられる。/ 育てられる。(〜43.0)
 *
 * 決まり: 「!」・成果の約束・期限は入れない。コースの料金は入れない(LPの本文で見せる)。点数は「???」のまま。
 * 個別相談の料金(60分・3,000円)は src/lib/site.ts の CONSULT と同じ。そちらを変えたら、ここも直して書き出し直す。
 * 文を変えたら、LP(src/pages/lp/yoyuu・suhada の movieScript)も直す。
 * 書き出し: node scripts/ad-video/build.mjs explain / node scripts/ad-video/build.mjs explain-suhada
 */
import { barbell, bubble, roundRect } from '../../src/lib/lp/barbellAnim';
import { ACCENT, BG, CREAM, DEEP, FLOOR, INK, JP, NUM, ORANGE, POWERS, brandLockup, clamp, easeInOut, easeOut, span, text } from './yoyuuAd15';

/**
 * 8つの場面が、それぞれ終わる時刻(秒)。最後の値が、動画の長さになる。
 * 音声(代表の語り)を合わせるときは、語りの切れ目に合わせた値を渡す(各場面は、絵が出そろったあと、そのまま待つ)。
 * 場面の中の動きに要る長さ: 冒頭 5.8/5つの力 5.0/流れ 2.0/測る 4.4/受け取る 4.4/相談する 5.4/コース 3.2/締め 2.2 秒より短くはしない
 */
export const DEFAULT_CUTS = [5.8, 11.6, 14.8, 21.6, 28.0, 35.4, 39.8, 45];
const MIN_LENGTHS = [5.8, 5.0, 2.0, 4.4, 4.4, 5.4, 3.2, 2.2];

/** 場面の切れ目が、8つ・昇順・それぞれ必要な長さ以上かを確かめる */
export function checkCuts(cuts: number[]): number[] {
  if (cuts.length !== 8 || cuts.some((cut) => !Number.isFinite(cut))) throw new Error('場面の切れ目は、8つの数字で指定します');
  cuts.forEach((cut, index) => {
    const length = cut - (index === 0 ? 0 : cuts[index - 1]!);
    if (length < MIN_LENGTHS[index]! - 0.001) throw new Error(`${index + 1}つ目の場面が短すぎます(${length.toFixed(1)}秒。${MIN_LENGTHS[index]}秒以上にしてください)`);
  });
  return cuts;
}

/** 内容の確認用に止め絵を書き出す時刻(秒)。場面ごとに、終わる少し前。3枚目(流れは、3つです)は、LPで再生前に見せる絵にも使う */
export const stillsFor = (cuts: number[]): number[] => cuts.map((cut, index) => cut - (index === 0 ? 0.8 : 0.6));

export interface ExplainTheme {
  /** 冒頭の絵 */
  hook: 'barbell' | 'labels';
  /** 冒頭の見出し(1行目は前置き、2・3行目が本題) */
  head: [string, string, string];
  /** 「性格では、ありません。」の下の2行 */
  reframe: [string, string];
  /** 「次に鍛える」/「次に整える」 */
  next: string;
  /** 診断の名前 */
  diagName: string;
  /** キャッチコピーの後半(前半は「余裕は、」) */
  catchTail: string;
  /** 締めの1行 */
  closeLine: string;
}

export const YOYUU: ExplainTheme = {
  hook: 'barbell',
  head: ['ベンチプレスは100kg挙がる。', '部長の「で、結論は?」は、', 'まだ挙がらない。'],
  reframe: ['鍛えれば変わる、', '5つの力の問題です。'],
  next: '次に鍛える',
  diagName: '仕事の戦闘力診断',
  catchTail: '鍛えられる。',
  closeLine: 'まずは、測るところから。',
};

export const SUHADA: ExplainTheme = {
  hook: 'labels',
  head: ['美容液の成分は、30秒で語れる。', '自分の成果は、', '30秒で語れない。'],
  reframe: ['手入れで変わる、', '5つの力の問題です。'],
  next: '次に整える',
  diagName: '仕事の素肌力診断',
  catchTail: '育てられる。',
  closeLine: 'まずは、いまの状態を知るところから。',
};

const W = 1080;
const H = 1350;
const CX = 540;
type Ctx = CanvasRenderingContext2D;

/** 数字(3,000・100kg・10% も)だけ表示用の書体と差し色にして、1行で描く */
export function mixed(ctx: Ctx, value: string, x: number, y: number, size: number, color: string, alpha: number, align: 'left' | 'center' = 'center', digit: string = ACCENT): void {
  if (alpha <= 0) return;
  const parts = value.split(/(\d[\d,.]*(?:kg|%)?)/).filter(Boolean);
  const fontOf = (part: string): string => (/^\d/.test(part) ? `400 ${size * 1.06}px ${NUM}` : `900 ${size}px ${JP}`);
  let width = 0;
  for (const part of parts) {
    ctx.font = fontOf(part);
    width += ctx.measureText(part).width;
  }
  let cursor = align === 'center' ? x - width / 2 : x;
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const part of parts) {
    ctx.font = fontOf(part);
    ctx.fillStyle = /^\d/.test(part) ? digit : color;
    ctx.fillText(part, cursor, y);
    cursor += ctx.measureText(part).width;
  }
  ctx.globalAlpha = 1;
}

/** 上の目盛り。左から、進んだ分だけオレンジになる */
export function timeline(ctx: Ctx, progress: number, base: string, baseAlpha: number): void {
  for (let i = 0, x = 90; x <= 990; x += 18, i++) {
    const long = i % 5 === 0;
    const done = (x - 90) / 900 <= progress;
    ctx.globalAlpha = done ? 1 : baseAlpha;
    ctx.fillStyle = done ? ORANGE : base;
    ctx.fillRect(x, 130 - (long ? 26 : 12), 3, long ? 26 : 12);
  }
  ctx.globalAlpha = 1;
}

/** 場面を1つ描く。下から上がって入り、上へ抜ける */
export function scene(ctx: Ctx, t: number, from: number, to: number, draw: (s: number, alpha: number) => void, edge: 'first' | 'last' | '' = ''): void {
  if (t < from || t > to) return;
  const enter = edge === 'first' ? 1 : easeOut(span(t, from, from + 0.35));
  const exit = edge === 'last' ? 0 : easeInOut(span(t, to - 0.28, to));
  ctx.save();
  ctx.translate(0, 36 * (1 - enter) - 28 * exit);
  draw(t - from, enter * (1 - exit));
  ctx.restore();
}

/** 上に出す「いま、3つのうちのどこか」 */
const STEPS = ['測る', '受け取る', '相談する'];
function stepper(ctx: Ctx, active: number, alpha: number): void {
  if (alpha <= 0) return;
  STEPS.forEach((name, index) => {
    const x = 90 + index * 310;
    const on = index === active;
    ctx.globalAlpha = alpha;
    roundRect(ctx, x, 168, 280, 68, 34);
    if (on) {
      ctx.fillStyle = INK;
      ctx.fill();
    } else {
      ctx.strokeStyle = FLOOR;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    mixed(ctx, `${index + 1} ${name}`, x + 140, 215, 36, on ? CREAM : INK, alpha * (on ? 1 : 0.5), 'center', on ? ORANGE : INK);
  });
}

/** 冒頭の見出し3行。2行目が出たら、1行目は一段弱くする */
function hookHead(ctx: Ctx, theme: ExplainTheme, s: number, alpha: number, second: number, third: number): void {
  const weak = 1 - 0.5 * span(s, second - 0.1, second + 0.4);
  mixed(ctx, theme.head[0], CX, 300, 66, INK, alpha * weak);
  mixed(ctx, theme.head[1], CX, 404, 66, INK, alpha * easeOut(span(s, second, second + 0.35)), 'center', INK);
  mixed(ctx, theme.head[2], CX, 508, 66, INK, alpha * easeOut(span(s, third, third + 0.35)), 'center', INK);
}

/** 冒頭(筋トレ版): バーベルは挙がる。「で、結論は?」は挙がらない */
function hookBarbell(ctx: Ctx, theme: ExplainTheme, s: number, alpha: number): void {
  if (alpha <= 0) return;
  const floor = 1040;
  const rest = floor - 150;
  const lift = 210;
  const length = 920;
  let barY = rest;
  if (s >= 0.15 && s < 2.55) barY = rest - lift * (0.5 - 0.5 * Math.cos(2 * Math.PI * (((s - 0.15) % 0.8) / 0.8)));
  const landed = s >= 3.3;
  if (s >= 3.25 && s < 3.55) barY = rest + 12 * Math.sin(Math.PI * span(s, 3.25, 3.55));
  let shake = 0;
  if (s >= 3.8 && s < 5.5) {
    const effort = Math.abs(Math.sin(2 * Math.PI * span(s, 3.8, 5.5)));
    barY = rest - lift * 0.12 * effort;
    shake = Math.sin(s * 55) * 6 * effort;
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(CX - length * 0.56, floor, length * 1.12, 4);
  ctx.globalAlpha = 1;
  hookHead(ctx, theme, s, alpha, 2.8, 3.9);

  ctx.save();
  ctx.globalAlpha = alpha;
  barbell(ctx, CX + shake, barY, 1, length);
  if (s < 2.55) {
    ctx.fillStyle = ACCENT;
    ctx.font = `400 110px ${NUM}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('100kg', CX, barY - 36);
  }
  if (s >= 2.7) {
    const from = 560;
    const y = landed ? barY - 7 : from + (rest - 7 - from) * easeOut(span(s, 2.7, 3.3));
    ctx.globalAlpha = alpha * (landed ? 1 : span(s, 2.7, 2.9));
    bubble(ctx, CX + shake, y, 1, 1);
  }
  ctx.restore();
}

/** ラベル1枚(美容版)。dark = 自分のラベル(濃い地)。rows の値が空なら、空欄として描く */
function label(ctx: Ctx, x: number, y: number, w: number, h: number, dark: boolean, title: string, caption: string, rows: [string, string][], shown: number, s: number, note: string, noteAlpha: number, alpha: number): void {
  if (alpha <= 0) return;
  const ink = dark ? CREAM : INK;
  ctx.globalAlpha = alpha;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = dark ? DEEP : '#ffffff';
  ctx.fill();
  if (!dark) {
    ctx.strokeStyle = FLOOR;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  text(ctx, title, x + 36, y + 70, 34, ink, alpha * 0.7, 'left');
  text(ctx, caption, x + 36, y + 132, 30, ink, alpha * 0.7, 'left');
  rows.forEach(([name, amount], index) => {
    const rowY = y + 204 + index * 76;
    const show = clamp(shown - index);
    ctx.globalAlpha = alpha * 0.35;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(x + 36, rowY + 22);
    ctx.lineTo(x + w - 36, rowY + 22);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (name) {
      text(ctx, name, x + 36, rowY, 36, ink, alpha * show, 'left');
      ctx.globalAlpha = alpha * show;
      ctx.fillStyle = ACCENT;
      ctx.font = `400 40px ${NUM}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(amount, x + w - 36, rowY);
      ctx.globalAlpha = 1;
    } else if (index === 0 && Math.floor(s * 2.4) % 2 === 0) {
      // 空欄の1行目で、書き出しを待つ印が点滅する
      text(ctx, '?', x + 36, rowY, 40, ORANGE, alpha * show, 'left');
    }
  });
  if (noteAlpha > 0) {
    const noteY = y + h - 44;
    ctx.font = `900 34px ${JP}`;
    const noteW = ctx.measureText(note).width;
    ctx.globalAlpha = alpha * noteAlpha * 0.55;
    ctx.fillStyle = ORANGE;
    ctx.fillRect(x + 36, noteY - 10, noteW, 16);
    ctx.globalAlpha = 1;
    text(ctx, note, x + 36, noteY, 34, ink, alpha * noteAlpha, 'left');
  }
}

const INGREDIENTS: [string, string][] = [['ビタミンC', '10%'], ['セラミド', '2%'], ['レチノール', '0.1%']];
const BLANKS: [string, string][] = [['', ''], ['', ''], ['', '']];

/** 冒頭(美容版): 美容液の成分はすぐ言える。自分の成果の欄は、空いたまま */
function hookLabels(ctx: Ctx, theme: ExplainTheme, s: number, alpha: number): void {
  if (alpha <= 0) return;
  hookHead(ctx, theme, s, alpha, 2.6, 3.4);
  label(ctx, 90, 620, 430, 500, false, '美容液', '成分', INGREDIENTS, span(s, 0.3, 1.5) * 3, s, 'すぐ言える', easeOut(span(s, 1.6, 1.9)), alpha);
  const slide = easeOut(span(s, 2.6, 3.1));
  ctx.save();
  ctx.translate(0, 40 * (1 - slide));
  label(ctx, 560, 620, 430, 500, true, '自分', '今期の成果', BLANKS, 3, s, 'まだ言えない', easeOut(span(s, 4.2, 4.5)), alpha * slide);
  ctx.restore();
}

/** 5つの力が答える問い。仕事が進む順番(src/lib/fivePowers.ts と同じ並び・同じ文) */
export const POWER_ASKS = ['どこへ、行くのか', 'いま、どこにいるのか', 'どの道で、行くのか', '詰まったら、どう抜くか', 'それを、人にどう渡すか'];

/** 5つの力を、順番・問い・名前の3つで1行ずつ出す */
export function powerRows(ctx: Ctx, s: number, alpha: number, top: number, pitch: number, start: number, step: number): void {
  POWERS.forEach((name, index) => {
    const begin = start + index * step;
    const show = alpha * easeOut(span(s, begin, begin + 0.3));
    if (show <= 0) return;
    const y = top + index * pitch;
    mixed(ctx, `0${index + 1}`, 96, y, 40, INK, show * 0.55, 'left', INK);
    // 読点だけ、名前の読点と同じオレンジで描く。重ねると縁に墨色が残るので、前・読点・後ろの3つに分けて描く
    const [head, tail] = POWER_ASKS[index]!.split('、') as [string, string];
    text(ctx, head, 180, y, 46, INK, show, 'left');
    const headWidth = ctx.measureText(head).width;
    const commaWidth = ctx.measureText('、').width;
    text(ctx, '、', 180 + headWidth, y, 46, ORANGE, show, 'left');
    text(ctx, tail, 180 + headWidth + commaWidth, y, 46, INK, show, 'left');
    text(ctx, name, 180, y + 40, 26, INK, show * 0.62, 'left');
  });
}

/** 性格ではない。5つの力 */
function scenePowers(ctx: Ctx, theme: ExplainTheme, s: number, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, '性格では、ありません。', CX, 320, 84, INK, alpha);
  const sub = alpha * easeOut(span(s, 0.7, 1.0));
  mixed(ctx, theme.reframe[0], CX, 430, 58, INK, sub);
  mixed(ctx, theme.reframe[1], CX, 512, 58, INK, sub);
  powerRows(ctx, s, alpha, 632, 100, 1.3, 0.3);
  text(ctx, '1つ抜けると、次へ進めません。', CX, 1146, 44, INK, alpha * easeOut(span(s, 3.1, 3.4)));
  text(ctx, '人によって、弱いところが違います。', CX, 1208, 38, INK, alpha * 0.8 * easeOut(span(s, 4.0, 4.3)));
}

/** 流れは、3つです。 */
function sceneFlow(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  mixed(ctx, '流れは、3つです。', CX, 350, 84, INK, alpha);
  const rows: [string, string][] = [
    ['測る', '11問・約2分・無料'],
    ['受け取る', 'LINEで「7日間メニュー」'],
    ['相談する', '希望する方だけ・1対1で60分'],
  ];
  rows.forEach(([name, note], index) => {
    const begin = 0.4 + index * 0.4;
    const show = alpha * easeOut(span(s, begin, begin + 0.35));
    if (show <= 0) return;
    const y = 640 + index * 240;
    ctx.globalAlpha = show;
    ctx.fillStyle = FLOOR;
    ctx.fillRect(110, y - 150, 860, 4);
    ctx.fillStyle = ACCENT;
    ctx.font = `400 132px ${NUM}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(index + 1), 130, y);
    ctx.globalAlpha = 1;
    text(ctx, name, 250, y - 46, 76, INK, show, 'left');
    mixed(ctx, note, 252, y + 14, 40, INK, show * 0.85, 'left', INK);
  });
}

/** 1 測る */
function sceneMeasure(ctx: Ctx, theme: ExplainTheme, s: number, alpha: number): void {
  if (alpha <= 0) return;
  stepper(ctx, 0, alpha);
  mixed(ctx, '11問に、答えるだけ。', CX, 372, 80, INK, alpha);
  mixed(ctx, '約2分・無料。名前もメールも聞きません。', CX, 450, 42, INK, alpha * easeOut(span(s, 0.6, 0.9)), 'center', INK);

  const cy = 790;
  const R = 196;
  const point = (index: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
    return [CX + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const grid = alpha * span(s, 0.9, 1.3);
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
    ctx.globalAlpha = 1;
    // 並びは、上から時計回りに コミュニケーション力・目標設定力・現状分析力・戦略思考力・問題解決力(LPの結果画面と同じ)
    const labelAt: [number, number, CanvasTextAlign][] = [
      [CX, cy - R - 24, 'center'],
      [CX + R * 0.95 + 18, cy - R * 0.31 + 12, 'left'],
      [CX + R * 0.59 + 14, cy + R * 0.81 + 50, 'center'],
      [CX - R * 0.59 - 14, cy + R * 0.81 + 50, 'center'],
      [CX - R * 0.95 - 18, cy - R * 0.31 + 12, 'right'],
    ];
    [4, 0, 1, 2, 3].forEach((powerIndex, i) => {
      const [x, y, align] = labelAt[i]!;
      text(ctx, POWERS[powerIndex]!, x, y, 36, INK, grid, align);
    });
  }
  // 中の形。測っている間は揺れ、点線の「見本の形」で止まる
  const grow = easeOut(span(s, 1.3, 2.1));
  const settled = s >= 3.0;
  if (grow > 0) {
    const base = [0.55, 0.4, 0.62, 0.78, 0.86];
    const wobble = settled ? 0 : 0.1 * (1 - span(s, 2.7, 3.0));
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const [x, y] = point(i, R * grow * clamp(base[i]! + wobble * Math.sin(s * 9 + i * 1.7), 0.2, 1));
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
    // まん中の点数。回って、「???」で止まる(見る人の点数は、測るまで分からない)
    const value = settled ? '???' : String(100 + Math.floor(Math.abs(Math.sin(Math.floor(s * 14) * 12.9898)) * 400));
    ctx.fillStyle = INK;
    ctx.font = `400 96px ${NUM}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, CX, cy + 6);
    ctx.globalAlpha = 1;
  }
  const note = alpha * easeOut(span(s, 3.3, 3.7));
  mixed(ctx, '500点満点の点数と、', CX, 1130, 46, INK, note);
  mixed(ctx, `${theme.next}1か所が、その場で分かります。`, CX, 1196, 46, INK, note);
}

/** 2 受け取る */
function sceneGift(ctx: Ctx, theme: ExplainTheme, s: number, alpha: number): void {
  if (alpha <= 0) return;
  stepper(ctx, 1, alpha);
  text(ctx, '結果を、LINEに送る。', CX, 372, 80, INK, alpha);
  mixed(ctx, `${theme.next}力の「7日間メニュー」が届きます。`, CX, 450, 42, INK, alpha * easeOut(span(s, 0.6, 0.9)), 'center', INK);

  // 紙(メニューの見本)。下からすっと出る
  const up = easeOut(span(s, 0.9, 1.4));
  if (up > 0) {
    const top = 520 + 40 * (1 - up);
    ctx.globalAlpha = alpha * up;
    roundRect(ctx, 250, top, 580, 560, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = FLOOR;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = ORANGE;
    ctx.fillRect(250, top, 580, 12);
    ctx.globalAlpha = 1;
    mixed(ctx, '7日間メニュー', CX, top + 92, 52, INK, alpha * up);
    for (let day = 0; day < 7; day++) {
      const y = top + 160 + day * 54;
      const begin = 1.6 + day * 0.22;
      ctx.globalAlpha = alpha * up;
      ctx.fillStyle = INK;
      ctx.font = `400 34px ${NUM}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`DAY ${day + 1}`, 300, y);
      roundRect(ctx, 430, y - 7, 300, 14, 7);
      ctx.fillStyle = FLOOR;
      ctx.fill();
      const fill = easeOut(span(s, begin, begin + 0.4));
      if (fill > 0) {
        roundRect(ctx, 430, y - 7, Math.max(14, 300 * fill), 14, 7);
        ctx.fillStyle = ORANGE;
        ctx.fill();
        // できた印
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = alpha * up * span(s, begin + 0.3, begin + 0.45);
        ctx.beginPath();
        ctx.moveTo(752, y);
        ctx.lineTo(764, y + 12);
        ctx.lineTo(786, y - 14);
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
      ctx.globalAlpha = 1;
    }
  }
  const note = alpha * easeOut(span(s, 3.5, 3.9));
  mixed(ctx, '1日5分・7日間。PDF・6ページ。', CX, 1166, 46, INK, note);
  text(ctx, 'LINEは、続きを読みたい方だけで構いません。', CX, 1230, 36, INK, note * 0.8);
}

/** 3 相談する */
function sceneConsult(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  stepper(ctx, 2, alpha);
  text(ctx, '希望する方は、個別相談へ。', CX, 372, 72, INK, alpha);
  mixed(ctx, '代表と1対1・60分・3,000円', CX, 452, 46, INK, alpha * easeOut(span(s, 0.6, 0.9)));

  const rows = ['いま引っかかっている場面を、1つ伺う', 'どこで詰まっているかを、一緒に特定する', '明日からやることを、1つ決める'];
  rows.forEach((row, index) => {
    const begin = 1.3 + index * 1.0;
    const show = alpha * easeOut(span(s, begin, begin + 0.4));
    if (show <= 0) return;
    const y = 660 + index * 150;
    ctx.globalAlpha = show;
    ctx.fillStyle = FLOOR;
    ctx.fillRect(90, y - 92, 900, 4);
    ctx.fillStyle = ACCENT;
    ctx.font = `400 72px ${NUM}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`0${index + 1}`, 96, y + 8);
    ctx.globalAlpha = 1;
    mixed(ctx, row, 200, y, 40, INK, show, 'left', INK);
  });
  text(ctx, 'コースの説明の時間では、ありません。', CX, 1180, 46, INK, alpha * easeOut(span(s, 4.6, 5.0)));
}

/** 続けたい方だけ、コースへ */
function sceneCourse(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, '続けたい方だけ、', CX, 400, 84, INK, alpha);
  mixed(ctx, '1対1のコースへ。', CX, 510, 84, INK, alpha);
  mixed(ctx, 'コースは3つ。すべて1対1です。', CX, 640, 46, INK, alpha * easeOut(span(s, 0.7, 1.0)), 'center', INK);
  const line = easeOut(span(s, 1.5, 2.0));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(CX - 90 * line, 760, 180 * line, 8);
  ctx.globalAlpha = 1;
  const keep = alpha * easeOut(span(s, 1.6, 2.0));
  text(ctx, '個別相談で足りた方は、', CX, 900, 62, INK, keep);
  text(ctx, '進む必要はありません。', CX, 990, 62, ACCENT, keep);
  text(ctx, '料金と中身は、このページの下にあります。', CX, 1200, 36, INK, alpha * 0.8 * easeOut(span(s, 2.5, 2.9)));
}

/** 締めの絵(筋トレ版): 冒頭のバーベル。吹き出しがかかったまま、置いてある */
function closeBarbell(ctx: Ctx, alpha: number): void {
  const y = 392;
  const half = 300;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = CREAM;
  roundRect(ctx, CX - half, y - 5, half * 2, 10, 5);
  ctx.fill();
  for (const side of [-1, 1]) {
    const edge = CX + side * half;
    roundRect(ctx, edge - (side === 1 ? 0 : 18), y - 11, 18, 22, 4);
    ctx.fillStyle = CREAM;
    ctx.fill();
    const plates: [number, number, number, string][] = [[96, 20, 136, ORANGE], [70, 18, 110, CREAM], [48, 15, 84, ORANGE]];
    for (const [offset, w, h, color] of plates) {
      roundRect(ctx, edge - side * offset - w / 2, y - h / 2, w, h, 6);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  // 吹き出し
  roundRect(ctx, CX - 180, y - 126, 360, 100, 20);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(CX - 20, y - 27);
  ctx.lineTo(CX + 20, y - 27);
  ctx.lineTo(CX, y - 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = DEEP;
  ctx.font = `900 42px ${JP}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('「で、結論は?」', CX, y - 75);
  ctx.globalAlpha = 1;
}

/** 締めの絵(美容版): 冒頭の「自分」のラベル。成果の欄は、空いたまま */
function closeLabel(ctx: Ctx, s: number, alpha: number): void {
  const x = 330;
  const y = 232;
  ctx.globalAlpha = alpha;
  roundRect(ctx, x, y, 420, 196, 12);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, '自分|今期の成果', x + 28, y + 52, 28, CREAM, alpha * 0.75, 'left');
  for (let index = 0; index < 3; index++) {
    const rowY = y + 96 + index * 38;
    ctx.globalAlpha = alpha * 0.4;
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(x + 28, rowY + 14);
    ctx.lineTo(x + 392, rowY + 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  if (Math.floor(s * 2.4) % 2 === 0) text(ctx, '?', x + 28, y + 104, 30, ORANGE, alpha, 'left');
}

/** 余裕は、鍛えられる。/ 育てられる。 */
function sceneClose(ctx: Ctx, theme: ExplainTheme, s: number, progress: number): void {
  const fade = easeInOut(span(s, 0, 0.4));
  if (fade <= 0) return;
  ctx.globalAlpha = fade;
  ctx.fillStyle = DEEP;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.globalAlpha = fade;
  timeline(ctx, progress, CREAM, 0.35 * fade);
  ctx.restore();

  const motif = fade * easeOut(span(s, 0.2, 0.6));
  if (theme.hook === 'barbell') closeBarbell(ctx, motif);
  else closeLabel(ctx, s, motif);

  const copy = fade * easeOut(span(s, 0.6, 1.0));
  ctx.globalAlpha = copy;
  ctx.font = `900 96px ${JP}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const headW = ctx.measureText('余裕は、').width;
  const tailW = ctx.measureText(theme.catchTail).width;
  const startX = CX - (headW + tailW) / 2;
  ctx.fillStyle = CREAM;
  ctx.fillText('余裕は、', startX, 640);
  ctx.fillStyle = ORANGE;
  ctx.fillText(theme.catchTail, startX + headW, 640);
  const lineW = 180 * easeOut(span(s, 0.9, 1.4));
  ctx.fillRect(CX - lineW / 2, 678, lineW, 8);
  ctx.globalAlpha = 1;

  const info = fade * easeOut(span(s, 1.3, 1.7));
  text(ctx, theme.closeLine, CX, 800, 50, CREAM, info);
  text(ctx, theme.diagName, CX, 990, 64, CREAM, info);
  mixed(ctx, '11問・約2分・無料', CX, 1072, 46, CREAM, info, 'center', ORANGE);
  brandLockup(ctx, CX, 1138, 72, CREAM, fade * span(s, 1.5, 2.2));
  text(ctx, 'maido&crafts strategy株式会社', CX, 1262, 30, CREAM, 0.7 * info);
}

/** その版の「時刻 t(秒)の絵を、1080×1350 の座標で描く」関数を作る */
export function makeExplain(theme: ExplainTheme, cuts: number[] = DEFAULT_CUTS): (ctx: CanvasRenderingContext2D, time: number) => void {
  const [c1, c2, c3, c4, c5, c6, c7, end] = checkCuts(cuts) as [number, number, number, number, number, number, number, number];
  return (ctx, time) => {
    const t = clamp(time, 0, end);
    const progress = t / end;
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    if (t < c7 + 0.5) {
      timeline(ctx, progress, INK, 0.3);
      scene(ctx, t, 0, c1, (s, a) => (theme.hook === 'barbell' ? hookBarbell(ctx, theme, s, a) : hookLabels(ctx, theme, s, a)), 'first');
      scene(ctx, t, c1, c2, (s, a) => scenePowers(ctx, theme, s, a));
      scene(ctx, t, c2, c3, (s, a) => sceneFlow(ctx, s, a));
      scene(ctx, t, c3, c4, (s, a) => sceneMeasure(ctx, theme, s, a));
      scene(ctx, t, c4, c5, (s, a) => sceneGift(ctx, theme, s, a));
      scene(ctx, t, c5, c6, (s, a) => sceneConsult(ctx, s, a));
      scene(ctx, t, c6, c7 + 0.8, (s, a) => sceneCourse(ctx, s, a), 'last');
      // 冒頭の2場面だけ、下に診断の名前を出す(このあとは、流れの説明そのものが名前の代わりになる)
      text(ctx, theme.diagName, CX, 1290, 36, INK, 0.7 * (1 - span(t, c2 - 0.3, c2)));
    }
    sceneClose(ctx, theme, t - c7, progress);
  };
}
