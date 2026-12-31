// note の記事を、お知らせ・コラム(src/content/news/)に取り込む。
//   node scripts/note/import-note.mjs           … まだ無い記事だけ足す
//   node scripts/note/import-note.mjs --force   … すべて作り直す(手で直した分は消える)
// 画像は権利を確かめられないので持ってこない。置いてあった場所に、note への案内を1行入れる。
import fs from 'node:fs';

const ACCOUNT = 'takoyakiman0106';
const OUT = 'src/content/news';
// この日より前の記事は載せない(2026年12月9日 ユーザー決定。独立前に書いたものを除くため)
const SINCE = '2026-10-16';
const SITE_HOSTS = ['maido-crafts-website.onrender.com', 'www.ywc-maido-okini.com'];
// 本文に書かれた自サイトのURLは、サイト内リンクにして、この呼び名で見せる
const INTERNAL_LABELS = [
  ['/contact/', '個別相談・お問い合わせ'],
  ['/interview/', 'インタビューを読む'],
];
// このサイトにも同じページがある外部URLは、サイト内へ向け直す(読む人をサイトの外に出さない)
// 2026年12月31日: /shindan/ は、いまの診断へ送るだけのページになった。リンクの文を、いまの診断に合わせる
const SAME_PAGE = [['https://ywc-maido-okini.com/shindan/', '/shindan/', '診断を受ける(無料・約2分)']];
// 生のURLがそのままリンクの文字になっているものに、呼び名を付ける(行き先は変えない)
const LINK_LABELS = [
  ['https://line.me/', 'LINEで個別相談する'],
  ['https://ywc-maido-okini.com/sim/life/', '10年後の私、シミュレーションを開く'],
  ['https://ywc-maido-okini.com/sim/', 'リーダー1年目シミュレーションを開く'],
  // 2026年12月22日 追加(広告LP・法人向けのページ・予約のページ)
  ['https://ywc-maido-okini.com/yoyuu/', '筋トレ版の診断を開く'],
  ['https://ywc-maido-okini.com/suhada/', '美容版の診断を開く'],
  ['https://ywc-maido-okini.com/houjin/', '法人向けのページを開く'],
  ['https://timerex.net/', '日時を選んで予約する'],
];
const force = process.argv.includes('--force');
const UA = { 'User-Agent': 'Mozilla/5.0' };
const NL = String.fromCharCode(10);
const BS = String.fromCharCode(92);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(res.status + ' ' + url);
  return res.json();
}

// ---- HTML を木にする(note の本文は入れ子が浅いので、これで足りる) ----
const VOID = new Set(['br', 'hr', 'img']);
function parse(html) {
  const root = { tag: 'root', attrs: {}, children: [] };
  const stack = [root];
  const re = /<(\/?)([a-zA-Z0-9]+)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[4] !== undefined) { top.children.push({ text: m[4] }); continue; }
    const tag = m[2].toLowerCase();
    if (m[1]) {
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
      continue;
    }
    const attrs = {};
    for (const a of m[3].matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) attrs[a[1].toLowerCase()] = a[2];
    const node = { tag, attrs, children: [] };
    top.children.push(node);
    if (!VOID.has(tag)) stack.push(node);
  }
  return root;
}

const find = (node, tag) => {
  for (const c of node.children || []) {
    if (c.tag === tag) return c;
    const hit = c.tag ? find(c, tag) : null;
    if (hit) return hit;
  }
  return null;
};
const plain = (node) => (node.text !== undefined ? node.text : (node.children || []).map(plain).join(''));

