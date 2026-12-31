// 広告LPの折り返し位置を、文節の切れ目にそろえる(docs/content/lp-yoyuu.md §37)。
//
// サイト全体は CSS の word-break: auto-phrase に任せているが、これは iPhone(Safari と、
// Instagram・LINE のアプリ内ブラウザ)では効かず、語の途中で折り返される。広告LPは読む人の
// ほとんどが iPhone なので、ここだけは折り返してよい位置に <wbr> を入れ、CSS の
// word-break: keep-all で、それ以外では折り返さないようにする(どのブラウザでも同じ位置で折れる)。
//
// 追加のライブラリは使わず、ブラウザと Node に標準の Intl.Segmenter(単語分割)の結果を、
// 下の規則で文節にまとめる。規則は、このLPの文章で確かめたもの。文章を足したら、
// 折り返しを実際の画面で確かめること。

const HIRA = /[ぁ-ゖ]/;
const KATA = /[ァ-ヺー]/;
const KANJI = /[一-鿿々〆ヶ]/;
const DIGIT = /[0-9]/;
const LATIN = /[A-Za-z]/;
const JA = /[ぁ-ゖァ-ヺー一-鿿々]/;

/** このあとでは折り返してよい記号 */
const BREAK_AFTER = new Set([...'、。?!?!」』))・…|/']);
/** 行の頭に来てはいけない文字(この前では折り返さない) */
const NO_LINE_START = new Set([...'、。?!?!」』))・…ー々〜:;,.']);
/** 閉じかっこ */
const CLOSING = new Set([...'」』))']);
/** 開きかっこ(このあとでは折り返さない) */
const OPENING = new Set([...'「『((']);
/** 次の語とひと続きにする接頭の語 */
const PREFIX = new Set(['お', 'ご', '約', '第', '全', '各', '毎', '計', '前回', '今回', 'いい', '同じ', 'この', 'その', 'どの']);
/** ひらがなで始まるが、文節の頭になる語 */
const INDEPENDENT = new Set([
  'あなた', 'まだ', 'まず', 'すぐ', 'どこ', 'ここ', 'そこ', 'その', 'この', 'どの', 'ほか', 'いつも',
  'おかげ', 'それ', 'これ', 'もう', 'なぜ', 'もちろん', 'ちょっと', 'ひとつ', 'たとえば', 'そのまま', 'いちばん',
  'だから', 'なのに', 'わかる', 'やる', 'やり', 'よい', 'うまく', 'つまり', 'もし',
  'いつ', 'どれ', 'ところ', 'こちら', 'そちら', 'まとまって', 'ありません', 'あります', 'しません', 'くり返し',
]);

/** 格助詞など。このあとには、新しい文節が来やすい */
const CASE = new Set([
  'を', 'に', 'が', 'は', 'も', 'で', 'と', 'へ', 'つ', 'でも', 'ても', 'かを', 'のかを', 'のかが', 'ところで', 'ことで', 'ことに',
  'ことを', 'ことが', 'ことは', 'ものを', 'には', 'では', 'とは', 'にも',
]);
/** 「お届け」「ご案内」の「お」「ご」の前で折り返してよい、前の語 */
const BEFORE_HONORIFIC = new Set([...CASE, 'の', 'から', 'だけ', 'まで', 'より', 'まま', 'そのまま', 'て', 'として', 'について', 'によって', 'よう', 'ように']);
/**
 * 動詞の前に来やすい語(2027年1月1日)。このあとの漢字1字は、動詞の頭として、前で折り返してよい。
 * 単語分割は「構いません」を「構・いま・せん」と分けるので、漢字1字を前につなげる規則だけだと、
 * 「終えていただいて構いません」が12字のひとかたまりになり、行の右が大きく空く
 */
