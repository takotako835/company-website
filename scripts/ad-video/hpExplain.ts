/**
 * HPに置く、サービスと会社の説明の動画(約50秒・1080×1350)。音なし・字幕だけで伝わる作り。
 * サービスのページと会社案内を読まなくても、「何をする会社か」「何から始めるか」がつかめるようにする。
 * 書いてあることは、すべてHPの本文にあること(トップページ、会社案内、末尾の問い合わせブロック)。
 *
 * 演出の決まりは、広告LPの動画(lpExplain.ts)と同じ:
 *   最初のコマから見出しが出ている/1場面に言いたいことは1つ/上の目盛りが進み具合を示す/場面は下から入り、上へ抜ける
 *
 * 流れ(秒):
 *   0.0  体には、ジムがある。次は、中身。(仕事の考え方と伝え方を、1対1で鍛える。運動の施設ではない)
 *   5.0  こんな場面は、ありませんか。(共感。性格ではない。できないのは、教わっていないだけ)
 *  10.5  鍛える部位は、5つです。
 *  16.0  測る。見てもらう。続ける。(メニューは3つ: 測定/フォームチェック/パーソナルトレーニング)
 *  26.5  会社で通うこともできます。(法人会員・チーム研修・伴走支援)
 *  (2026年12月12日 組み直し・ユーザー指示: 見た人が自分のことだと思える場面から入る。3語と法人会員を、HPの本文にそろえる)
 *  32.0  トレーナーは、ひとりです。(代表と会社)
 *  39.5  売り込みは、しません。(約束)
 *  45.5  教わっていないだけ。だから、鍛えられる。(〜52.0。2026年12月22日 会社の軸に合わせた)
 *
 * 決まり: 「!」・成果の約束・期限は入れない。コースの料金は入れない。
 * 個別相談の料金(60分・3,000円)は src/lib/site.ts の CONSULT と同じ。そちらを変えたら、ここも直して書き出し直す。
 * 代表の写真(src/assets/tamaoka.jpg)は、「トレーナーは、ひとりです。」の場面に入る。
 * 文を変えたら、HP側の文字版(src/components/ui/SiteMovie.astro の script)も直す。
 * 書き出し: node scripts/ad-video/build.mjs hp
 */
import { roundRect } from '../../src/lib/lp/barbellAnim';
import { mixed, powerRows, scene, timeline } from './lpExplain';
import { ACCENT, BG, CREAM, DEEP, FLOOR, INK, ORANGE, JP, NUM, brandLockup, clamp, easeInOut, easeOut, span, text } from './yoyuuAd15';

/** 8つの場面が、それぞれ終わる時刻(秒)。最後の値が、動画の長さ */
// 2026年12月12日: 締めに、行き先(ホームページのアドレス)を足した。読める長さにするため、締めを2秒のばした(50 → 52秒)
export const HP_CUTS = [5.0, 10.5, 16.0, 26.5, 32.0, 39.5, 45.5, 52];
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
  // (2026年12月24日)美容版をやめたので、「肌も、整えた。」の行を外した
  // (同日)ジムは「やり方のたとえ」。相手を、体を鍛えた人に絞らない言い方にした(前は「体は、鍛えた。」)
  text(ctx, '体には、ジムがある。', 90, 560, 84, INK, alpha * weak, 'left');
  const big = easeOut(span(s, 2.2, 2.6));
  text(ctx, '次は、中身。', 84, 860 + 30 * (1 - big), 164, INK, alpha * big, 'left');
  const line = easeOut(span(s, 2.7, 3.3));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(90, 910, 560 * line, 12);
  ctx.globalAlpha = 1;
  const what = alpha * easeOut(span(s, 3.2, 3.6));
  text(ctx, '仕事の考え方と伝え方を、', 90, 1090, 46, INK, what, 'left');
  mixed(ctx, '1対1で鍛える場です。', 90, 1160, 46, INK, what, 'left', INK);
  text(ctx, '運動の施設では、ありません。', 90, 1240, 36, INK, what * 0.7, 'left');
}

