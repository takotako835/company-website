/**
 * AIの返事を、LINEに送る前に点検する(v0.3)。persona.ts・knowledge.ts と同じ場所に置く。
 *
 * なぜ要るか: 決まりを文で書いても、AIは、ときどき破る。破られると困るものは、文ではなく、プログラムで止める。
 *   - 知らないアドレス(AIが作ったアドレス、1字ちがいのアドレス)を、相談者に送らない。
 *   - LINEは「#」「**」を飾りとして表示しない。記号のまま見えるので、送る前に消す。
 *   - 「!」と絵文字は、ブランドの決まりで使わない。
 *   - 記録の行(@@)を読んで、本文から消す(v0.3)。
 *
 * ふつうは、session.ts の finishTurn から呼ぶ。直接使うときは:
 *   const { text, meta, issues } = guardReply(aiのへんじ);
 *   // text を送る。meta は、いま何歩目か・どの力か・どの型か。issues は記録に残して、週に一度見る。
 */
import { COLUMN_URLS } from './knowledge';
import { LINKS } from './persona';

/** 返事に書いてよいアドレス */
export const ALLOWED_URLS: ReadonlySet<string> = new Set<string>([...Object.values(LINKS), ...COLUMN_URLS]);

export type ReplyIssue =
  | 'unknown_url' // 資料にないアドレスが入っている(その行を消した)
  | 'markdown' // 「#」「**」「-」などの記号が入っていた(消した)
  | 'exclamation' // 「!」が入っていた(「。」に直した)
  | 'emoji' // 絵文字が入っていた(消した)
  | 'marker_leak' // 資料の中の【決まった文…】の行を、そのまま書いていた(消した)
  | 'no_meta' // 記録の行(@@)がない、または読めない
  | 'too_long' // 長すぎる
  | 'many_questions' // 質問が2つ以上ある
  | 'promise_word'; // 「必ず」「絶対に」など、成果を約束する言葉

/** 会話の進め方の、どこか。0=あいさつ・説明・案内だけ、1=聞く、2=型を渡す、3=見る、4=決まった、9=お受けできない相談 */
export type Step = 0 | 1 | 2 | 3 | 4 | 9;

/** 記録の行(@@)の中身 */
export interface ReplyMeta {
  step: Step;
  /** 5つの力のどれか。分からなければ 0 */
  power: 0 | 1 | 2 | 3 | 4 | 5;
  kata: string | null;
  scene: string | null;
  action: string | null;
}

/** 字数の上限。「400字ほど」に、ゆとりを足した。アドレスと記録の行は数えない */
export const MAX_CHARS = 450;

// アドレスは、半角の文字だけでできている。日本語の文字が来たら、そこで終わり。
// 終わりについた「)」「.」「,」「]」は、アドレスに入れない
const URL_RE = /https?:\/\/[\x21-\x7E]*[\x21-\x28\x2A\x2B\x2D\x2F-\x5C\x5E-\x7E]/g;
const EMOJI_RE = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
const PROMISE_RE = /必ず|絶対に|誰でも|最高の|間違いなく/;
const META_LINE_RE = /^[ \t]*@@.*$/gm;

/** 返事の中のアドレスを、すべて取り出す */
export function extractUrls(text: string): string[] {
  return text.match(URL_RE) ?? [];
}

/** 資料にないアドレスを、取り出す */
export function findUnknownUrls(text: string): string[] {
  return extractUrls(text).filter((u) => !ALLOWED_URLS.has(u));
}

const withoutUrls = (text: string): string => text.replace(URL_RE, '');

/** かぎかっこの中(言い方の例)を除いて、質問の数を数える */
export function countQuestions(text: string): number {
  const outside = withoutUrls(text).replace(/「[^」]*」|『[^』]*』/g, '');
  const marks = outside.match(/[??]/g)?.length ?? 0;
  const ka = outside.match(/(?:です|ます|でした|ました|でしょう|ません)か(?=[。\n]|$)/g)?.length ?? 0;
  return marks + ka;
}

