// 法人向けLPの上げる版に、文節での折り返しを入れる(HP・広告LPと同じ決まり。docs/02_design-system.md §3)。
//   1. 文の、折り返してよい位置に <wbr> を入れる(src/lib/lp/phrase.ts) 2. 折り返しのスタイルを足す
//   3. 画面の中であとから書き込まれる文のための、小さなスクリプトを埋め込む
// build_dist.py が、zip を作る前に呼ぶ。使い方: node scripts/houjin-lp/phrase-step.mjs <houjin のフォルダ>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
if (!dir) throw new Error('フォルダを指定してください');

const bundle = async (entry, format) =>
  (await build({ entryPoints: [entry], bundle: true, write: false, format, target: 'es2019', minify: true, charset: 'utf8', legalComments: 'none' })).outputFiles[0].text;
const lib = await bundle(path.join(here, '../../src/lib/lp/phrase.ts'), 'esm');
const { phraseHtml } = await import('data:text/javascript;base64,' + Buffer.from(lib).toString('base64'));
const client = (await bundle(path.join(here, 'phrase-client.ts'), 'iife')).trim();

const CSS = [
  'body[data-lp-phrase]{word-break:keep-all;overflow-wrap:anywhere;line-break:strict}',
  // このLPは、本文も字間を詰めている(palt)。行の途中の「。」のあとを少し空けて、文の区切りを見せる
  '.sg{margin-left:.28em}',
  // 最後の行に、1語だけ残さない
  'body[data-lp-phrase] :is(p,li,dd){text-wrap:pretty}',
].join('\n');

for (const name of ['index.html', 'me.html', 'method.html']) {
  const file = path.join(dir, name);
  let html = fs.readFileSync(file, 'utf8');
  if (html.includes('data-lp-phrase')) throw new Error(`${name} には、もう入っています(build_dist.py から流してください)`);
  html = phraseHtml(html, { keepQuotes: true });
  const at = html.indexOf('</style>');
  const end = html.lastIndexOf('</body>');
  if (at < 0 || end < 0) throw new Error(`${name} に </style> か </body> がありません`);
  html = html.slice(0, end) + `<script>\n${client}\n</script>\n` + html.slice(end);
  html = html.slice(0, at) + CSS + '\n' + html.slice(at);
  fs.writeFileSync(file, html);
  console.log(name, '折り返しの位置', (html.match(/<wbr>/g) ?? []).length);
}
