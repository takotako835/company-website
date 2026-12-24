/**
 * LINE(Messaging API)とのやりとり。2026年12月24日
 * 公式の説明: https://developers.line.biz/en/docs/messaging-api/
 * - 署名: 届いた本文(手を加えない)を、チャネルシークレットで HMAC-SHA256 → Base64。ヘッダー x-line-signature と比べる
 * - 返信(reply)は、月の通数に数えられない。返信用の合言葉は1回だけ・届いてから1分以内
 * - こちらから送る(push)は、月の通数に数えられる。返信が間に合わなかったときだけ使う
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export interface LineConfig {
  secret: string;
  token: string;
}

export function readLineConfig(): LineConfig | null {
  const secret = process.env.LINE_BOT_CHANNEL_SECRET?.trim();
  const token = process.env.LINE_BOT_ACCESS_TOKEN?.trim();
  return secret && token ? { secret, token } : null;
}

export function verifySignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest();
  let given: Buffer;
  try {
    given = Buffer.from(signature, 'base64');
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export interface LineEvent {
  type: string;
  mode?: string;
  timestamp?: number;
  webhookEventId?: string;
  replyToken?: string;
  deliveryContext?: { isRedelivery?: boolean };
  source?: { type?: string; userId?: string };
  message?: { type?: string; id?: string; text?: string };
  /** ボタン(ポストバック)が押されたときの印 */
  postback?: { data?: string };
}

// 1通の文の長さの上限(余裕を見て短めに切る)
const MAX_TEXT = 4500;
const clip = (text: string): string => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