const BEFORE_VERB = new Set([...CASE, 'て', 'まま', 'として', 'から', 'まで', 'より', 'だけ', '少し', 'ように', 'ために', 'ながら', 'ば', 'たら', 'か']);
/** 漢字で終わる副詞(2027年1月1日)。このあとの動詞の前で、折り返してよい(「もう一度/送ってください」) */
const ADVERB = new Set(['もう一度', '一度']);
/** ひらがなで始まるが、前の語につく語(助詞・助動詞・補助動詞) */
const NOT_HEAD = new Set([
  'しか', 'だけ', 'まで', 'から', 'より', 'ほど', 'など', 'って', 'です', 'でし', 'ます', 'まし', 'ませ', 'ない', 'なく',
  'なかっ', 'なら', 'いる', 'おり', 'くる', 'いく', 'ください', 'くだ', 'ござい', 'あり', 'ある', 'あっ', 'する', 'して', 'した',
  'しま', 'され', 'させ', 'しよ', 'でも', 'では', 'には', 'とは', 'にも', 'ても', 'ので', 'のに', 'という', 'いう', 'いっ',
  'しまう', 'しまっ', 'もらう', 'もらっ', 'いただ', 'いただい', 'くれ', 'すぎ', 'ながら', 'たり', 'られる', 'られ', 'れる',
]);
/** 連用形の語尾。『落ち着く』『渡り歩く』のように、次の漢字とひと続きの動詞になりやすい */
const STEM_END = /^[一-鿿][いきぎしちびみりえけげせねべめれ]$/;

/** 単語分割ではうまく拾えない、文節の頭(この語の前で区切る) */
const FORCE_HEAD = ['もとづいて', 'もとづく', 'さかのぼ', 'いただいて', 'いただけ', 'いただき', 'いただく', 'なってき', '従って', '従い', 'しかた', 'あいだ'];

let segmenter: Intl.Segmenter | null | undefined;
const words = (text: string): string[] | null => {
  if (segmenter === undefined) {
    segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
  }
  if (!segmenter) return null;
  const raw = [...segmenter.segment(text)].map((s) => s.segment);
  // 「言い切れて」: 単語分割が「言・い・切れ」と分けることがある。漢字1字+活用の1字+漢字は、ひと続きの動詞として1語に戻す(2027年1月1日。「言い/切れて」と折れていた)
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i]!;
    const b = raw[i + 1];
    const c = raw[i + 2];
    if (/^[一-鿿]$/.test(a) && b !== undefined && /^[いきぎしちびみりえけげせねべめれ]$/.test(b) && c !== undefined && /^[一-鿿]/.test(c)) {
      out.push(a + b);
      i++;
    } else out.push(a);
  }
  return out;
};

