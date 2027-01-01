// maido! AIエージェントのLP(/linebot/guide/)を、置き場所へ書き出す。
//   node scripts/linebot/lp-put.mjs
// 元のファイル: docs/content/linebot-lp/v2-kaigyo.html(2027年1月1日に受け取った、改行を直した版。手を加えない)
// 書き出す先:   public/linebot/guide/index.html(Astro は public/ の中身を、そのまま配る。文節の目印も、共通のCSSも、かからない)
// 元のファイルを、1バイトも変えずに写すだけ。サイトの計測は、元のファイルにすでに入っている(ここで足さない。二重にしない)。
// 計測の中身は src/layouts/Base.astro の計測と同じ(ページを開いた・スクロールの50%と90%・表示の速さ・LINEのボタン)。Base を変えたら、LPを作った方に元のファイルを直してもらう
// 前の版: original.html(最初に受け取った版。計測なし)/published-v1-20270101.html(2027年1月1日まで公開していた版の控え)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SRC = 'docs/content/linebot-lp/v2-kaigyo.html';
const OUT = 'public/linebot/guide/index.html';

const src = readFileSync(SRC);
const text = src.toString('utf8');
if (Buffer.compare(Buffer.from(text, 'utf8'), src) !== 0) throw new Error('元のファイルが UTF-8 として読めません');
const count = (s) => text.split(s).length - 1;
if (count('<!-- ▼サイト共通の計測は、ここに入れる▼ -->') !== 1 || count("t('pageview')") !== 1) throw new Error('計測が、1つだけ入っている形になっていません');
mkdirSync('public/linebot/guide', { recursive: true });
writeFileSync(OUT, src);
console.log(`${OUT} を書き出しました(${src.length} バイト。元のファイルと同じ)`);
