/**
 * LINEのAIチャットの、回数と料金にかかわる決まった文。2026年12月24日
 * 同意の文・ボタン・評価の文は lineMessages.ts にある(ここには、回数・期間・料金の文だけを置く)。
 * ★下書き。料金・期間を変えるときは、下の PASS_PRICE と docs/content/line-bot.md を直す
 */
import { FREE_LIMIT, PAID_LIMIT, TRIAL_DAYS, jpDate } from './limits';
import { CONSULT_TEXT, LINKS } from './persona';

/** 個別相談の案内(persona.ts の決まった文と同じ) */
const CONSULT_GUIDE = CONSULT_TEXT.replace('ここから先は、人が見たほうが早いと思います。', '人に相談したいときは、個別相談があります。');

export const AI_ERROR = 'すみません。いま、うまく答えを作れませんでした。少し時間をおいて、もう一度送ってください。この1通は、回数に数えていません。';

export const AI_DECLINED = 'すみません。この内容には、お答えできません。仕事の考え方や伝え方のことでしたら、もう一度送ってください。この1通は、回数に数えていません。';

/** 上限に届いた方が、いつもの公式LINEへ連絡するためのリンク(入力欄に、用件と番号が入った状態で開く) */
const contactUrl = (code: string): string =>
  `https://line.me/R/oaMessage/%40798sqegp/?${encodeURIComponent(`maido! AIエージェントの回数について(番号 ${code})`)}`;

/**
 * 有料の料金(税込)。2026年12月24日 代表が決定: はじめは、期間を区切って 500円(1か月・30通。自動では続かない)。
 * 反応を見て、980円の月額(自動で続く形)にする。変えるときは、ここと docs/content/line-bot.md を直す
 */
export const PASS_PRICE = '500円(税込)';
const PASS_LINE = `1か月・${PAID_LIMIT}通で、${PASS_PRICE}です。1か月たつと終わり、自動では続きません。`;

/** 支払いのページが、入っているか。入るまでは、料金を書かない(特定商取引法の表記ができてから、料金と一緒に出す) */
const payReady = (): boolean => Boolean(process.env.LINE_BOT_PAY_URL?.trim());

/** 支払いのページ(Stripe の支払いリンク)。番号を付けて開き、誰の支払いかを見分ける。未設定のあいだは、連絡の案内だけを出す */
function payBlock(code: string): string[] {
  const base = process.env.LINE_BOT_PAY_URL?.trim();
  if (!base) {
    return ['続けて使える有料のプランは、いま準備をしています。ご希望の方は、下のリンクから、公式LINEでお知らせください(開くと、用件と番号が入力された状態になります)。準備ができたら、ご案内します。', contactUrl(code)];
  }
  const url = `${base}${base.includes('?') ? '&' : '?'}client_reference_id=${encodeURIComponent(code)}`;
  return ['お支払いは、こちらからできます。', url, 'お支払いを代表が確かめてから、使えるようにします。使えるようになったら、このトークでお知らせします。'];
}

/** お試しが終わったとき(1週間たった、または40通を使い切った) */
export const trialOver = (code: string, recap?: { kata?: string | null; action?: string | null }): string =>
  [
    `無料のお試し(${TRIAL_DAYS}日間・${FREE_LIMIT}通まで)は、ここまでです。お使いいただき、ありがとうございます。`,
    // ここまでに使った型と、決めたことを、ふり返れるように添える(あるときだけ)
    ...(recap?.kata ? [`ここまでに使った型は、「${recap.kata}」です。`] : []),
    ...(recap?.action ? [`決めたことは、「${recap.action}」でした。`] : []),
    '',
    ...(payReady() ? [`続けて使う場合は、${PASS_LINE}`] : []),
    ...payBlock(code),
    '',
    CONSULT_GUIDE,
    '',
    // このサービスは、個別相談と講座への入口(2026年12月25日 代表が決定)。お試しの終わりに、続け方を2つ示す
    `講座やコースのことは、ホームページに載せています。`,
    LINKS.services,
  ].join('\n');

/** 有料の1か月が終わったとき */
export const paidOver = (code: string): string =>
  ['1か月の期間が、終わりました。ここまで、ありがとうございます。', '', ...(payReady() ? [`もう1か月使う場合は、${PASS_LINE}`] : []), ...payBlock(code), '', CONSULT_GUIDE].join('\n');

/** 有料の期間の途中で、通数を使い切ったとき(追加は、個別に対応する) */
export const paidUsed = (code: string, until: Date | null): string =>
  [
    `${PAID_LIMIT}通を、使い切りました。${until ? `いまの期間は、${jpDate(until)}までです。` : ''}`,
    '',
    'もう少し使いたい方は、下のリンクから、公式LINEでご連絡ください。代表の玉岡が、個別にお返事します(開くと、用件と番号が入力された状態になります)。',
    contactUrl(code),
    '',
    CONSULT_GUIDE,
  ].join('\n');

/** 支払いを確かめて、有料の1か月を始めたときのお知らせ */
export const passStarted = (until: Date): string =>
  `お支払いを確かめました。ありがとうございます。今日から${jpDate(until)}まで、${PAID_LIMIT}通使えます。いま仕事で困っている場面を、1つ送ってください。`;

/** 残りが少なくなったときに、答えの後ろに添える1行 */
export function leftNote(left: number, plan: 'free' | 'paid'): string {
  const name = plan === 'free' ? '無料のお試し' : 'いまの期間';
  if (left === 0) return `\n\n(${name}は、この1通で終わりです)`;
  if (left <= 3) return `\n\n(${name}は、あと${left}通です)`;
  return '';
}

/** 「残り」と送られたとき */
export function leftStatus(quota: { left: number; plan: 'free' | 'paid'; until: Date | null }): string {
  const name = quota.plan === 'free' ? '無料のお試し' : 'いまの期間';
  return `${name}は、あと${quota.left}通です${quota.until ? `(${jpDate(quota.until)}まで)` : ''}。回数に数えるのは、AIが答えた1通だけです。`;
}

/** 相談の終わりに添える、残りの1行 */
export function leftLine(quota: { left: number; plan: 'free' | 'paid'; until: Date | null }): string {
  const name = quota.plan === 'free' ? '無料のお試し' : 'いまの期間';
  return `${name}は、あと${quota.left}通${quota.until ? `・${jpDate(quota.until)}まで` : ''}です。`;
}