// ---- Markdown として誤って読まれる記号を止める ----
function esc(text) {
  let t = text.split(NL).map((s) => s.trim()).join('');
  for (const ch of [BS, '*', '_', '`', '[', ']', '~']) t = t.split(ch).join(BS + ch);
  return t;
}
function guardLineStart(line) {
  if (/^(#{1,6}(\s|$)|[-+](\s|$)|>|-{2,}\s*$|={1,}\s*$)/.test(line)) return BS + line;
  const num = line.match(/^(\d+)([.)])(\s|$)/);
  if (num) return num[1] + BS + line.slice(num[1].length);
  return line;
}

function link(node, ctx) {
  let href = (node.attrs.href || '').split('&amp;').join('&');
  let text = inline(node.children, ctx).trim();
  if (!href) return text;
  const same = SAME_PAGE.find(([from]) => href === from);
  if (same) return '[' + (plain(node).trim().startsWith('http') ? same[2] : text) + '](' + same[1] + ')';
  // note から来た、という印(utm_…)は外す。HPのコラムから開いた人を、note から来た人と数えないため(2026年12月22日)
  try {
    const u = new URL(href);
    for (const key of [...u.searchParams.keys()]) if (key.startsWith('utm_')) u.searchParams.delete(key);
    href = u.toString();
  } catch { /* 相対URLなど */ }
  let host = '';
  try { host = new URL(href).hostname; } catch { /* 相対URLなど */ }
  if (host.endsWith('linkedin.com')) return text; // ハッシュタグの残り。文字だけ残す
  if (SITE_HOSTS.includes(host)) {
    const u = new URL(href);
    href = u.pathname + u.search + u.hash;
    const label = INTERNAL_LABELS.find(([p]) => href.startsWith(p));
    if (label && plain(node).trim().startsWith('http')) text = label[1];
  }
  const named = LINK_LABELS.find(([from]) => href.startsWith(from));
  if (named && plain(node).trim().startsWith('http')) text = named[1];
  if (!text) return '';
  return '[' + text + '](' + href.split(' ').join('%20').split(')').join('%29') + ')';
}

function inline(nodes, ctx) {
  let out = '';
  for (const n of nodes) {
    if (n.text !== undefined) { out += esc(n.text); continue; }
    if (n.tag === 'br') { out += BS + NL; continue; }
    if (n.tag === 'img') { ctx.images++; continue; }
    const inner = inline(n.children, ctx);
    if (n.tag === 'a') out += link(n, ctx);
    else if (n.tag === 'strong' || n.tag === 'b') out += inner.trim() ? '<strong>' + inner + '</strong>' : inner;
    else if (n.tag === 'em' || n.tag === 'i') out += inner.trim() ? '<em>' + inner + '</em>' : inner;
    else out += inner;
  }
  return out;
}

function para(nodes, ctx) {
  let t = inline(nodes, ctx).trim();
  while (t.endsWith(BS)) t = t.slice(0, -1).trim(); // 末尾の改行だけの行は捨てる
  while (t.startsWith(BS + NL)) t = t.slice(2).trim();
  return t.split(NL).map(guardLineStart).join(NL);
}

const indent = (block, pad) => block.split(NL).map((l, i) => (i === 0 || !l ? l : pad + l)).join(NL);
const imageNote = (ctx, caption) =>
  '<em>' + (caption ? '図版「' + caption + '」' : 'この位置の図版') + 'は、[noteの記事](' + ctx.url + ')でご覧いただけます。</em>';

function blocks(nodes, ctx) {
  const out = [];
  let loose = [];
  const flush = () => { if (loose.length) { const t = para(loose, ctx); if (t) out.push(t); loose = []; } };
  for (const n of nodes) {
    if (n.text !== undefined || ['a', 'strong', 'b', 'em', 'i', 'br', 'span'].includes(n.tag)) { loose.push(n); continue; }
    flush();
    if (n.tag === 'p') {
      // 段落の中に置かれた画像は、段落の後ろに案内文として出す
      const imgs = n.children.filter((c) => c.tag === 'img').length;
      const t = para(n.children.filter((c) => c.tag !== 'img'), ctx);
      if (t) out.push(t);
      for (let i = 0; i < imgs; i++) { ctx.images++; out.push(imageNote(ctx, '')); }
    }
    else if (n.tag === 'h1' || n.tag === 'h2') { const t = para(n.children, ctx).split(BS + NL).join(' '); if (t) out.push('## ' + t); }
    else if (n.tag === 'h3' || n.tag === 'h4') { const t = para(n.children, ctx).split(BS + NL).join(' '); if (t) out.push('### ' + t); }
    else if (n.tag === 'hr') out.push('---');
    else if (n.tag === 'ul' || n.tag === 'ol') {
      const items = n.children.filter((c) => c.tag === 'li').map((li, i) => {
        const mark = n.tag === 'ol' ? i + 1 + '. ' : '- ';
        const body = blocks(li.children, ctx).join(NL + NL);
        return mark + indent(body, ' '.repeat(mark.length));
      });
      if (items.length) out.push(items.join(NL));
    }
    else if (n.tag === 'blockquote') {
      const body = blocks(n.children, ctx).join(NL + NL);
      if (body) out.push(body.split(NL).map((l) => (l ? '> ' + l : '>')).join(NL));
    }
    else if (n.tag === 'figure') {
      const cap = find(n, 'figcaption');
      const caption = cap ? plain(cap).trim() : '';
      if (n.attrs['embedded-service']) {
        const a = find(n, 'a');
        const title = a && find(a, 'strong') ? plain(find(a, 'strong')).trim() : '';
        const href = n.attrs['data-src'] || (a && a.attrs.href) || '';
        if (href) out.push('[' + esc(title || href) + '](' + href + ')');
      } else if (find(n, 'img')) { ctx.images++; out.push(imageNote(ctx, esc(caption))); }
      else {
        const rest = n.children.filter((c) => c.tag !== 'figcaption');
        const inner = blocks(rest, ctx);
        if (caption && inner.length && inner[inner.length - 1].startsWith('>')) inner[inner.length - 1] += NL + '>' + NL + '> ' + esc(caption);
        out.push(...inner);
      }
    }
    else if (n.tag === 'img') { ctx.images++; out.push(imageNote(ctx, '')); }
    else out.push(...blocks(n.children, ctx));
  }
  flush();
  return out;
}

// ---- 取得 ----
const list = [];
for (let page = 1; page < 50; page++) {
  const j = await getJson('https://note.com/api/v2/creators/' + ACCOUNT + '/contents?kind=note&page=' + page);
  for (const c of j.data.contents) list.push(c);
  if (j.data.isLastPage || !j.data.contents.length) break;
  await sleep(300);
}

let made = 0, skipped = 0, images = 0, old = 0;
for (const item of list) {
  if ((item.publishAt || '').slice(0, 10) < SINCE) { old++; continue; }
  const file = OUT + '/note-' + item.key + '.md';
  if (fs.existsSync(file) && !force) { skipped++; continue; }
  const d = (await getJson('https://note.com/api/v3/notes/' + item.key)).data;
  await sleep(300);
  if (d.price > 0 || d.is_limited) { console.log('有料・限定のため見送り:', d.name); continue; }
  const ctx = { url: d.note_url, images: 0 };
  const body = blocks(parse(d.body || '').children, ctx).join(NL + NL);
  const title = d.name.split(BS).join(BS + BS).split('"').join(BS + '"');
  const head = ['---', 'title: "' + title + '"', 'date: ' + d.publish_at.slice(0, 10), 'category: "コラム"', 'draft: false', 'noteUrl: "' + d.note_url + '"', '---'];
  fs.writeFileSync(file, head.join(NL) + NL + NL + body + NL);
  made++; images += ctx.images;
  if (ctx.images) console.log('図版 ' + ctx.images + ' 点を案内文に置き換え:', d.name);
}
console.log('作成 ' + made + ' 本 / すでにあるので飛ばした ' + skipped + ' 本 / ' + SINCE + ' より前なので載せない ' + old + ' 本 / 置き換えた図版 ' + images + ' 点');
