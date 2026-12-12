// 法人向けLPを、上げる版まで一度に作る(1コマンド)。使い方: npm run houjin:build
//   料金を yoyuuPlans.ts に合わせる → ご本人用のページ → 診断の作り方 → 上げる版と zip
// python が要る(このPCは C:\Users\<名前>\AppData\Local\Programs\Python\Python312。2026年12月12日に入れた)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const candidates = [process.env.PYTHON, path.join(process.env.LOCALAPPDATA ?? '', 'Programs/Python/Python312/python.exe'), 'python', 'python3'].filter(Boolean);
const python = candidates.find((cmd) => (path.isAbsolute(cmd) ? fs.existsSync(cmd) : spawnSync(cmd, ['--version']).status === 0));
if (!python) throw new Error('python が見つかりません。python.org から入れるか、環境変数 PYTHON に場所を書いてください');
const step = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: repo, stdio: 'inherit', env: { ...process.env, PYTHONUTF8: '1' } });
  if (r.status !== 0) throw new Error(`${path.basename(args[0])} が失敗しました`);
};
step(process.execPath, [path.join(here, 'sync-price.mjs')]);
for (const name of ['build_me.py', 'build_method.py', 'build_dist.py']) step(python, [path.join(here, name)]);
console.log('できました。output/納品_20261210_BizDaneLP/houjin_アップ用.zip を、サーバーへ上げてください。');
