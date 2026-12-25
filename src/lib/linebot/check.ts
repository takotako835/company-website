/**
 * LINEのAIチャットの「設定の点検」。2026年12月24日
 * 管理画面を開くたびに、設定がそろっているかを実際に確かめて、○/×で出す(手で確かめる手順を減らすため)。
 * 使うLINEの機能(公式の説明で確かめた): アカウントの情報 GET /v2/bot/info、受け口の情報 GET /v2/bot/channel/webhook/endpoint、
 *   受け口のアドレスを入れる PUT 同、受け口の検証 POST /v2/bot/channel/webhook/test。
 * 「Webhookの利用」のオン・あいさつメッセージ・応答メッセージは、外から変えられない(LINEの画面で、手で切り替える)。
 */
import Anthropic from '@anthropic-ai/sdk';
import { sbFetch, type AnalyticsConfig } from '../analytics/db';
import { botModel } from './ai';
import { previewMessages, type LineCard, type LineConfig } from './line';
import { RATE_CARD, decidedCard, notebookText, trialRecapCard } from './lineMessages';
import { LINKS } from './persona';

export interface CheckItem {
  label: string;
  ok: boolean;
  /** ○のときの補足、×のときの直し方 */
  note: string;
}

async function lineApi(
  line: LineConfig,
  method: 'GET' | 'PUT' | 'POST',
  path: string,
  body?: unknown,
): Promise<{ status: number; json: Record<string, unknown> }> {
  try {
    const res = await fetch(`https://api.line.me/v2/bot/${path}`, {
      method,
      headers: { Authorization: `Bearer ${line.token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json };
  } catch {
    return { status: 0, json: {} };
  }
}

/** 受け口のアドレスを入れて、検証する(管理画面のボタン)。結果を、画面に出す短い文で返す */
export async function connectWebhook(line: LineConfig, url: string): Promise<{ ok: boolean; message: string }> {
  const set = await lineApi(line, 'PUT', 'channel/webhook/endpoint', { endpoint: url });
  if (set.status !== 200) {
    return { ok: false, message: `アドレスを入れられませんでした(LINEの返事: ${set.status || 'つながらない'})。鍵(ステップ6)を見直してください。` };
  }
  const test = await lineApi(line, 'POST', 'channel/webhook/test', { endpoint: url });
  if (test.status === 200 && test.json.success === true) {
    return { ok: true, message: 'アドレスを入れて、検証に成功しました。LINE Developers で「Webhookの利用」をオンにしてください(オンにできるのは、LINEの画面だけです)。' };
  }
  const reason = typeof test.json.reason === 'string' ? test.json.reason : String(test.status || 'つながらない');
  const code = typeof test.json.statusCode === 'number' ? `・サイトの返事 ${test.json.statusCode}` : '';
  return { ok: false, message: `アドレスは入りましたが、検証に失敗しました(${reason}${code})。401 なら、チャネルシークレットの入れまちがいです。` };
}

export interface CheckResult {
  items: CheckItem[];
  /** 友だち追加のリンク(社内の方に渡す用)。鍵が正しいときだけ */
  friendUrl: string | null;
  botName: string | null;
  /** 受け口のアドレスが、まだ入っていない・ちがう(ボタンを出す) */
  needConnect: boolean;
  allOk: boolean;
}

export async function runChecks(line: LineConfig | null, db: AnalyticsConfig | null, expectedUrl: string): Promise<CheckResult> {
  const items: CheckItem[] = [];
  let friendUrl: string | null = null;
  let botName: string | null = null;
  let needConnect = false;

  items.push({
    label: 'LINEの鍵が、2つ入っている',
    ok: line !== null,
    note: line ? 'Render に入っています' : 'Render の Environment に、LINE_BOT_CHANNEL_SECRET と LINE_BOT_ACCESS_TOKEN を入れてください(ステップ6)',
  });

  if (line) {
    const [info, hook] = await Promise.all([lineApi(line, 'GET', 'info'), lineApi(line, 'GET', 'channel/webhook/endpoint')]);
    const tokenOk = info.status === 200;
    if (tokenOk) {
      botName = typeof info.json.displayName === 'string' ? info.json.displayName : null;
      const basicId = typeof info.json.basicId === 'string' ? info.json.basicId : '';
      if (basicId) friendUrl = `https://line.me/R/ti/p/${encodeURIComponent(basicId)}`;
    }
    items.push({
      label: 'チャネルアクセストークンが、正しい',
      ok: tokenOk,
      note: tokenOk
        ? `つながっているアカウント: ${botName ?? '(名前なし)'}`
        : `LINEに断られました(返事: ${info.status || 'つながらない'})。トークンを写しまちがえていないか、見直してください(ステップ4・6)`,
    });
    if (tokenOk) {
      const current = typeof hook.json.endpoint === 'string' ? hook.json.endpoint : '';
      const urlOk = hook.status === 200 && current === expectedUrl;
      needConnect = !urlOk;
      items.push({
        label: '受け口のアドレスが、入っている',
        ok: urlOk,
        note: urlOk ? current : current ? `いま入っているアドレスが、ちがいます: ${current}。下のボタンを押してください` : 'まだ入っていません。下のボタンを押してください',
      });
      const active = hook.status === 200 && hook.json.active === true;
      items.push({
        label: '「Webhookの利用」が、オン',
        ok: active,
        note: active ? 'オンです' : 'LINE Developers の［Messaging API設定］タブで、［Webhookの利用］をオンにしてください(ステップ9)',
      });
      // 札(絵や数字を並べた吹き出し)の形を、LINEに確かめてもらう(送らない。公式の「メッセージの検証」)。×のときは、文で届く
      const sample = { katas: [{ name: '結論・理由・確認', date: '12月25日', power: 5 }], decided: 1, did: 1, action: '朝の報告で、最初の1文を「結論から言うと」で始める' };
      const cards: [string, LineCard][] = [
        ['型の手帳', notebookText(sample).card as LineCard],
        ['お試しのまとめ', trialRecapCard(sample, LINKS.consultBook) as LineCard],
        ['明日やること', decidedCard({ action: sample.action, scene: '課長への進み具合の報告', kata: '結論・理由・確認', power: 5 }, '') as LineCard],
        ['終わりの評価', RATE_CARD as LineCard],
      ];
      const bad: string[] = [];
      for (const [name, card] of cards) {
        const res = await lineApi(line, 'POST', 'message/validate/reply', { messages: previewMessages([{ text: card.sheet ? '' : '確かめ', card }]) });
        if (res.status !== 200) bad.push(`${name}(${typeof res.json.message === 'string' ? res.json.message : res.status || 'つながらない'})`);
      }
      items.push({
        label: '札(数字や絵の吹き出し)が、LINEで出せる形になっている',
        ok: bad.length === 0,
        note: bad.length === 0 ? `${cards.map(([name]) => name).join('・')}の4つを、LINEが受け付けました` : `LINEが受け付けなかった札: ${bad.join('、')}。この札は、同じ中身の文で届きます(相談は止まりません)`,
      });
      // チャットがオンだと、手で返す画面にも相談が届く(AIの返事は変わらない)。知らせるだけで、×にはしない
      if (info.json.chatMode === 'chat') {
        items.push({ label: 'チャット(手で返す機能)', ok: true, note: 'オンです。AIの返事はそのまま届きます。使わないなら、LINE Official Account Manager の応答設定でオフにできます' });
      }
    }
  }

  const dbOk = db !== null;
  let tablesOk = false;
  if (db) {
    // 新しい列と表(同意の版・続きの記録・返事の番号・評価)まであるかを見る。古い SQL のままだと、ここで×になる
    const probe = await sbFetch(db, 'line_bot_users?select=line_user_id,trial_started_at,paid_until,consent_ver,state,state_at,blocked_at&limit=1');
    const probe2 = probe.ok ? await sbFetch(db, 'line_bot_messages?select=rid,route,step,power,kata,issues,meta&limit=1') : probe;
    const probe3 = probe2.ok ? await sbFetch(db, 'line_bot_feedback?select=id&limit=1') : probe2;
    const probe4 = probe3.ok ? await sbFetch(db, 'line_bot_settings?select=key&limit=1') : probe3;
    tablesOk = probe4.ok;
  }
  items.push({
    label: '記録の置き場所が、できている',
    ok: tablesOk,
    note: tablesOk
      ? 'Supabase に、表があります'
      : dbOk
        ? 'Supabase の SQL Editor で、supabase/linebot.sql の中身を全部貼り付けて、実行してください(ステップ5。前に実行した方も、もう一度)'
        : 'Supabase の設定(SUPABASE_URL・SUPABASE_SERVICE_ROLE_KEY)が、Render に入っていません',
  });

  let aiOk = false;
  let aiNote = 'Render の Environment に、ANTHROPIC_API_KEY が入っていません(ステップ7)';
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const client = new Anthropic({ timeout: 15000, maxRetries: 0 });
      const model = await client.models.retrieve(botModel());
      aiOk = true;
      aiNote = `鍵は使えます(AIの種類: ${model.display_name})。残高は、ここでは分かりません。Anthropic の画面で見てください`;
    } catch (error) {
      const status = error instanceof Anthropic.APIError ? error.status : undefined;
      aiNote = status === 401 ? 'AIの鍵が、断られました。ANTHROPIC_API_KEY を見直してください' : `AIに問い合わせできませんでした(${status ?? 'つながらない'})。少し時間をおいて、開き直してください`;
    }
  }
  items.push({ label: 'AIの鍵が、使える', ok: aiOk, note: aiNote });

  return { items, friendUrl, botName, needConnect, allOk: items.every((item) => item.ok) };
}