/** 2 共感(こんな場面は、ありませんか) */
function sceneWhat(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  nameTag(ctx, alpha, INK);
  text(ctx, 'こんな場面は、ありませんか。', 90, 360, 44, INK, alpha * 0.75, 'left');
  // 場面は2つ。吹き出しではなく、罫線と大きな字で見せる
  const scenes: [string, string][] = [
    ['「で、結論は?」と、', '聞き返される。'],
    ['帰り道に、「ああ言えば', 'よかった」が出てくる。'],
  ];
  scenes.forEach(([first, second], index) => {
    const begin = 0.5 + index * 1.2;
    const show = alpha * easeOut(span(s, begin, begin + 0.4));
    if (show <= 0) return;
    const y = 540 + index * 250;
    ctx.globalAlpha = show;
    ctx.fillStyle = FLOOR;
    ctx.fillRect(90, y - 96, 900, 4);
    ctx.globalAlpha = 1;
    text(ctx, first, 96, y, 62, INK, show, 'left');
    text(ctx, second, 96, y + 84, 62, INK, show, 'left');
  });
  const turn = alpha * easeOut(span(s, 3.2, 3.6));
  ctx.globalAlpha = turn;
  roundRect(ctx, 90, 1010, 620, 100, 50);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.globalAlpha = 1;
  text(ctx, '性格では、ありません。', 400, 1077, 48, CREAM, turn);
  text(ctx, 'できないのは、教わっていないだけ。', 96, 1210, 50, ACCENT, alpha * easeOut(span(s, 3.9, 4.3)), 'left');
}

/** 3 鍛える部位は5つ */
function scenePowers(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  mixed(ctx, '鍛える部位は、5つです。', CX, 340, 76, INK, alpha);
  text(ctx, '仕事が進む順番に、並んでいます。', CX, 430, 44, INK, alpha * 0.85 * easeOut(span(s, 0.6, 0.9)));
  powerRows(ctx, s, alpha, 610, 100, 1.0, 0.3);
  text(ctx, '1つ抜けると、次へ進めません。', CX, 1150, 44, INK, alpha * easeOut(span(s, 2.8, 3.1)));
  mixed(ctx, '診断で、次に鍛える1か所が分かります。', CX, 1220, 40, INK, alpha * 0.8 * easeOut(span(s, 3.7, 4.0)), 'center', INK);
}

/** 4 メニューは3つ */
function sceneMenu(ctx: Ctx, s: number, alpha: number): void {
  if (alpha <= 0) return;
  text(ctx, 'ジムと、同じやり方です。', CX, 250, 40, INK, alpha * 0.75);
  text(ctx, '測る。見てもらう。続ける。', CX, 350, 76, INK, alpha);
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
  text(ctx, '会社で通うことも、できます。', CX, 400, 68, INK, alpha);
  const rows: [string, string][] = [
    ['法人会員', '1名から・会社名義・請求書払い'],
    ['チーム研修', '3名程度の少人数で進めます'],
    ['プロジェクトの伴走支援', '現場の仕事を題材に進めます'],
  ];
  rows.forEach(([name, note], index) => {
    const begin = 0.6 + index * 0.8;
    const show = alpha * easeOut(span(s, begin, begin + 0.4));
    const y = 640 + index * 200;
    row(ctx, index, y, show, () => {
      text(ctx, name, 200, y - 20, 60, INK, show, 'left');
      mixed(ctx, note, 202, y + 46, 38, INK, show * 0.85, 'left', INK);
    });
  });
  mixed(ctx, '法人の方の最初のご相談は、無料です。', CX, 1230, 42, INK, alpha * easeOut(span(s, 3.2, 3.6)), 'center', INK);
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
  // 名乗りの札は、この画面では出さない(下に、印と名前を出すため。2026年12月9日)

  const copy = fade * easeOut(span(s, 0.4, 0.8));
  // 会社の軸(docs/01_brand-guidelines.md §1b)。トップのいちばん下の締めと、同じ文(2026年12月22日)
  text(ctx, '教わっていないだけ。', 90, 540, 92, CREAM, copy, 'left');
  text(ctx, 'だから、鍛えられる。', 90, 670, 92, ORANGE, copy, 'left');
  const lineW = 180 * easeOut(span(s, 0.8, 1.3));
  ctx.globalAlpha = copy;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(90, 730, lineW, 8);
  ctx.globalAlpha = 1;

  const info = fade * easeOut(span(s, 1.2, 1.6));
  text(ctx, 'まずは、測るところから。', 90, 850, 52, CREAM, info, 'left');
  mixed(ctx, '無料の診断|11問・約2分・登録不要', 90, 925, 40, CREAM, info, 'left', ORANGE);
  // 行き先。動画だけを見た方(記事・SNSなど、押せない場所)が、たどり着けるようにする
  const where = fade * easeOut(span(s, 1.9, 2.3));
  ctx.globalAlpha = where * 0.35;
  ctx.fillStyle = CREAM;
  ctx.fillRect(90, 975, 900, 3);
  ctx.globalAlpha = 1;
  text(ctx, '個人の方も、会社の方も、ホームページから', 90, 1035, 32, CREAM, 0.8 * where, 'left');
  text(ctx, 'www.ywc-maido-okini.com', 90, 1105, 58, ORANGE, where, 'left');
  brandLockup(ctx, 90, 1160, 64, CREAM, fade * span(s, 1.4, 2.1), 'left');
  text(ctx, 'maido&crafts strategy株式会社', 90, 1290, 30, CREAM, 0.7 * info, 'left');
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
