// SSRで描画したLP・コラムを、レンタルサーバーに置ける自己完結の静的HTMLに変換する
// 使い方: (ビルド済みのサーバーを 127.0.0.1:4399 で起動してから) node static.cjs <repo> <出力先 yoyuu フォルダ>
const fs = require('fs');
const path = require('path');
// 4つ目に v2 を付けると、絞った版(/lp/yoyuu/?v=2)を、別のフォルダ /yoyuu2/ 用に書き出す(2026年12月23日)
const [, , repo, outDir, variant] = process.argv;
const V2 = variant === 'v2';
const ORIGIN = 'http://127.0.0.1:4399';
const PUBLIC = V2 ? 'https://ywc-maido-okini.com/yoyuu2/' : 'https://ywc-maido-okini.com/yoyuu/';

const cssFile = fs.readdirSync(path.join(repo, 'dist/client/_astro')).find((f) => f.endsWith('.css'));
// 書体ファイルは、このフォルダの fonts/ から読む
const css = fs.readFileSync(path.join(repo, 'dist/client/_astro', cssFile), 'utf8').split('/fonts/').join('./fonts/').replace(/\/_astro\/([a-z-]+)\.[A-Za-z0-9_-]+\.woff2/g, './fonts/$1.woff2');
if (!css.includes('./fonts/anton-latin.woff2') || !css.includes('./fonts/notosansjp-black-subset.woff2')) throw new Error('CSSに書体の指定がありません');