/** prev の直後・seg の直前で折り返してよいか */
function canBreak(prev: string, seg: string, next: string | undefined, after?: string): boolean {
  const before = prev[prev.length - 1] ?? '';
  const first = seg[0] ?? '';
  if (!before || !first) return false;
  if (NO_LINE_START.has(first)) return false;
  if (/\s/.test(first) || /\s/.test(before)) return false; // 空白は、ブラウザがふつうに折り返す
  if (OPENING.has(before)) return false;
  // 閉じかっこのあとの助詞(「…」の、「…」と)は、かっこにつける
  if (CLOSING.has(before) && HIRA.test(first)) return false;
  if (BREAK_AFTER.has(before)) return true;
  if (OPENING.has(first)) return JA.test(before);
  if (PREFIX.has(prev)) return false;
  if (DIGIT.test(first)) return HIRA.test(before);
  if (LATIN.test(first)) return JA.test(before);
  if (KATA.test(first)) return HIRA.test(before);
  if (KANJI.test(first)) {
    // 「もう一度/送ってください」: 漢字で終わる副詞のあとの動詞(あとが助詞なら名詞なので、切らない。「一度目の」)
    if (ADVERB.has(prev) && seg.length === 1 && next !== undefined && HIRA.test(next[0] ?? '') && !CASE.has(next) && next !== 'の') return true;
    if (!HIRA.test(before)) return false; // 漢字・カタカナ・数字のあとは、ひと続きの語
    // 「お勤め先」「お試し期間」「お届け先」: 「お」「ご」で始まる語のあとの漢字は、ひと続きの語(2027年1月1日。「お勤め/先に」と折れていた)
    if (/^[おご][一-鿿]+[ぁ-ゖ]$/.test(prev)) return false;
    // 「の方」「その場」「言いたい」のような漢字1字は、前につなげる。
    // ただし「次は」「力を」のように、あとに助詞が来て、それだけで文節になる長さがあれば切る
    if (seg === '自身') return false;
    if (STEM_END.test(prev)) return false;
    if (seg.length === 1) {
      if (next === undefined) return false;
      // 「誰にも/見守られて」: 漢字1字が2つ続き、そのあとがひらがななら、ひと続きの動詞
      const verbLike = HIRA.test(next[0] ?? '') || (next.length === 1 && KANJI.test(next) && HIRA.test(after?.[0] ?? ''));
      // 「なんとなく/知っていた」: 3字より長いひらがなの語(副詞など)のあとも、動詞の頭として折り返してよい
      // 「言いかえて/送ってください」: 単語分割が「言・いか・えて」と分けるので、「て」「で」で終わるひらがなのあとも、動詞の頭として折り返してよい(2027年1月1日)
      return verbLike && (BEFORE_VERB.has(prev) || (prev.length >= 2 && /^[ぁ-ゖ]*[てで]$/.test(prev)) || (prev.length >= 3 && /^[ぁ-ゖ]+$/.test(prev) && !NOT_HEAD.has(prev)));
    }
    return true;
  }
  if (HIRA.test(first)) {
    // 「まちがえることが/あります」「お金がかかることは、/ありません」: 単語分割が「あり・ます」と分けるので、助詞のあとの「あり」は文節の頭(2027年1月1日)
    if (seg === 'あり' && (next === 'ます' || next === 'ませ') && CASE.has(prev)) return true;
    if (next === undefined || NOT_HEAD.has(seg)) return false;
    if (seg === 'お' || seg === 'ご') return BEFORE_HONORIFIC.has(prev);
    // 「請求書での/お支払いに」: 単語分割が「お支払い」を1語にしたとき
    if (/^[おご][一-鿿]/.test(seg)) return BEFORE_HONORIFIC.has(prev);
    if (INDEPENDENT.has(seg)) return JA.test(before);
    return seg.length >= 2 && CASE.has(prev);
  }
  return false;
}

/** 短いかぎかっこ(中が10字まで)。HPでは、この中で折り返さない */
const SHORT_QUOTE = /[「『][^「」『』\u0000]{0,10}(?:\u0000[^「」『』\u0000]{0,10})+[」』]/g;

/** 短いかぎかっこの中の切れ目を外す(「あと一歩の壁」が「あと/一歩の壁」と折れないように) */
export function keepShortQuotes(parts: string[]): string[] {
  if (parts.length < 2) return parts;
  return parts
    .join('\u0000')
    // 中の「、」「。」のあとでも折れないよう、つなぎの文字で留める(keep-all でも、句読点のあとでは折れるため。「で、/何が言いたいの?」)
    .replace(SHORT_QUOTE, (m) => (m.replace(/\u0000/g, '').length <= 12 ? m.replace(/\u0000/g, '').replace(/([、。])(?=[^」』\u2060])/g, '$1\u2060') : m))
    .split('\u0000');
}

/**
 * 離れてはいけない所を、つなぎの文字(U+2060)で留める(2026年12月23日)。
 * iPhone(Safari)は、半角の記号のまわりで、勝手に折り返すことがある。
 *   「今期の成果は?/」と聞かれたら」(閉じかっこが行の頭に来る)/「差額(40,/000円)」(金額の途中で折れる)
 * 留めるのは、半角の記号がからむ所だけ(全部の句読点に入れると、ページの中を検索しにくくなる)。何度かけても同じ結果になる
 */
