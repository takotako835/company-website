// 動画を書き出す(筋トレ版)
//
// 使い方:
//   node scripts/ad-video/build.mjs            … SNS広告用(15秒・縦型 1080×1920)
//   node scripts/ad-video/build.mjs explain         … LPに置くサービス説明・筋トレ版(約45秒・1080×1350)。public/movie/ にも置く
//   node scripts/ad-video/build.mjs explain-suhada  … 同じく美容版
//   node scripts/ad-video/build.mjs hp              … HPに置く、サービスと会社の説明(約50秒・1080×1350)。public/movie/ にも置く
//   どれも、後ろに --no-video を付けると、プレビューHTMLと止め絵だけを書き出す
//
// 代表の語り(音声)を合わせるとき(explain / explain-suhada だけ):
//   node scripts/ad-video/build.mjs explain --audio <音声ファイル> --cuts 7.0,13.5,16.5,25,33,44,50,57
//   --audio … 語りの音声(m4a・mp3・wav)。動画の頭から重ねる
//   --cuts  … 8つの場面がそれぞれ終わる時刻(秒)。語りの切れ目に合わせる。最後の値が動画の長さ
//   音声つきで書き出したら、LPの <LpMovie> と <LpMovieLink> に sound を付ける(「音は出ません」の表示が替わる)
//
// やること:
//   1. 絵(yoyuuAd15.ts / lpExplain.ts)と player.ts(再生・録画)を1本のスクリプトにまとめる(esbuild)
//   2. 動画で使う文字だけの書体を用意する(Noto Sans JP Black。Google Fonts から取得し、.cache に置く)
//   3. 書体とスクリプトを埋め込んだ、1ファイルで動くプレビューHTMLを作る
//   4. Edge(画面なし)でプレビューを開き、1コマずつ描いて録画する。止め絵も取る
//   5. できた動画を Edge で開き直し、長さと大きさを確かめる
//
// 必要なもの: Microsoft Edge。ffmpeg などの追加ソフトは要らない
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const VIDEOS = {
  ad15: {
    entry: 'entry-ad15.ts',
    sources: ['yoyuuAd15.ts'],
    outDir: 'output/納品_20261130_Segment3LP/05_広告と集客/アニメーション',
    name: '余裕は鍛えられる_広告_15秒_縦型_1080x1920',
    title: '広告動画のプレビュー(筋トレ版・15秒・縦型)',
    width: 1080,
    height: 1920,
    duration: 15,
    bitsPerSecond: 8_000_000,
    stillPrefix: '15秒_止め絵_',
    stillNames: ['1_挙がる', '2_挙がらない', '3_5つの力', '4_測る', '5_余裕は鍛えられる'],
    label: '広告動画。ベンチプレスは100kg挙がる。部長の「で、結論は?」は、まだ挙がらない。性格では、ありません。鍛えれば変わる、5つの力の問題です。だから、測る。余裕は、鍛えられる。仕事の戦闘力診断。11問・約2分・無料。',
  },
  explain: {
    entry: 'entry-explain.ts',
    sources: ['lpExplain.ts', 'yoyuuAd15.ts'],
    width: 1080,
    height: 1350,
    duration: 45,
    bitsPerSecond: 2_500_000,
    stillPrefix: '止め絵_',
    label: 'サービス説明の動画。内容は、LPの「動画の内容を、文字で読む」に書いてあります。',
    outDir: 'output/納品_20261130_Segment3LP/05_広告と集客/アニメーション/サービス説明動画',
    name: 'サービス説明_筋トレ版_1080x1350',
    title: 'サービス説明の動画のプレビュー(筋トレ版・約45秒)',
    stillNames: ['1_挙がらない', '2_5つの力', '3_流れは3つ', '4_測る', '5_受け取る', '6_相談する', '7_コース', '8_余裕は鍛えられる'],
    // LPで使うファイル(public/ の中の置き場所)。poster は、再生前に見せる絵にする止め絵の番号(0始まり)
    site: { video: 'public/movie/yoyuu-explain.mp4', poster: 'public/movie/yoyuu-explain.webp', posterStill: 2 },
  },
  'explain-suhada': {
    entry: 'entry-explain-suhada.ts',
    sources: ['lpExplain.ts', 'yoyuuAd15.ts'],
    width: 1080,
    height: 1350,
    duration: 45,
    bitsPerSecond: 2_500_000,
    stillPrefix: '止め絵_',
    label: 'サービス説明の動画。内容は、LPの「動画の内容を、文字で読む」に書いてあります。',
    outDir: 'output/納品_20261207_美容版LP/05_サービス説明動画',
    name: 'サービス説明_美容版_1080x1350',
    title: 'サービス説明の動画のプレビュー(美容版・約45秒)',
    stillNames: ['1_語れない', '2_5つの力', '3_流れは3つ', '4_測る', '5_受け取る', '6_相談する', '7_コース', '8_余裕は育てられる'],
    site: { video: 'public/movie/suhada-explain.mp4', poster: 'public/movie/suhada-explain.webp', posterStill: 2 },
  },
  hp: {
    entry: 'entry-hp.ts',
    // lpExplain.ts の文(5つの問い)も、この動画に出る。書体に入れる字を数えるために、ここに挙げる
    sources: ['hpExplain.ts', 'lpExplain.ts', 'yoyuuAd15.ts'],
    width: 1080,
    height: 1350,
    duration: 50,
    bitsPerSecond: 2_500_000,
    stillPrefix: '止め絵_',
    label: 'サービスと会社の説明の動画。内容は、HPの「動画の内容を、文字で読む」に書いてあります。',
    outDir: 'output/HP_サービスと会社の動画',
    name: 'サービスと会社の説明_1080x1350',
    title: 'サービスと会社の説明の動画のプレビュー(約50秒)',
    stillNames: ['1_次は中身', '2_何の場か', '3_5つの力', '4_メニューは3つ', '5_法人', '6_代表と会社', '7_約束', '8_余裕は鍛えられる'],
    site: { video: 'public/movie/hp-explain.mp4', poster: 'public/movie/hp-explain.webp', posterStill: 3 },
    // 動画の中で使う写真(名前 → リポジトリの中の場所)。絵の側は window.__images から読む
    images: { tamaoka: 'src/assets/tamaoka.jpg' },
  },
};
const key = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? 'ad15';
const V = VIDEOS[key];
if (!V) {
  console.error('動画の名前が違います。使えるのは: ' + Object.keys(VIDEOS).join(' / '));
  process.exit(1);
}
// 試し書き: 環境変数 AD_TEST_DIR にフォルダを指定すると、そこへ書き出し、納品フォルダと public/movie/ には触らない
const testDir = process.env.AD_TEST_DIR ? path.resolve(process.env.AD_TEST_DIR) : null;
if (testDir) V.site = null;
const outDir = testDir ?? path.join(repo, V.outDir);
const cacheDir = path.join(here, '.cache');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const NAME = V.name;
const noVideo = process.argv.includes('--no-video');
const option = (name) => { const at = process.argv.indexOf(name); return at >= 0 ? process.argv[at + 1] : null; };
const audioFile = option('--audio') ? path.resolve(option('--audio')) : null;
const cuts = option('--cuts') ? option('--cuts').split(',').map(Number) : null;
if ((audioFile || cuts) && !key.startsWith('explain')) { console.error('--audio と --cuts は、explain / explain-suhada だけで使えます'); process.exit(1); }
if (audioFile && !fs.existsSync(audioFile)) { console.error('音声ファイルがありません: ' + audioFile); process.exit(1); }
if (cuts) V.duration = cuts[cuts.length - 1];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1. スクリプトを1本にまとめる
const bundled = await build({
  entryPoints: [path.join(here, V.entry)],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false,
});
const script = bundled.outputFiles[0].text;