/** 記録の行(@@ step=2 | power=5 | kata=… | scene=… | action=…)を読む。読めなければ null */
export function parseMeta(raw: string): ReplyMeta | null {
  const lines = raw.match(META_LINE_RE);
  const last = lines?.[lines.length - 1];
  if (!last) return null;

  const kv = new Map<string, string>();
  for (const part of last.replace(/^[ \t]*@@/, '').split('|')) {
    const i = part.indexOf('=');
    if (i > 0) kv.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }

  const step = Number(kv.get('step'));
  if (![0, 1, 2, 3, 4, 9].includes(step)) return null;
  const power = Number(kv.get('power'));
  const value = (key: string, max: number): string | null => {
    const v = kv.get(key);
    return !v || v === 'なし' ? null : [...v].slice(0, max).join('');
  };

  return {
    step: step as Step,
    power: ([1, 2, 3, 4, 5].includes(power) ? power : 0) as ReplyMeta['power'],
    kata: value('kata', 30),
    scene: value('scene', 40),
    action: value('action', 60),
  };
}

/**
 * 返事を、LINEで読める形に直し、記録の行と、気になる点を返す。
 * アドレスの中身には、さわらない(「#」や「-」が入っていても、消さない)。
 */
export function guardReply(raw: string): { text: string; meta: ReplyMeta | null; issues: ReplyIssue[] } {
  const issues = new Set<ReplyIssue>();

  // 0. 記録の行を読んで、本文から消す(読めなくても、@@ の行は相談者に見せない)
  const meta = parseMeta(raw);
  if (!meta) issues.add('no_meta');
  let text = raw.replace(META_LINE_RE, '');

  // 1. アドレスを、いったん別の場所に預ける
  const urls: string[] = [];
  text = text.replace(URL_RE, (u) => {
    urls.push(u);
    return `\u0000${urls.length - 1}\u0000`;
  });

  const replace = (re: RegExp, to: string, issue: ReplyIssue): void => {
    const next = text.replace(re, to);
    if (next !== text) issues.add(issue);
    text = next;
  };

  // 2. 資料の中の目印の行
  replace(/^【[^】\n]*この行は、返事に書きません】[ \t]*\n?/gm, '', 'marker_leak');
  replace(/^【つづきのメモ[\s\S]*?【メモここまで】[ \t]*\n?/gm, '', 'marker_leak');

  // 3. 飾りの記号
  replace(/^[ \t]*#{1,6}[ \t]+/gm, '', 'markdown'); // 見出し
  replace(/\*\*([^*\n]+)\*\*/g, '$1', 'markdown'); // 強調
  replace(/\*\*/g, '', 'markdown');
  replace(/^[ \t]*[-*][ \t]+/gm, '', 'markdown'); // 箇条書き(半角)
  replace(/^[ \t]*[・•][ \t]*/gm, '', 'markdown'); // 箇条書き(全角)
  replace(/^[ \t]*-{3,}[ \t]*$/gm, '', 'markdown'); // 区切りの線

  // 4. 「!」と絵文字
  replace(/[??][!!]+/g, '?', 'exclamation');
  replace(/[!!]+/g, '。', 'exclamation');
  text = text.replace(/。{2,}/g, '。');
  replace(EMOJI_RE, '', 'emoji');

  // 5. 知らないアドレスは、その行ごと消す。知っているアドレスは、元に戻す(末尾の「/」が抜けただけなら、補う)
  const fixed = urls.map((u) => (ALLOWED_URLS.has(u) ? u : ALLOWED_URLS.has(`${u}/`) ? `${u}/` : null));
  text = text
    .split('\n')
    .filter((line) => {
      const ids = [...line.matchAll(/\u0000(\d+)\u0000/g)].map((m) => Number(m[1]));
      const bad = ids.some((i) => !fixed[i]);
      if (bad) issues.add('unknown_url');
      return !bad;
    })
    .join('\n')
    .replace(/\u0000(\d+)\u0000/g, (_, i: string) => fixed[Number(i)] ?? '');

  // 6. 行の終わりの空白と、あきすぎた行を整える
  text = text
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // 7. 直せないものは、知らせるだけ
  if ([...withoutUrls(text)].length > MAX_CHARS) issues.add('too_long');
  if (countQuestions(text) > 1) issues.add('many_questions');
  if (PROMISE_RE.test(withoutUrls(text))) issues.add('promise_word');

  return { text, meta, issues: [...issues] };
}