export function glue(text: string): string {
  return text
    .replace(/([?!\uFF1F\uFF01)\uFF09])(?=[\u300D\u300F)\uFF09\u3001\u3002])/g, '$1\u2060') // 「…は?」「…(税込)。」
    .replace(/([\u3002\u3001])(?=[\u300D\u300F])/g, '$1\u2060') // 「…しましょう。」
    .replace(/([0-9][,.])(?=[0-9])/g, '$1\u2060') // 40,000 / 1.5
    .replace(/([(\uFF08])(?=[^\u2060\s])/g, '$1\u2060') // 開く丸かっこのあと
    .replace(/([^\u2060\s(\uFF08\u300C\u300E])(?=[)\uFF09])/g, '$1\u2060') // 閉じる丸かっこの前
    // 数字と単位を離さない(2026年12月24日。スマホの本文は文節で折らないので、「約2/分」「1/か所」と折れるのを防ぐ)
    .replace(/([0-9])(?=[\u3041-\u3096\u30A1-\u30FA\u4E00-\u9FFF])/g, '$1\u2060') // 2分・32名・3つ
    .replace(/([0-9]\u2060[\u304B\u30F6\u30B1])(?=[\u6240\u6708\u56FD])/g, '$1\u2060') // 1か所・2か月
    .replace(/([\u7D04\u5168\u7B2C\u5BFE])(?=[0-9])/g, '$1\u2060'); // 約2分・全11問・第1回・1対1
}

/** 文を、折り返してよい位置で区切る */
export function phrases(text: string): string[] {
  const segs = words(text);
  if (!segs || segs.length < 2) return [text];
  const out: string[] = [segs[0]!];
  for (let i = 1; i < segs.length; i++) {
    const seg = segs[i]!;
    const prev = segs[i - 1]!;
    if (canBreak(prev, seg, segs[i + 1], segs[i + 2])) out.push(seg);
    // 閉じかっこのあとの助詞は、ブラウザが勝手に折り返さないよう、つなぎの文字(U+2060)で留める
    else out[out.length - 1] += (CLOSING.has(prev[prev.length - 1] ?? '') && HIRA.test(seg[0] ?? '') ? '⁠' : '') + seg;
  }
  // 文の終わりに、2字までの語だけが残らないようにする(「…を/設立」「…可能性が/高い」)。前の文節につなげる
  if (out.length >= 2 && out[out.length - 1]!.replace(/[、。」』))・…?!?!\s\u2060]/g, '').length <= 2 && !/^[「『((]/.test(out[out.length - 1]!)) {
    const last = out.pop()!;
    out[out.length - 1] += last;
  }
  for (const head of FORCE_HEAD) {
    for (let i = 0; i < out.length; i++) {
      const at = out[i]!.indexOf(head);
      if (at > 0) out.splice(i, 1, out[i]!.slice(0, at), out[i]!.slice(at));
    }
  }
  return out;
}

/** カタカナの語(2〜12字)。スマホの本文は文節で折らないので、「ト/レーナー」と語の途中で折れないよう、ひとかたまりにする(global.css の .nb) */
const KATA_WORD = /(?<![ァ-ヺー])[ァ-ヺー]{2,12}(?![ァ-ヺー])/g; // 13字からは、せまい枠からはみ出すので、かたまりにしない

const INLINE = /^<\/?(strong|span|a|b|em|small|wbr)[\s>/]/i;
const SKIP = /^<(script|style|svg|title|canvas|textarea|noscript)[\s>]/i;

