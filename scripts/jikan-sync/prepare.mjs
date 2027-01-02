// LP「社長の時間を、取り戻す。」(docs/content/Jikan/)を、HPのサーバーから受け取れる形にする。
//   node scripts/jikan-sync/prepare.mjs   (npm run build の最初に、自動で流れる)
// やること: docs/content/Jikan/ の中を public/jikan-src/ へ写し、一覧(manifest.json)を作る。
// レンタルサーバーの /jikan/ に置いた受け取り役(scripts/jikan-sync/server/index.php)が、この一覧を見て、変わったファイルだけを取りに来る。
// 公開のアドレスは、これまでどおり https://ywc-maido-okini.com/jikan/ (docs/content/lp-jikan.md)
// 2027年1月3日: 同じものを public/jikan/ にも写す。www 付きの https://www.ywc-maido-okini.com/jikan/ でも、HPのサーバーがそのまま表示する
// (前は、www 付きで開くと、www なしへ送っていた)。検索向けの正式なアドレス(canonical)は、www なしのまま
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = path.join(repo, 'docs/content/Jikan');
const out = path.join(repo, 'public/jikan-src');
/** www 付きのアドレスで、HPのサーバーが表示する分(一覧 manifest.json は置かない) */
const site = path.join(repo, 'public/jikan');
// 受け取り役と同じ決まり(小文字の英数字・ハイフン・下線。決まった種類のファイルだけ)
const NAME = /^[a-z0-9][a-z0-9_\-]*(?:\/[a-z0-9][a-z0-9_\-]*)*\.(?:html|woff2|png|jpg|webp|svg|mp4)$/;
const CANONICAL = 'rel="canonical" href="https://ywc-maido-okini.com/jikan/"';

const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else files.push(path.relative(src, full).split(path.sep).join('/'));
  }
};
walk(src);

const list = [];
const skipped = [];
for (const name of files.sort()) {
  if (!NAME.test(name)) {
    skipped.push(name);
    continue;
  }
  list.push(name);
}
if (!list.includes('index.html')) throw new Error('docs/content/Jikan/index.html がありません');
const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
if (!html.includes(CANONICAL)) throw new Error('index.html に、このLPのアドレス(canonical)がありません');
// ページが読んでいるファイルが、そろっていること
for (const m of html.matchAll(/(?:src|href|poster)="\.\/([^"]+)"|url\(\.\/([^)]+)\)/g)) {
  const name = m[1] ?? m[2];
  if (!list.includes(name)) throw new Error(`ページが読んでいる ${name} が、ありません(または、上げられない名前です)`);
}

fs.rmSync(out, { recursive: true, force: true });
fs.rmSync(site, { recursive: true, force: true });
const manifest = { v: 1, files: [] };
for (const name of list) {
  // index.html は、改行を LF にそろえる(手元と本番で、同じ中身・同じ目印になるように)
  let buf = fs.readFileSync(path.join(src, name));
  if (name.endsWith('.html')) buf = Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
  const to = path.join(out, name);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, buf);
  const toSite = path.join(site, name);
  fs.mkdirSync(path.dirname(toSite), { recursive: true });
  fs.writeFileSync(toSite, buf);
  manifest.files.push({ p: name, s: buf.length, h: createHash('sha256').update(buf).digest('hex') });
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest));
console.log(`jikan: ${manifest.files.length}個を public/jikan-src/ と public/jikan/ に用意しました${skipped.length ? `(上げないもの: ${skipped.join(', ')})` : ''}`);
