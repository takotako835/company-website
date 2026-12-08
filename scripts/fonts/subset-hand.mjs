// 手書きの書体(Zen Kurenaido)を、使う文字だけ抜き出し直す
import fs from 'fs';
// 使い方: node scripts/fonts/subset-hand.mjs(リポジトリの直下で実行。Google Fonts から取得する)
const repo = process.argv[2] ?? '.';
const read = (rel) => fs.readFileSync(repo + '/' + rel, 'utf8');
let text = read('src/lib/lp/yoyuuHand.ts') + read('src/lib/lp/suhadaHand.ts');
for (const f of ['src/pages/lp/yoyuu/index.astro', 'src/pages/lp/suhada/index.astro', 'src/pages/lp/yoyuu/column.astro']) {
  const lines = read(f).split('\n');
  lines.forEach((line, i) => { if (line.includes('font-hand')) text += lines.slice(i, i + 5).join(''); });
}
const chars = [...new Set([...text])].filter((c) => c.charCodeAt(0) > 0x7f || '0123456789='.includes(c)).sort().join('');
console.log('chars', chars.length);
const css = await (await fetch('https://fonts.googleapis.com/css2?family=Zen+Kurenaido&text=' + encodeURIComponent(chars), {
  headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36' },
})).text();
const url = css.match(/url\((https:[^)]+)\)/)?.[1];
if (!url) throw new Error('書体のURLが取れません: ' + css.slice(0, 200));
const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
if (buf.subarray(0, 4).toString() !== 'wOF2') throw new Error('woff2 ではありません');
fs.writeFileSync(repo + '/public/fonts/zenkurenaido-subset.woff2', buf);
console.log('font', buf.length);
