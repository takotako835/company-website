// 法人向けLPの画面の中で、あとから書き込まれる文(診断の設問・結果など)にも、折り返してよい位置を入れる。
// scripts/houjin-lp/phrase-step.mjs が、まとめて各ページの終わりに埋め込む
import { applyPhrases } from '../../src/lib/lp/phrase';

const tidy = (root: HTMLElement): void => {
  applyPhrases(root);
  // 折り返さないと決めた語句の中では、<wbr> を外す
  root.querySelectorAll('wbr').forEach((w) => {
    const parent = w.parentElement;
    if (parent && getComputedStyle(parent).whiteSpace.includes('nowrap')) w.remove();
  });
};
let busy = false;
const observer = new MutationObserver((records) => {
  if (busy) return;
  const roots = new Set<HTMLElement>();
  for (const r of records) {
    const el = r.target.nodeType === 1 ? (r.target as HTMLElement) : r.target.parentElement;
    if (el && el.isConnected && !el.closest('svg, script, style, textarea, select, [contenteditable]')) roots.add(el);
  }
  if (!roots.size) return;
  busy = true;
  try {
    roots.forEach(tidy);
  } catch {
    /* 折り返しの手入れは、失敗しても画面の動きを止めない */
  }
  observer.takeRecords();
  busy = false;
});
const start = (): void => {
  try {
    document.querySelectorAll('wbr').forEach((w) => {
      const parent = w.parentElement;
      if (parent && getComputedStyle(parent).whiteSpace.includes('nowrap')) w.remove();
    });
  } catch {
    /* 同上 */
  }
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
