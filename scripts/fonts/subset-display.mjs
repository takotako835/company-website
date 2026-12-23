// 見出し用の書体(Noto Sans JP Black)を、使う文字だけ抜き出し直す
import fs from 'fs';
// 使い方: node scripts/fonts/subset-display.mjs(リポジトリの直下で実行。Google Fonts から取得する)
const repo = process.argv[2] ?? '.';
const read = (rel) => fs.readFileSync(repo + '/' + rel, 'utf8');
let text = read('src/lib/lp/barbellAnim.ts');
const diag = read('src/lib/lp/yoyuuDiag.ts');
// タイプ名(type)と力の名前(name)。結果画面の見出しに、題字の書体で出る
for (const m of diag.matchAll(/(?:type|name): '([^']+)'/g)) text += m[1];
for (const m of read('src/lib/lp/suhadaDiag.ts').matchAll(/(?:type|name): '([^']+)'/g)) text += m[1];
const suhada = read('src/pages/lp/suhada/index.astro');
text += suhada.slice(suhada.indexOf('const headlines'), suhada.indexOf('---', suhada.indexOf('const headlines')));
const index = read('src/pages/lp/yoyuu/index.astro');
text += index.slice(index.indexOf('const headlines'), index.indexOf('// ファーストビューに置く'));
// コーポレートサイトのトップと、肩書の部品も見る(2026年12月8日: HPもLPと同じ見出し書体にした)
let lines = index.split(String.fromCharCode(10)).concat(read('src/pages/lp/yoyuu/column.astro').split(String.fromCharCode(10)));
for (const f of ["src/pages/lp/suhada/index.astro","src/pages/index.astro","src/components/ui/RepTitle.astro"]) lines = lines.concat(read(f).split(String.fromCharCode(10)));
lines.forEach((line, i) => { if (line.includes('font-jp-display')) text += lines.slice(i, i + 16).join(''); });
text += 'あなたはあなたのタイプは、まだ決まっていません5つを偏りなく使えるタイプ余裕は、育てられる。仕事の素肌力診断自分磨きの、最後のステップ。美容液の成分は秒で語れる。自分の成果は、語れない。あなたの数字は問・約分・無料株式会社';
text += '余裕は、鍛えられる。だから、測る。仕事の戦闘力診断あなたの中身は「」です?!・|0123456789';
const chars = [...new Set([...text])].filter((c) => /[　-ヿ一-鿿＀-￯?!「」、。・|]/.test(c)).sort().join('');
console.log('chars', chars.length);
const css = await (await fetch('https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@900&text=' + encodeURIComponent(chars), {
  headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36' },
})).text();
const url = css.match(/url\((https:[^)]+)\)/)?.[1];
if (!url) throw new Error('書体のURLが取れません: ' + css.slice(0, 200));
const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
if (buf.subarray(0, 4).toString() !== 'wOF2') throw new Error('woff2 ではありません');
fs.writeFileSync(repo + '/public/fonts/notosansjp-black-subset.woff2', buf);
console.log('font', buf.length);