// 2. 書体(動画に出る文字だけ)
const source = V.sources.map((file) => fs.readFileSync(path.join(here, file), 'utf8')).join('') + '「で、結論は?」';
const chars = [...new Set([...source])].filter((c) => /[　-ヿ一-鿿＀-￯?「」、。・|&%]/.test(c)).sort().join('');
fs.mkdirSync(cacheDir, { recursive: true });
const fontFile = path.join(cacheDir, `notosansjp-black-${key}.woff2`);
const charsFile = path.join(cacheDir, `chars-${key}.txt`);
if (!fs.existsSync(fontFile) || !fs.existsSync(charsFile) || fs.readFileSync(charsFile, 'utf8') !== chars) {
  const css = await (await fetch('https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@900&text=' + encodeURIComponent(chars), {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36' },
  })).text();
  const url = css.match(/url\((https:[^)]+)\)/)?.[1];
  if (!url) throw new Error('書体のURLが取れません: ' + css.slice(0, 200));
  const font = Buffer.from(await (await fetch(url)).arrayBuffer());
  if (font.subarray(0, 4).toString() !== 'wOF2') throw new Error('woff2 ではありません');
  fs.writeFileSync(fontFile, font);
  fs.writeFileSync(charsFile, chars);
  console.log(`書体を取得しました(${chars.length}字・${font.length}バイト)`);
}
const b64 = (file) => fs.readFileSync(file).toString('base64');