async function convert(srcPath, file) {
  let html = await (await fetch(ORIGIN + srcPath)).text();
  const url = PUBLIC + (file === 'index.html' ? '' : file);
  const must = (re, to, label) => {
    if (!re.test(html)) throw new Error(`${file}: 置換対象なし ${label}`);
    html = html.replace(re, to);
  };
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  // ページのスクリプトはそのまま埋め込む。計測ビーコンも残す(2026年12月12日。www なしで開かれたときは、HPのサーバーへ送る。Base.astro)
  html = html.replace(/<script type="module"(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g, (m, src, body) => {
    // ページどうしで共通の部品は別ファイルに分かれるので、読み込み先ごと1つにまとめる(esbuild は Astro に同梱)
    let code = src ? fs.readFileSync(path.join(repo, 'dist/client', src), 'utf8') : body;
    if (src && /(^|[;}s])imports*["'{(*]|sfroms*["']/.test(code)) {
      const esbuild = require(path.join(repo, 'node_modules/esbuild'));
      code = esbuild.buildSync({ entryPoints: [path.join(repo, 'dist/client', src)], bundle: true, format: 'esm', minify: true, write: false, charset: 'utf8', legalComments: 'none' }).outputFiles[0].text;
    }
    if (/(^|[;}\s])import\s*["'{(*]|\sfrom\s*["']/.test(code)) {
      throw new Error(`${file}: スクリプトが別ファイルを読み込んでいます`);
    }
    if (code.includes('</script')) throw new Error(`${file}: スクリプト内に閉じタグがあります`);
    return '<script type="module">' + code + '</script>';
  });
  if (/<script[^>]*\ssrc=/.test(html)) throw new Error(`${file}: 外部スクリプトが残っています`);
  must(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`, 'css');
  html = html.replace(/<link rel="(sitemap|apple-touch-icon)"[^>]*>/g, '');
  // 共有したときの画像は、このフォルダの img/ogp.png(絶対URLで指定する必要がある)
  must(/<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${PUBLIC}img/ogp.png">`, 'og:image');
  html = html.replace(/href="\/lp\/yoyuu\/#lp-diag"/g, 'href="./#lp-diag"');
  /* NOINDEX_GUARD */ if (!/<meta name="robots"/.test(html)) html = html.replace(/<link rel="canonical"/, '<meta name="robots" content="noindex, follow"><link rel="canonical"');
  must(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`, 'canonical');
  must(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, 'og:url');
  must(/href="\/favicon\.png"/, 'href="./img/favicon.png"', 'favicon');
  // 画像
  html = html.replace(/src="\/_image\?href=[^"]*maido_symbol_orange[^"]*"/g, 'src="./img/symbol.png"');
  html = html.replace(/src="\/_image\?href=[^"]*logo_full[^"]*"/g, 'src="./img/logo_full.png"');
  html = html.replace(/src="\/_image\?href=[^"]*tamaoka[^"]*"/g, 'src="./tamaoka.jpg"');
  // サービス説明の動画と、再生前の止め絵は、このフォルダの movie/ から読む
  html = html.split('src="/movie/').join('src="./movie/').split('poster="/movie/').join('poster="./movie/');
  if (html.includes('="/movie/')) throw new Error(`${file}: /movie/ の絶対パスが残っています`);
  // 結果の画面の「LINEで届くプレゼント」の画像は、このフォルダの menu/ から読む(2026-12-31)
  html = html.split('src="/menu/').join('src="./menu/');
  // サイト内リンク(会社案内・代表プロフィール・プライバシーポリシー・特商法)は、本番のHPへ(2026-12-09 ユーザー指示。
  // 以前は同じサーバーの申込LP ../apply/ の古いページへ送っていた)
  const HP = 'https://www.ywc-maido-okini.com/';
  // トップページへ戻る道(2026-12-24 ユーザー指示)
  html = html.replace(/href="\/"/g, 'href="' + HP + '"');
  html = html.replace(/href="\/profile\/"/g, 'href="' + HP + 'profile/"');
  html = html.replace(/href="\/about\/"/g, 'href="' + HP + 'about/"');
  html = html.replace(/href="\/privacy\/"/g, 'href="' + HP + 'privacy/"');
  html = html.replace(/href="\/tokushoho\/"/g, 'href="' + HP + 'tokushoho/"');
  // 診断の作り方(2026-12-12)。HPの側のページへ送る
  html = html.replace(/href="\/lp\/method\/"/g, 'href="' + HP + 'lp/method/"');

  const left = [...html.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((m) => m[1]);
  if (left.length) throw new Error(`${file}: サイト内の絶対パスが残っています ${left.join(', ')}`);
  if (html.split(HP + 'profile/').join('').split(HP + 'about/').join('').split(HP + 'privacy/').join('').split(HP + 'tokushoho/').join('').split(HP + 'lp/method/').join('').includes('onrender.com')) throw new Error(`${file}: onrender.com が残っています`);
  // 広告の経路タグ(LPだけ)。上の検査のあとで入れる
  if (file === 'index.html') {
    const tag = fs.readFileSync(path.join(repo, 'src/lib/lp/yoyuuAdTag.html'), 'utf8').replace(/\r\n/g, '\n').trim();
    must(/<meta charset="[^"]*">/i, (m) => m + tag + '\n', 'adtag');
    if (!html.includes('withSource(button.dataset.url)') && !/withSource\?\.\(/.test(html)) throw new Error('index.html: withSource の呼び出しがありません');
  }
  fs.writeFileSync(path.join(outDir, file), html);
  console.log(file, Math.round(html.length / 1024) + 'KB');
}

(async () => {
  fs.mkdirSync(path.join(outDir, 'img'), { recursive: true });
  await convert(V2 ? '/lp/yoyuu/?v=2' : '/lp/yoyuu/', 'index.html');
  await convert('/lp/yoyuu/column/', 'column.html');
  const old = path.join(repo, 'output/OLD/納品_20261016/01_サーバーにアップ/apply');
  for (const f of ['favicon.png', 'symbol.png', 'logo_full.png']) {
    fs.copyFileSync(path.join(old, 'img', f), path.join(outDir, 'img', f));
  }
  fs.copyFileSync(path.join(old, 'tamaoka.jpg'), path.join(outDir, 'tamaoka.jpg'));
  fs.mkdirSync(path.join(outDir, 'fonts'), { recursive: true });
  for (const font of fs.readdirSync(path.join(repo, 'public/fonts'))) {
    fs.copyFileSync(path.join(repo, 'public/fonts', font), path.join(outDir, 'fonts', font));
  }
  fs.mkdirSync(path.join(outDir, 'movie'), { recursive: true });
  for (const m of ['yoyuu-explain.mp4', 'yoyuu-explain.webp']) {
    fs.copyFileSync(path.join(repo, 'public/movie', m), path.join(outDir, 'movie', m));
  }
  fs.mkdirSync(path.join(outDir, 'menu'), { recursive: true });
  for (const m of fs.readdirSync(path.join(repo, 'public/menu'))) {
    fs.copyFileSync(path.join(repo, 'public/menu', m), path.join(outDir, 'menu', m));
  }
  const ogp = path.join(__dirname, 'ogp.png');
  if (!fs.existsSync(ogp)) throw new Error('ogp.png がありません(先に ogp.mjs を実行する)');
  fs.copyFileSync(ogp, path.join(outDir, 'img', 'ogp.png'));
  fs.writeFileSync(
    path.join(outDir, '.htaccess'),
    fs.readFileSync(path.join(old, '.htaccess'), 'utf8').replace('/apply/', V2 ? '/yoyuu2/' : '/yoyuu/'),
  );
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
