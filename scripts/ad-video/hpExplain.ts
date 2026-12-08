/**
 * HPに置く、サービスと会社の説明の動画(約50秒・1080×1350)。音なし・字幕だけで伝わる作り。
 * サービスのページと会社案内を読まなくても、「何をする会社か」「何から始めるか」がつかめるようにする。
 * 書いてあることは、すべてHPの本文にあること(トップページ、会社案内、末尾の問い合わせブロック)。
 *
 * 演出の決まりは、広告LPの動画(lpExplain.ts)と同じ:
 *   最初のコマから見出しが出ている/1場面に言いたいことは1つ/上の目盛りが進み具合を示す/場面は下から入り、上へ抜ける
 *
 * 流れ(秒):
 *   0.0  体は、鍛えた。肌も、整えた。次は、中身。
 *   5.0  仕事の考え方と伝え方を、1対1で鍛える。(運動の施設ではない)
 *  10.5  鍛える部位は、5つです。
 *  16.0  メニューは、3つです。(測定/フォームチェック/パーソナルトレーニング)
 *  26.5  チームで通うこともできます。(法人)
 *  32.0  トレーナーは、ひとりです。(代表と会社)
 *  39.5  売り込みは、しません。(約束)
 *  45.5  余裕は、鍛えられる。(〜50.0)
 *
 * 決まり: 「!」・成果の約束・期限は入れない。コースの料金は入れない。
 * 個別相談の料金(60分・3,000円)は src/lib/site.ts の CONSULT と同じ。そちらを変えたら、ここも直して書き出し直す。
 * 代表の写真(src/assets/tamaoka.jpg)は、「トレーナーは、ひとりです。」の場面に入る。
 * 文を変えたら、HP側の文字版(src/components/ui/SiteMovie.astro の script)も直す。
 * 書き出し: node scripts/ad-video/build.mjs hp
 */
import { roundRect } from '../../src/lib/lp/barbellAnim';
import { mixed, scene, timeline } from './lpExplain';
import { ACCENT, BG, CREAM, DEEP, FLOOR, INK, ORANGE, POWERS, JP, NUM, clamp, easeInOut, easeOut, span, text } from './yoyuuAd15';

/** 8つの場面が、それぞれ終わる時刻(秒)。最後の値が、動画の長さ */
export const HP_CUTS = [5.0, 10.5, 16.0, 26.5, 32.0, 39.5, 45.5, 50];
/** 内容の確認用に止め絵を書き出す時刻(秒)。場面ごとに、終わる少し前。4枚目(メニューは、3つです)は、再生前に見せる絵にも使う */
export const HP_STILLS = HP_CUTS.map((cut) => cut - 0.6);

/** 代表の写真。build.mjs がプレビューHTMLに埋め込んだものを読む(無ければ、写真なしで描く) */
const photo = new Image();
const images = (window as unknown as { __images?: Record<string, string>; __imageList?: HTMLImageElement[] });
if (images.__images?.tamaoka) {
  photo.src = images.__images.tamaoka;
  images.__imageList = [photo];
}

const W = 1080;
const H = 1350;
const CX = 540;
type Ctx = CanvasRenderingContext2D;

/** 左上の名乗り(オレンジの四角+文字) */
function nameTag(ctx: Ctx, alpha: number, color: string): void {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(90, 196, 22, 22);
  ctx.globalAlpha = 1;
  text(ctx, '中身の、パーソナルジム。', 130, 220, 34, color, alpha * 0.75, 'left');
}