// 3. プレビューHTML(1ファイルで動く)
const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${V.title}</title>
<style>
@font-face { font-family: "LP Gothic Black"; src: url(data:font/woff2;base64,${b64(fontFile)}) format("woff2"); font-weight: 100 900; }
@font-face { font-family: "Anton"; src: url(data:font/woff2;base64,${b64(path.join(repo, 'public/fonts/anton-latin.woff2'))}) format("woff2"); font-weight: 400; }
html, body { margin: 0; height: 100%; background: #2f2a26; }
body { display: grid; place-items: center; }
canvas { height: 100vh; height: 100dvh; max-width: 100vw; aspect-ratio: ${V.width} / ${V.height}; object-fit: contain; display: block; }
</style>
</head>
<body>
<canvas id="ad" width="${V.width}" height="${V.height}" role="img" aria-label="${V.label}"></canvas>
<script>${cuts ? `window.__cuts = ${JSON.stringify(cuts)};` : ''}${V.images ? `window.__images = ${JSON.stringify(Object.fromEntries(Object.entries(V.images).map(([name, file]) => [name, 'data:image/jpeg;base64,' + b64(path.join(repo, file))])))};` : ''}${script}</script>
</body>
</html>
`;
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `${NAME}_プレビュー.html`), html);
console.log('プレビューHTMLを書き出しました');

// 4. Edge で開いて、止め絵と動画を取る
let videoFile = null;
const server = http
  .createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
    if (url === '/audio' && audioFile) return res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(fs.readFileSync(audioFile));
    if (url.startsWith('/video') && videoFile) {
      // 動画の確認用。途中からの読み込み(Range)にも応える
      const data = fs.readFileSync(videoFile);
      const type = videoFile.endsWith('.mp4') ? 'video/mp4' : 'video/webm';
      const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
      if (!range) return res.writeHead(200, { 'content-type': type, 'content-length': data.length, 'accept-ranges': 'bytes' }).end(data);
      const from = Number(range[1]);
      const to = range[2] ? Number(range[2]) : data.length - 1;
      return res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${from}-${to}/${data.length}`, 'content-length': to - from + 1, 'accept-ranges': 'bytes' }).end(data.subarray(from, to + 1));
    }
    if (url === '/check') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end('<!doctype html><body style="margin:0;background:#000"><video id="v" src="/video" muted playsinline style="height:100vh;display:block;margin:auto"></video>');
    res.writeHead(404).end();
  })
  .listen(0);
const port = server.address().port;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ad15-edge-'));
const debugPort = 9300 + Math.floor(Math.random() * 500);
const edge = spawn(EDGE, ['--headless=new', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, `--window-size=${V.width},${V.height}`, 'about:blank']);

