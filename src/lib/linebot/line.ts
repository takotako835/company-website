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
}

function toMessage(text: string, buttons?: LineButton[]): Record<string, unknown> {
  const message: Record<string, unknown> = { type: 'text', text: clip(text) };
  const items = (buttons ?? []).slice(0, 13).map((b) => ({
    type: 'action',
    action: b.data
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

/** いくつかの文を、1回の返信でまとめて送る(5つまで。ボタンは、最後の文につけたものだけが出る) */
export async function sendMany(
  config: LineConfig,
  target: { replyToken?: string; userId: string },
  outs: { text: string; buttons?: LineButton[] }[],
): Promise<'reply' | 'push' | 'failed'> {
  const messages = outs.slice(0, 5).map((o) => toMessage(o.text, o.buttons));
  if (!messages.length) return 'failed';
  if (target.replyToken && (await call(config, 'message/reply', { replyToken: target.replyToken, messages }))) {
    return 'reply';
  }
  return (await call(config, 'message/push', { to: target.userId, messages })) ? 'push' : 'failed';
}

/** 「考えています」の動く印を出す(1対1のトークだけ。5〜60秒) */
export function showLoading(config: LineConfig, userId: string, seconds = 60): Promise<boolean> {
  return call(config, 'chat/loading/start', { chatId: userId, loadingSeconds: seconds });
}