/** 罫線つきの行。左に番号、右に文 */
function row(ctx: Ctx, index: number, y: number, show: number, draw: () => void): void {
  if (show <= 0) return;
  ctx.globalAlpha = show;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(90, y - 118, 900, 4);
  ctx.fillStyle = ACCENT;
  ctx.font = `400 96px ${NUM}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(index + 1), 100, y + 20);
  ctx.globalAlpha = 1;
  draw();
}

/** 1 冒頭 */
function sceneHook(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  nameTag(ctx, alpha, INK);
  const weak = 1 - 0.45 * span(s, 2.1, 2.6);
  text(ctx, '体は、鍛えた。', 90, 470, 84, INK, alpha * weak, 'left');
  text(ctx, '肌も、整えた。', 90, 590, 84, INK, alpha * weak * easeOut(span(s, 0.9, 1.25)), 'left');
  const big = easeOut(span(s, 2.2, 2.6));
  text(ctx, '次は、中身。', 84, 860 + 30 * (1 - big), 164, INK, alpha * big, 'left');
  const line = easeOut(span(s, 2.7, 3.3));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(90, 910, 560 * line, 12);
  ctx.globalAlpha = 1;
  text(ctx, 'サービスと会社を、50秒でご紹介します。', 90, 1180, 40, INK, alpha * 0.8 * easeOut(span(s, 3.3, 3.7)), 'left');
}

/** 2 何の場か */
function sceneWhat(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  nameTag(ctx, alpha, INK);
  text(ctx, '仕事の考え方と伝え方を、', CX, 400, 72, INK, alpha);
  mixed(ctx, '1対1で鍛える。', CX, 520, 104, INK, alpha, 'center', INK);
  const sub = alpha * easeOut(span(s, 0.9, 1.3));
  ctx.globalAlpha = sub;
  roundRect(ctx, 190, 640, 700, 96, 48);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.globalAlpha = 1;
  text(ctx, '運動の施設では、ありません。', CX, 704, 44, CREAM, sub);
  const lines = ['結論から、話す。', '考えを、整理する。'];
  lines.forEach((line, index) => {
    const begin = 2.0 + index * 0.6;
    text(ctx, line, CX, 900 + index * 100, 64, INK, alpha * easeOut(span(s, begin, begin + 0.35)));
  });
  text(ctx, 'そういう力を、測って、鍛えます。', CX, 1190, 46, INK, alpha * easeOut(span(s, 3.4, 3.8)));
}

/** 3 鍛える部位は5つ */
function scenePowers(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  mixed(ctx, '鍛える部位は、5つです。', CX, 340, 76, INK, alpha);
  text(ctx, '職場が変わっても、使える力です。', CX, 430, 44, INK, alpha * 0.85 * easeOut(span(s, 0.6, 0.9)));
  const levels = [0.86, 0.52, 0.7, 0.92, 0.38];
  POWERS.forEach((name, index) => {
    const begin = 1.0 + index * 0.22;
    const show = easeOut(span(s, begin, begin + 0.3));
    if (show <= 0) return;
    const y = 620 + index * 100;
    text(ctx, name, 96, y + 16, 44, INK, alpha * show, 'left');
    ctx.globalAlpha = alpha * show;
    roundRect(ctx, 590, y - 9, 394, 18, 9);
    ctx.fillStyle = FLOOR;
    ctx.fill();
    roundRect(ctx, 590, y - 9, Math.max(18, 394 * levels[index]! * easeOut(span(s, begin + 0.1, begin + 0.7))), 18, 9);
    ctx.fillStyle = index === 4 ? INK : ORANGE;
    ctx.fill();
    ctx.globalAlpha = 1;
  });
  mixed(ctx, '診断で、いちばん弱い1か所が分かります。', CX, 1190, 44, INK, alpha * easeOut(span(s, 2.8, 3.2)), 'center', INK);
}

/** 4 メニューは3つ */
function sceneMenu(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  mixed(ctx, 'メニューは、3つです。', CX, 330, 80, INK, alpha);
  const rows: [string, string, string][] = [
    ['測定', '診断', '11問・約2分・無料'],
    ['フォームチェック', '個別相談', '代表と1対1・60分・3,000円'],
    ['パーソナルトレーニング', '1対1のコース', '講座 全4回と、隔週の1対1'],
  ];
  rows.forEach(([gym, name, meta], index) => {
    const begin = 0.5 + index * 1.9;
    const show = alpha * easeOut(span(s, begin, begin + 0.4));
    const y = 590 + index * 232;
    row(ctx, index, y, show, () => {
      text(ctx, gym, 200, y - 74, 32, INK, show * 0.65, 'left');
      mixed(ctx, name, 198, y + 6, 68, INK, show, 'left', INK);
      mixed(ctx, meta, 200, y + 66, 38, INK, show * 0.85, 'left', index === 2 ? INK : ACCENT);
    });
  });
  text(ctx, '次へ進むかどうかは、毎回ご自身で決めてください。', CX, 1250, 38, INK, alpha * 0.85 * easeOut(span(s, 6.6, 7.0)));
}

/** 5 法人 */
function sceneTeam(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, '法人の方へ', CX, 300, 36, INK, alpha * 0.7);
  text(ctx, 'チームで通うことも、', CX, 410, 80, INK, alpha);
  text(ctx, 'できます。', CX, 510, 80, INK, alpha);
  const rows: [string, string][] = [
    ['チーム研修', '3名程度の少人数で進めます'],
    ['プロジェクトの伴走支援', '現場の仕事を題材に進めます'],
  ];
  rows.forEach(([name, note], index) => {
    const begin = 0.9 + index * 0.9;
    const show = alpha * easeOut(span(s, begin, begin + 0.4));
    const y = 760 + index * 210;
    row(ctx, index, y, show, () => {
      text(ctx, name, 200, y - 20, 60, INK, show, 'left');
      mixed(ctx, note, 202, y + 46, 38, INK, show * 0.85, 'left', INK);
    });
  });
  text(ctx, 'ご相談は、お問い合わせフォームから。', CX, 1210, 42, INK, alpha * easeOut(span(s, 3.2, 3.6)));
}

/** 6 代表と会社 */
function sceneWho(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, 'トレーナーは、ひとりです。', CX, 330, 70, INK, alpha);
  const who = alpha * easeOut(span(s, 0.7, 1.1));
  text(ctx, '代表取締役・創業者', 96, 500, 36, INK, who * 0.7, 'left');
  text(ctx, '玉岡 諒太', 92, 610, 96, INK, who, 'left');
  if (photo.complete && photo.naturalWidth > 0 && who > 0) {
    // 正方形に切り抜いて、角を丸める
    const side = Math.min(photo.naturalWidth, photo.naturalHeight);
    ctx.save();
    ctx.globalAlpha = who;
    roundRect(ctx, 750, 410, 240, 240, 12);
    ctx.clip();
    ctx.drawImage(photo, (photo.naturalWidth - side) / 2, (photo.naturalHeight - side) / 2, side, side, 750, 410, 240, 240);
    ctx.restore();
  }
  const career = alpha * easeOut(span(s, 1.6, 2.0));
  ctx.globalAlpha = career;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(90, 670, 900, 4);
  ctx.globalAlpha = 1;
  text(ctx, '富士通・ベイカレント・ベンチャー・NEC。', 96, 760, 42, INK, career * 0.85, 'left');
  const core = alpha * easeOut(span(s, 2.6, 3.0));
  mixed(ctx, '4社で通用したのは、', 96, 870, 60, INK, core, 'left', INK);
  text(ctx, '考え方の型でした。', 96, 960, 60, ACCENT, core, 'left');
  const firm = alpha * easeOut(span(s, 4.4, 4.8));
  ctx.globalAlpha = firm;
  roundRect(ctx, 90, 1050, 900, 190, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = FLOOR;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, 'maido&crafts strategy株式会社', 130, 1130, 44, INK, firm, 'left');
  mixed(ctx, '2024年12月設立・東京 浅草', 130, 1196, 36, INK, firm * 0.8, 'left', INK);
}

/** 7 約束 */
function scenePromise(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, '売り込みは、しません。', CX, 380, 84, INK, alpha);
  const line = easeOut(span(s, 0.5, 1.0));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(CX - 90 * line, 440, 180 * line, 8);
  ctx.globalAlpha = 1;
  const rows = ['相談だけで終えて、構いません。', '合わなければ、そこで終わりで大丈夫です。', 'ゴールは、支援が要らなくなることです。'];
  rows.forEach((value, index) => {
    const begin = 1.0 + index * 1.1;
    const show = alpha * easeOut(span(s, begin, begin + 0.4));
    if (show <= 0) return;
    const y = 680 + index * 170;
    ctx.globalAlpha = show;
    ctx.fillStyle = FLOOR;
    ctx.fillRect(90, y - 100, 900, 4);
    ctx.globalAlpha = 1;
    text(ctx, value, 96, y, index === 2 ? 46 : 44, index === 2 ? ACCENT : INK, show, 'left');
  });
}

/** 8 締め */
function sceneClose(ctx: Ctx, s: number, progress: number): void {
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
  nameTag(ctx, fade * easeOut(span(s, 0.2, 0.6)), CREAM);

  const copy = fade * easeOut(span(s, 0.4, 0.8));
  text(ctx, '余裕は、', 90, 520, 120, CREAM, copy, 'left');
  text(ctx, '鍛えられる。', 90, 680, 120, ORANGE, copy, 'left');
  const lineW = 180 * easeOut(span(s, 0.8, 1.3));
  ctx.globalAlpha = copy;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(90, 730, lineW, 8);
  ctx.globalAlpha = 1;

  const info = fade * easeOut(span(s, 1.2, 1.6));
  text(ctx, 'まずは、測るところから。', 90, 880, 56, CREAM, info, 'left');
  mixed(ctx, '無料の診断|11問・約2分・登録不要', 90, 970, 42, CREAM, info, 'left', ORANGE);
  text(ctx, 'maido&crafts strategy株式会社', 90, 1250, 32, CREAM, 0.7 * info, 'left');
}

/** 時刻 t(秒)の絵を、1080×1350 の座標で描く */
export function drawHp(ctx: CanvasRenderingContext2D, time: number): void {
  const [c1, c2, c3, c4, c5, c6, c7, end] = HP_CUTS as [number, number, number, number, number, number, number, number];
  const t = clamp(time, 0, end);
  const progress = t / end;
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  if (t < c7 + 0.5) {
    timeline(ctx, progress, INK, 0.3);
    scene(ctx, t, 0, c1, (s, a) => sceneHook(ctx, s, a), 'first');
    scene(ctx, t, c1, c2, (s, a) => sceneWhat(ctx, s, a));
    scene(ctx, t, c2, c3, (s, a) => scenePowers(ctx, s, a));
    scene(ctx, t, c3, c4, (s, a) => sceneMenu(ctx, s, a));
    scene(ctx, t, c4, c5, (s, a) => sceneTeam(ctx, s, a));
    scene(ctx, t, c5, c6, (s, a) => sceneWho(ctx, s, a));
    scene(ctx, t, c6, c7 + 0.8, (s, a) => scenePromise(ctx, s, a), 'last');
  }
  sceneClose(ctx, t - c7, progress);
}
// 書体の取り出し用(JP は、文字の描画で text() と mixed() が使う)
void JP;