let exitCode = 0;
try {
  let target;
  for (let i = 0; i < 30 && !target; i++) {
    await sleep(500);
    try { target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })).json(); } catch {}
  }
  if (!target) throw new Error('Edge を起動できませんでした');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => (ws.onopen = resolve));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (event) => { const m = JSON.parse(event.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => {
    const m = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description ?? JSON.stringify(m.result.exceptionDetails));
    return m.result?.result?.value;
  };
  const open = async (url) => { await send('Page.navigate', { url }); await sleep(1500); };

  await open(`http://127.0.0.1:${port}/`);
  await ev('window.__ad.ready.then(() => true)');
  // 写真を使う動画は、写真を読み終えてから撮る
  if (V.images) await ev('Promise.all([...document.images, ...(window.__imageList ?? [])].map((img) => img.decode())).then(() => true)');
  const fontsOk = await ev(`document.fonts.check('900 80px "LP Gothic Black"', ${JSON.stringify(chars)}) && document.fonts.check('400 80px "Anton"', '0123456789kg/?')`);
  if (!fontsOk) throw new Error('書体に足りない文字があります');

  // 止め絵
  const names = V.stillNames;
  const stills = await ev('window.__ad.stills');
  for (const [index, t] of stills.entries()) {
    const png = await ev(`window.__ad.still(${t})`);
    const data = Buffer.from(png.split(',')[1], 'base64');
    fs.writeFileSync(path.join(outDir, `${V.stillPrefix}${names[index] ?? index + 1}.png`), data);
    if (V.site && index === V.site.posterStill) {
      fs.mkdirSync(path.dirname(path.join(repo, V.site.poster)), { recursive: true });
      const webp = await ev(`window.__ad.still(${t}, 'image/webp')`);
      if (!webp.startsWith('data:image/webp')) throw new Error('WebP で書き出せません');
      fs.writeFileSync(path.join(repo, V.site.poster), Buffer.from(webp.split(',')[1], 'base64'));
    }
  }
  console.log(`止め絵を${stills.length}枚書き出しました`);

  if (!noVideo) {
    console.log('録画できる形式:', await ev('window.__ad.pickType()'));
    await ev('window.__ad.record(' + V.bitsPerSecond + (audioFile ? ", '/audio'" : '') + ').then((r) => { window.__rec = r; return true; })');
    const info = await ev('({ type: window.__rec.type, frames: window.__rec.frames, length: window.__rec.base64.length, audioSeconds: window.__rec.audioSeconds })');
    if (audioFile) {
      console.log(`音声の長さ: ${info.audioSeconds.toFixed(1)}秒/動画の長さ: ${V.duration}秒`);
      if (info.audioSeconds > V.duration) console.warn('音声のほうが動画より長いので、終わりが切れます。--cuts の最後の値を伸ばしてください');
    }
    let base64 = '';
    for (let at = 0; at < info.length; at += 2_000_000) base64 += await ev(`window.__rec.base64.slice(${at}, ${at + 2_000_000})`);
    const ext = info.type.startsWith('video/mp4') ? 'mp4' : 'webm';
    for (const old of ['mp4', 'webm']) fs.rmSync(path.join(outDir, `${NAME}.${old}`), { force: true });
    videoFile = path.join(outDir, `${NAME}.${ext}`);
    fs.writeFileSync(videoFile, Buffer.from(base64, 'base64'));
    console.log(`動画を書き出しました: ${path.basename(videoFile)}(${info.type}・${info.frames}コマ・${(fs.statSync(videoFile).size / 1e6).toFixed(2)}MB)`);

    // 5. 開き直して確かめる
    await open(`http://127.0.0.1:${port}/check`);
    const meta = await ev(`new Promise((resolve, reject) => {
      const v = document.getElementById('v');
      const done = async () => {
        // 音が入っているかは、少し再生して、音声として読めた量で確かめる
        v.muted = true;
        try { await v.play(); await new Promise((r) => setTimeout(r, 1200)); v.pause(); } catch {}
        resolve({ duration: v.duration, width: v.videoWidth, height: v.videoHeight, audio: (v.webkitAudioDecodedByteCount ?? 0) > 0 });
      };
      if (v.readyState >= 1 && Number.isFinite(v.duration)) return done();
      v.addEventListener('loadedmetadata', done);
      v.addEventListener('error', () => reject(new Error('動画を開けません: ' + (v.error && v.error.message))));
      setTimeout(() => reject(new Error('動画の情報を読めません')), 15000);
    })`);
    console.log('確認:', JSON.stringify(meta));
    if (Boolean(audioFile) !== meta.audio) { console.error(audioFile ? '音声が動画に入っていません' : '音なしのはずの動画に、音声が入っています'); exitCode = 1; }
    const checkDir = process.env.AD15_CHECK_DIR;
    if (checkDir) {
      // 動画そのものの絵を、いくつかの時刻で取り出す(作業用。納品フォルダには入れない)
      fs.mkdirSync(checkDir, { recursive: true });
      for (const t of stills) {
        await ev(`new Promise((resolve) => { const v = document.getElementById('v'); v.addEventListener('seeked', () => setTimeout(resolve, 200), { once: true }); v.currentTime = ${t}; })`);
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(checkDir, `${key}_video_${String(t).replace('.', '_')}.png`), Buffer.from(shot.result.data, 'base64'));
      }
    }
    if (meta.width !== V.width || meta.height !== V.height || !(Math.abs(meta.duration - V.duration) < 0.4)) {
      console.error(`動画の大きさか長さが、ねらいと違います(${V.width}×${V.height}・${V.duration}秒)`);
      exitCode = 1;
    } else if (V.site) {
      if (!videoFile.endsWith('.mp4')) {
        console.error('MP4で書き出せなかったので、LP用のファイルは置き換えていません');
        exitCode = 1;
      } else {
        fs.copyFileSync(videoFile, path.join(repo, V.site.video));
        console.log('LP用に置きました: ' + V.site.video + ' / ' + V.site.poster);
      }
    }
  }
  ws.close();
} catch (error) {
  console.error(error);
  exitCode = 1;
} finally {
  edge.kill();
  server.close();
  await sleep(800);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.exit(exitCode);
