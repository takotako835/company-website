// 筋トレ版・美容版の広告LPを、レンタルサーバー用の静的ファイルに書き出す(1コマンド)。
// 使い方: npm run lp:export
//   1. 本番ビルド(astro build) 2. 手元でサーバーを立てる 3. 2本のLPを書き出す 4. サーバーを止める
// 書き出し先は output/納品_20261130_Segment3LP/…/yoyuu と output/納品_20261207_美容版LP/…/suhada(これまでと同じ)。
// サーバーへのアップロードは、手で行う(FTPの情報を、このリポジトリに置かないため)
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = '4399';
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: repo, stdio: 'inherit', shell: process.platform === 'win32', ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} が失敗しました`);
};

if (!process.argv.includes('--no-build')) run('npm', ['run', 'build']);

const server = spawn(process.execPath, ['dist/server/entry.mjs'], { cwd: repo, env: { ...process.env, HOST: '127.0.0.1', PORT }, stdio: 'ignore' });
try {
  // サーバーが応えるまで待つ(最長30秒)
  let up = false;
  for (let i = 0; i < 60 && !up; i++) {
    await new Promise((r) => setTimeout(r, 500));
    up = await fetch(`http://127.0.0.1:${PORT}/healthz`).then((r) => r.ok, () => false);
  }
  if (!up) throw new Error('手元のサーバーが立ち上がりませんでした(4399番がほかで使われていないか、確かめてください)');
  const targets = [
    ['yoyuu.cjs', 'output/納品_20261130_Segment3LP/01_サーバーにアップ/yoyuu'],
    // 絞った版(別のフォルダ。広告のリンク先を /yoyuu2/ にすると出る。/yoyuu/ は、いまの版のまま残す)
    ['yoyuu.cjs', 'output/納品_20261130_Segment3LP/01_サーバーにアップ/yoyuu2', 'v2'],
    ['suhada.cjs', 'output/納品_20261207_美容版LP/01_サーバーにアップ/suhada'],
    ['suhada.cjs', 'output/納品_20261207_美容版LP/01_サーバーにアップ/suhada2', 'v2'],
  ];
  for (const [tool, out, variant] of targets) {
    const r = spawnSync(process.execPath, [path.join(repo, 'scripts/lp-static', tool), repo, path.join(repo, out), ...(variant ? [variant] : [])], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`${tool} が失敗しました`);
  }
  console.log('書き出しました。4つのフォルダ(yoyuu・yoyuu2・suhada・suhada2)を、レンタルサーバーへ上げてください。');
} finally {
  server.kill();
}
