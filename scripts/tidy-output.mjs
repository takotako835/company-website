// output/ の整理: しばらく更新していないフォルダとファイルを output/OLD/ に移す
//
// 使い方:
//   npm run tidy:output              … 移す
//   npm run tidy:output -- --dry-run … 何が移るかを見るだけ(移さない)
//   npm run tidy:output -- --days 7  … 7日前より古いものを移す(既定は2日)
//
// 決まり:
// - 「最後に更新した日」は、フォルダなら中のいちばん新しいファイルの日付で見る
//   (フォルダ名の日付ではない。名前が古くても、いま手を入れているものは残る)
// - 今日を0日目として、最後の更新が --days 日前かそれより前なら移す(既定: 今日と昨日のものは残す)
// - 移さないもの: OLD 自身/名前が「.」で始まるもの/output/.keep に名前を書いたもの
// - git で管理しているものは git mv で移す(git 上も「削除」ではなく「移動」になる。まだコミットしていない変更も一緒に移る)
// - OLD に同じ名前があれば、後ろに移した日時を付ける
// - 移したものは output/OLD/_移動記録.txt に1行ずつ残る(元に戻すときは、ここを見て OLD から出す)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repo, 'output');
const oldDir = path.join(outDir, 'OLD');
const keepFile = path.join(outDir, '.keep');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const daysAt = args.indexOf('--days');
const days = daysAt >= 0 ? Number(args[daysAt + 1]) : 2;
if (!Number.isInteger(days) || days < 1) {
  console.error('--days には1以上の整数を指定してください');
  process.exit(1);
}

/** 中のいちばん新しいファイルの更新日時(ファイルがなければ、そのもの自身の日時) */
function lastUpdated(target) {
  const stat = fs.statSync(target);
  if (!stat.isDirectory()) return stat.mtime;
  let newest = null;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const m = fs.statSync(full).mtime;
        if (!newest || m > newest) newest = m;
      }
    }
  };
  walk(target);
  return newest ?? stat.mtime;
}

/** git で管理している output/ 配下のパス(先頭の名前の集合) */
function trackedNames() {
  try {
    const out = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-z', 'output'], { cwd: repo, encoding: 'utf8' });
    return new Set(out.split('\0').filter(Boolean).map((p) => p.split('/')[1]));
  } catch {
    console.warn('git が使えないため、管理中のファイルを見分けられません。念のため、何も移さずに終わります。');
    process.exit(1);
  }
}

function keepNames() {
  if (!fs.existsSync(keepFile)) return new Set();
  return new Set(
    fs.readFileSync(keepFile, 'utf8').split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean),
  );
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const now = new Date();
// この日の終わりまでに最後の更新があったものを移す(例: 12月7日・2日 → 12月5日以前)
const limit = startOfDay(now);
limit.setDate(limit.getDate() - days + 1);

const tracked = trackedNames();
const keep = keepNames();
const moves = [];
const skipped = [];

for (const name of fs.readdirSync(outDir).sort()) {
  if (name === 'OLD' || name.startsWith('.')) continue;
  const full = path.join(outDir, name);
  const updated = lastUpdated(full);
  if (updated >= limit) continue; // 最近さわったもの
  if (keep.has(name)) skipped.push([name, '.keep に書いてある']);
  else moves.push([name, updated, tracked.has(name)]);
}

console.log(`output/ の整理(${ymd(new Date(limit.getTime() - 1))} 以前に最後の更新があったものを OLD へ)${dryRun ? ' ※確認だけ。移しません' : ''}`);
if (!moves.length) console.log('  移すものはありません');
for (const [name, updated, git] of moves) console.log(`  移す   ${name}(最後の更新 ${ymd(updated)}${git ? '・git mv' : ''})`);
for (const [name, why] of skipped) console.log(`  残す   ${name}(${why})`);
if (dryRun || !moves.length) process.exit(0);

fs.mkdirSync(oldDir, { recursive: true });
const stamp = `${ymd(now).replace(/-/g, '')}-${pad(now.getHours())}${pad(now.getMinutes())}`;
const log = [];
let failed = 0;
for (const [name, updated, git] of moves) {
  let dest = path.join(oldDir, name);
  if (fs.existsSync(dest)) {
    const ext = path.extname(name);
    const base = fs.statSync(path.join(outDir, name)).isDirectory() ? name : name.slice(0, name.length - ext.length);
    dest = path.join(oldDir, fs.statSync(path.join(outDir, name)).isDirectory() ? `${base}__${stamp}` : `${base}__${stamp}${ext}`);
  }
  try {
    if (git) execFileSync('git', ['mv', '--', path.relative(repo, path.join(outDir, name)), path.relative(repo, dest)], { cwd: repo, stdio: 'pipe' });
    else fs.renameSync(path.join(outDir, name), dest);
    log.push(`${ymd(now)} ${pad(now.getHours())}:${pad(now.getMinutes())}\t${name}\t→ OLD/${path.basename(dest)}\t(最後の更新 ${ymd(updated)})${git ? '	git mv' : ''}`);
  } catch (error) {
    failed++;
    console.error(`  失敗   ${name}: ${error.code ?? String(error.stderr ?? error.message).trim()}(開いているファイルがあれば閉じて、もう一度実行してください)`);
  }
}
if (log.length) fs.appendFileSync(path.join(oldDir, '_移動記録.txt'), log.join('\n') + '\n');
console.log(`${log.length}件を OLD に移しました${failed ? `(${failed}件は失敗)` : ''}`);
process.exit(failed ? 1 : 0);