async function call(config: LineConfig, path: string, body: unknown): Promise<boolean> {
  try {
    const res = await fetch(`https://api.line.me/v2/bot/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** 文の下に出すボタン(LINEの「クイックリプライ」。13個まで・名前は20字まで) */
export interface LineButton {
  label: string;
  text: string;
  /** あるときは、文として送らず、この印だけを受け口に届ける(ポストバック) */
  data?: string;
  /** あるときは、押すとこのアドレスのページが開く */
  url?: string;
}

function toMessage(text: string, buttons?: LineButton[]): Record<string, unknown> {
  const message: Record<string, unknown> = { type: 'text', text: clip(text) };
  const items = (buttons ?? []).slice(0, 13).map((b) => ({
    type: 'action',
    action: b.url
      ? { type: 'uri', label: [...b.label].slice(0, 20).join(''), uri: b.url }
      : b.data
      ? { type: 'postback', label: [...b.label].slice(0, 20).join(''), data: b.data, displayText: b.text }
      : { type: 'message', label: [...b.label].slice(0, 20).join(''), text: b.text },
  }));
  if (items.length) message.quickReply = { items };
  return message;
}

/** 返信する。合言葉の期限切れなどで失敗したら、こちらから送る形に切り替える(月の通数に数えられる) */
export async function sendText(
  config: LineConfig,
  target: { replyToken?: string; userId: string },
  text: string,
  buttons?: LineButton[],
): Promise<'reply' | 'push' | 'failed'> {
  const messages = [toMessage(text, buttons)];
  if (target.replyToken && (await call(config, 'message/reply', { replyToken: target.replyToken, messages }))) {
    return 'reply';
  }
  return (await call(config, 'message/push', { to: target.userId, messages })) ? 'push' : 'failed';
}

/** 押して選ぶ札(絵を横に並べる。LINEの「Flex Message」)。文のすぐ下に、もう1つの吹き出しとして出る */
/** まとめの札(数字を大きく、項目を少なく。余白を広く取る)。出せないときは、plain の文を送る */
export interface LineSheet {
  title: string;
  /** あるときは、title を小さな見出しにして、この1文を大きく置く(いちばん見せたいもの。1枚に1つ) */
  headline?: string;
  /** 横に並べる数字(3つまで) */
  stats: { value: string; label: string }[];
  /** 見出しと、その下の行 */
  groups: { label: string; lines: string[] }[];
  /** いちばん下に置く、ただ1つのボタン(押すと、ページが開く) */
  button?: { label: string; url: string };
  plain: string;
}

export interface LineCard {
  /** 札が出せない画面(通知など)に出る文 */
  alt: string;
  tiles?: { image: string; label: string; text: string }[];
  /** あるときは、絵の札ではなく、まとめの札を出す(札 → 文の順) */
  sheet?: LineSheet;
  /** 札を出すときは、下のボタンから外すもの(札と同じ選択肢が、2回出ないように)。押したときに送られる文で指定する */
  hides?: string[];
}

export interface LineOut {
  text: string;
  buttons?: LineButton[];
  card?: LineCard;
}

function quick(buttons?: LineButton[]): Record<string, unknown> | null {
  const probe = toMessage('x', buttons);
  return (probe.quickReply as Record<string, unknown> | undefined) ?? null;
}

function cardMessage(card: LineCard, buttons?: LineButton[]): Record<string, unknown> {
  const rest = (buttons ?? []).filter((b) => !(card.hides ?? []).includes(b.text));
  const message: Record<string, unknown> = {
    type: 'flex',
    altText: card.alt,
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'horizontal',
        spacing: 'md',
        paddingAll: '12px',
        contents: (card.tiles ?? []).map((t) => ({
          type: 'image',
          url: t.image,
          size: 'full',
          aspectRatio: '1:1',
          aspectMode: 'cover',
          action: { type: 'message', label: [...t.label].slice(0, 20).join(''), text: t.text },
        })),
      },
    },
  };
  const q = quick(rest);
  if (q) message.quickReply = q;
  return message;
}

// 札の色は、サイトの色(src/styles/global.css の ink・muted・edge・brand-black)と同じ
const INK = '#1d1d1f';
const MUTED = '#6e6e73';
const EDGE = '#d2d2d7';
const BRAND_BLACK = '#231816';

function sheetMessage(card: LineCard, buttons?: LineButton[]): Record<string, unknown> {
  const sheet = card.sheet as LineSheet;
  // 文字は、LINEの「文字の大きさ」の設定に合わせて大きくなる(scaling。公式の説明で確かめた)
  const body: Record<string, unknown>[] = sheet.headline
    ? [
        { type: 'text', text: sheet.title, size: 'xs', color: MUTED, wrap: true, scaling: true },
        { type: 'text', text: sheet.headline, weight: 'bold', size: 'xl', color: INK, wrap: true, margin: 'md', scaling: true },
      ]
    : [{ type: 'text', text: sheet.title, weight: 'bold', size: 'md', color: INK, wrap: true, scaling: true }];
  if (sheet.stats.length) {
    body.push({
      type: 'box',
      layout: 'horizontal',
      margin: 'xl',
      contents: sheet.stats.slice(0, 3).map((s) => ({
        type: 'box',
        layout: 'vertical',
        flex: 1,
        contents: [
          { type: 'text', text: s.value, weight: 'bold', size: 'xxl', color: INK, align: 'center', scaling: true },
          { type: 'text', text: s.label, size: 'xs', color: MUTED, align: 'center', wrap: true, margin: 'sm', scaling: true },
        ],
      })),
    });
  }
  for (const g of sheet.groups.filter((x) => x.lines.length)) {
    body.push({ type: 'separator', margin: 'xl', color: EDGE });
    body.push({ type: 'text', text: g.label, size: 'xs', color: MUTED, margin: 'xl', scaling: true });
    for (const line of g.lines) body.push({ type: 'text', text: line, size: 'sm', color: INK, wrap: true, margin: 'sm', scaling: true });
  }
  const bubble: Record<string, unknown> = { type: 'bubble', body: { type: 'box', layout: 'vertical', paddingAll: '20px', contents: body } };
  if (sheet.button) {
    bubble.footer = {
      type: 'box',
      layout: 'vertical',
      paddingAll: '16px',
      contents: [{ type: 'button', style: 'primary', color: BRAND_BLACK, height: 'sm', scaling: true, action: { type: 'uri', label: [...sheet.button.label].slice(0, 40).join(''), uri: sheet.button.url } }],
    };
  }
  const message: Record<string, unknown> = { type: 'flex', altText: [...card.alt].slice(0, 380).join(''), contents: bubble };
  const q = quick(buttons);
  if (q) message.quickReply = q;
  return message;
}

/** 文と札を、LINEに送る形にする。札があるときは、文 → 札の順に2つ。plain なら、札を使わず、文とボタンだけ */
function build(outs: LineOut[], plain: boolean): Record<string, unknown>[] {
  const messages: Record<string, unknown>[] = [];
  for (const o of outs) {
    if (o.card?.sheet) {
      // まとめの札: 札 → 文の順。文がなければ、札だけ(ボタンは、最後に出すものにつける)
      if (plain) messages.push(toMessage([o.card.sheet.plain, o.text].filter(Boolean).join('\n\n'), o.buttons));
      else if (o.text) messages.push(sheetMessage(o.card), toMessage(o.text, o.buttons));
      else messages.push(sheetMessage(o.card, o.buttons));
    } else if (o.card && !plain) {
      messages.push(toMessage(o.text));
      messages.push(cardMessage(o.card, o.buttons));
    } else {
      messages.push(toMessage(o.text, o.buttons));
    }
  }
  return messages.slice(0, 5);
}

/** 札を使った形の、送る中身(管理画面の「札の点検」で、LINEに形を確かめてもらうため) */
export const previewMessages = (outs: LineOut[]): Record<string, unknown>[] => build(outs, false);

/**
 * いくつかの文を、1回の返信でまとめて送る(5つまで。ボタンは、最後の文につけたものだけが出る)。
 * 札が入っていて送れなかったときは、札を使わない形(文とボタン)で送り直す
 */
export async function sendMany(
  config: LineConfig,
  target: { replyToken?: string; userId: string },
  outs: LineOut[],
): Promise<'reply' | 'push' | 'failed'> {
  const hasCard = outs.some((o) => o.card);
  for (const plain of hasCard ? [false, true] : [true]) {
    const messages = build(outs, plain);
    if (!messages.length) return 'failed';
    if (target.replyToken && (await call(config, 'message/reply', { replyToken: target.replyToken, messages }))) return 'reply';
    if (await call(config, 'message/push', { to: target.userId, messages })) return 'push';
  }
  return 'failed';
}

/** 「考えています」の動く印を出す(1対1のトークだけ。5〜60秒) */
export function showLoading(config: LineConfig, userId: string, seconds = 60): Promise<boolean> {
  return call(config, 'chat/loading/start', { chatId: userId, loadingSeconds: seconds });
}