/** HTMLの文字の部分にだけ <wbr> を入れる(サーバー側。タグ・script・svg には触れない) */
export function phraseHtml(html: string, opts: { keepQuotes?: boolean } = {}): string {
  const start = html.indexOf('<body');
  if (start < 0) return html;
  const head = html.slice(0, start);
  const tokens = html
    .slice(start)
    .split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>|<canvas[\s\S]*?<\/canvas>|<!--[\s\S]*?-->|<[^>]+>)/);
  let tail = ''; // 直前の文字(インラインのタグをまたいで、続きの文かどうかを見るため)
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (i % 2 === 1) {
      if (!INLINE.test(token) && !token.startsWith('<!--')) tail = '';
      if (SKIP.test(token)) tail = '';
      continue;
    }
    if (!token.trim()) continue;
    const split = JA.test(token) ? phrases(token) : [token];
    const parts = (opts.keepQuotes ? keepShortQuotes(split) : split).map(glue);
    let lead = '';
    if (tail && !/\s$/.test(tail) && !/^\s/.test(token)) {
      // タグの前後で文が続いているとき: つなげて区切り、つなぎ目が切れ目なら <wbr> を置く
      const last = (words(tail) ?? [tail]).pop() ?? '';
      const joined = phrases(last + token);
      if (joined.length > 1 && joined[0] === last) lead = '<wbr>';
    }
    // HPでは、行の途中の「。」のあとに、空の印を置く。字間を詰めた言い切りの行(.palt・題字)で、文と文のあいだを少し空けるため(global.css の .sg)
    tokens[i] = lead + (opts.keepQuotes ? parts.map((part, n) => (n < parts.length - 1 && part.endsWith('。') ? part + '<span class="sg"></span>' : part)) : parts)
      .map((part) => part.replace(KATA_WORD, '<span class="nb">$&</span>'))
      .join('<wbr>');
    tail = token;
  }
  return head + tokens.join('').replace('<body', '<body data-lp-phrase');
}

/** 画面の中で組み立てた部分(設問・結果)に <wbr> を入れる(ブラウザ側)。何度呼んでも同じ結果になる */
export function applyPhrases(root: HTMLElement): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const targets: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node as Text;
    if (!text.data.trim() || text.parentElement?.closest('svg, script, style')) continue;
    targets.push(text);
  }
  const BLOCK = 'p, li, div, dt, dd, h1, h2, h3, h4, button, td, th, figcaption';
  let prev: Text | null = null;
  for (const text of targets) {
    // 太字などのタグをまたいで文が続いているとき: つなぎ目が切れ目なら <wbr> を置く
    const before = prev;
    prev = text;
    if (text.parentElement?.classList.contains('nb')) continue; // もう、ひとかたまりにしてある
    if (
      before &&
      text.previousSibling?.nodeName !== 'WBR' &&
      before.parentElement?.closest(BLOCK) === text.parentElement?.closest(BLOCK) &&
      !/\s$/.test(before.data) &&
      !/^\s/.test(text.data)
    ) {
      const last = (words(before.data) ?? [before.data]).pop() ?? '';
      const joined = phrases(last + text.data);
      if (joined.length > 1 && joined[0] === last) text.before(document.createElement('wbr'));
    }
    const parts = (JA.test(text.data) ? phrases(text.data) : [text.data]).map(glue);
    if (parts.length < 2 && !parts[0]!.match(KATA_WORD)) {
      if (parts[0] !== text.data) text.data = parts[0]!;
      continue;
    }
    const fragment = document.createDocumentFragment();
    parts.forEach((part, index) => {
      if (index > 0) fragment.appendChild(document.createElement('wbr'));
      // カタカナの語は、途中で折れないよう、ひとかたまりにする
      let at = 0;
      for (const m of part.matchAll(KATA_WORD)) {
        if (m.index > at) fragment.appendChild(document.createTextNode(part.slice(at, m.index)));
        const nb = document.createElement('span');
        nb.className = 'nb';
        nb.textContent = m[0];
        fragment.appendChild(nb);
        at = m.index + m[0].length;
      }
      if (at < part.length) fragment.appendChild(document.createTextNode(part.slice(at)));
    });
    text.replaceWith(fragment);
  }
}
