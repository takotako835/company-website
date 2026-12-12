// 法人向けLP(docs/content/Houjin/index.html)の料金を、src/lib/lp/yoyuuPlans.ts の金額に合わせる。
// 使い方: node scripts/houjin-lp/sync-price.mjs          (書き換える)
//         node scripts/houjin-lp/sync-price.mjs --check  (食い違いがあれば、失敗で終わる。書き換えない)
// 税抜は、税込 ÷ 1.1 の1円未満切り捨て(docs/content/lp-houjin.md 2026年12月11日)。
// 法人の料金を、個人と別にするときは、このスクリプトを使うのをやめ、HTMLを直接直す
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// yoyuuPlans.ts の中の、拡張子のない import を読めるようにする
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !path.extname(specifier)) return next(specifier + '.ts', context);
      throw error;
    }
  },
});
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { PLANS } = await import(pathToFileURL(path.join(repo, 'src/lib/lp/yoyuuPlans.ts')).href);
const yen = (n) => n.toLocaleString('ja-JP');
const net = (n) => Math.floor((n * 10) / 11); // 整数で計算する(n / 1.1 は、132,000 が 119,999 になる)
const file = path.join(repo, 'docs/content/Houjin/index.html');
const before = fs.readFileSync(file, 'utf8');
let html = before;
const must = (re, to, label) => {
  if (!re.test(html)) throw new Error(`法人向けLPの「${label}」が見つかりません。HTMLの形が変わっていないか、確かめてください`);
  html = html.replace(re, to);
};
for (const plan of PLANS) {
  // 料金の表の行
  must(
    new RegExp(`(<b>${plan.name}</b><small>)[^<]*(</small></span><span role="cell" class="yen"><b>)[\\d,]+(</b>円<small>税抜 )[\\d,]+(円</small></span><span role="cell" class="per">)[^<]*(</span>)`),
    `$1${plan.stage}$2${yen(plan.price)}$3${yen(net(plan.price))}$41回 ${yen(plan.unit)}円 × ${plan.sessions}回$5`,
    `料金の表: ${plan.name}`,
  );
  // よくある質問
  must(new RegExp(`${plan.name} [\\d,]+円[((]税抜 [\\d,]+円[))]`), (m) => `${plan.name} ${yen(plan.price)}円${m.includes("(") ? "(" : "("}税抜 ${yen(net(plan.price))}円${m.includes(")") ? ")" : ")"}`, `よくある質問: ${plan.name}`);
}
// 目次の「1名あたり ◯円から」
must(/1名あたり [\d,]+円から/, `1名あたり ${yen(Math.min(...PLANS.map((p) => p.price)))}円から`, '目次の料金');

if (html === before) {
  console.log('法人向けLPの料金は、yoyuuPlans.ts と同じです。');
} else if (process.argv.includes('--check')) {
  console.error('法人向けLPの料金が、yoyuuPlans.ts と食い違っています。node scripts/houjin-lp/sync-price.mjs を流してください。');
  process.exit(1);
} else {
  fs.writeFileSync(file, html);
  console.log('法人向けLPの料金を、yoyuuPlans.ts に合わせました。');
}
