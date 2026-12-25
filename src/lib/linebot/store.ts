/**
 * LINEのAIチャットの、回数と会話の置き場所(Supabase)。2026年12月24日
 * テーブルは supabase/linebot.sql
 */
import { sbFetch, type AnalyticsConfig } from '../analytics/db';

import { FREE_LIMIT, KEEP_DAYS, PAID_LIMIT, TRIAL_DAYS, dailyAiMax, dailyNewMax, jpDate, jstDayStart, trialTotalMax } from './limits';
import type { SessionState } from './session';

export { FREE_LIMIT, KEEP_DAYS, PAID_LIMIT, TRIAL_DAYS, jpDate };
const keepCutoff = (now: Date = new Date()): string => new Date(now.getTime() - KEEP_DAYS * 86400000).toISOString();

export interface BotUser {
  line_user_id: string;
  created_at: string;
  consent_at: string | null;
  plan: 'free' | 'paid';
  free_used: number;
  period_key: string | null;
  period_used: number;
  trial_started_at: string | null;
  paid_until: string | null;
  note: string | null;
  /** 同意した文の版(lineMessages.ts の TERMS_VERSION)。版が変わったら、もう一度同意を聞く */
  consent_ver: string | null;
  /** 会話の続きの記録(前回の場面・渡した型・決めたこと・案内ずみ)。14日さわっていなければ消す */
  state: SessionState | null;
  state_at: string | null;
  /** 代表が、この方の利用を止めた日時(禁止事項にあたる利用など)。空なら、使える */
  blocked_at: string | null;
}

export interface BotMessage {
  id: number;
  ts: string;
  line_user_id: string;
  role: 'user' | 'assistant';
  kind: 'ai' | 'system';
  body: string;
  model: string | null;
  in_tok: number | null;
  cache_read_tok: number | null;
  cache_write_tok: number | null;
  out_tok: number | null;
  cost_usd: number | null;
  ms: number | null;
  /** 返事の番号(評価のボタンと、評価の記録をつなぐ) */
  rid: string | null;
  /** どの流れで返したか(ai / crisis / command / non_text / too_long / feedback_* / error) */
  route: string | null;
  /** 会話の歩み(0〜4・9)・5つの力(0〜5)・型の名前 */
  step: number | null;
  power: number | null;
  kata: string | null;
  /** 送る前の点検で見つかったこと(コンマ区切り) */
  issues: string | null;
  /** AIが書いた記録の行(@@…)。次の回にAIへ見せる。会話の文と同じく、14日で消す */
  meta: string | null;
}

export interface BotFeedback {
  id: number;
  ts: string;
  line_user_id: string;
  /** reply = 返事ごと、session = やりとりの終わり */
  scope: 'reply' | 'session';
  rid: string | null;
  rating: 'good' | 'bad';
  step: number | null;
  power: number | null;
  kata: string | null;
  /** 「いまひとつ」の理由・相談の終わりの感想(利用者が書いた文)。14日で消す */
  reason: string | null;
}

const enc = encodeURIComponent;

/** create が false のときは、まだ行のない方には null を返す(始めていない方の記録を作らない) */
export async function getOrCreateUser(config: AnalyticsConfig, userId: string, create = true): Promise<BotUser | null> {
  const found = await sbFetch(config, `line_bot_users?select=*&line_user_id=eq.${enc(userId)}&limit=1`);
  if (!found.ok) return null;
  if (found.rows[0]) return found.rows[0] as BotUser;
  if (!create) return null;
  const made = await sbFetch(config, 'line_bot_users', {
    method: 'POST',
    body: { line_user_id: userId },
    headers: { Prefer: 'return=representation' },
  });
  if (!made.ok) return null;
  const again = await sbFetch(config, `line_bot_users?select=*&line_user_id=eq.${enc(userId)}&limit=1`);
  return again.ok ? ((again.rows[0] as BotUser | undefined) ?? null) : null;
}

export async function patchUser(config: AnalyticsConfig, userId: string, body: Partial<BotUser>): Promise<boolean> {
  const result = await sbFetch(config, `line_bot_users?line_user_id=eq.${enc(userId)}`, { method: 'PATCH', body });
  return result.ok;
}

export type QuotaState = 'ok' | 'trial_over' | 'paid_used' | 'paid_over';
export interface Quota {
  left: number;
  limit: number;
  plan: BotUser['plan'];
  state: QuotaState;
  /** 期間の終わり(お試し・有料とも。まだ始まっていなければ null) */
  until: Date | null;
}

/** あと何通使えるか。お試しは日数と通数の両方、有料は期間と通数の両方を見る */
export function remaining(user: BotUser, now: Date = new Date()): Quota {
  if (user.plan === 'paid') {
    const until = user.paid_until ? new Date(user.paid_until) : null;
    if (!until || until.getTime() <= now.getTime()) return { left: 0, limit: PAID_LIMIT, plan: 'paid', state: 'paid_over', until };
    const left = PAID_LIMIT - user.period_used; // 足した分があると、上限より多くなる
    return { left: Math.max(0, left), limit: PAID_LIMIT, plan: 'paid', state: left > 0 ? 'ok' : 'paid_used', until };
  }
  const until = user.trial_started_at ? new Date(new Date(user.trial_started_at).getTime() + TRIAL_DAYS * 86400000) : null;
  const left = Math.max(0, FREE_LIMIT - user.free_used);
  const over = left <= 0 || (until !== null && until.getTime() <= now.getTime());
  return { left: over ? 0 : left, limit: FREE_LIMIT, plan: 'free', state: over ? 'trial_over' : 'ok', until };
}

/** 1通使ったことを書く(AIの答えを返せたときだけ呼ぶ) */
export async function countOne(config: AnalyticsConfig, user: BotUser): Promise<boolean> {
  return user.plan === 'paid'
    ? patchUser(config, user.line_user_id, { period_used: user.period_used + 1 })
    : patchUser(config, user.line_user_id, { free_used: user.free_used + 1 });
}

/** 回数を足す(上限に届いた方から連絡が来たときに、管理画面から)。使った数を減らす形で持つ。その期間だけ有効 */
export async function addMessages(config: AnalyticsConfig, user: BotUser, count: number): Promise<boolean> {
  return user.plan === 'paid'
    ? patchUser(config, user.line_user_id, { period_used: user.period_used - count })
    : patchUser(config, user.line_user_id, { free_used: user.free_used - count });
}

/** 有料の1か月を始める(支払いを確かめたあとに、管理画面から)。通数は0から数え直す。終わりの日時を返す */
export async function startPass(config: AnalyticsConfig, userId: string, now: Date = new Date()): Promise<Date | null> {
  const until = new Date(now);
  until.setMonth(until.getMonth() + 1);
  const ok = await patchUser(config, userId, { plan: 'paid', paid_until: until.toISOString(), period_used: 0 });
  return ok ? until : null;
}

/** 利用者が連絡のときに伝える番号(LINEの利用者IDの終わりの8文字)。管理画面にも同じ番号を出す */
export const userCode = (userId: string): string => userId.slice(-8).toUpperCase();

export async function saveMessage(
  config: AnalyticsConfig,
  row: Omit<Partial<BotMessage>, 'id' | 'ts'> & Pick<BotMessage, 'line_user_id' | 'role' | 'body'>,
): Promise<boolean> {
  const result = await sbFetch(config, 'line_bot_messages', { method: 'POST', body: row });
  return result.ok;
}

/** AIに渡す、直近の会話(古い順)。案内の文は入れない */
export async function recentTurns(config: AnalyticsConfig, userId: string, limit = 12): Promise<BotMessage[]> {
  const result = await sbFetch(
    config,
    `line_bot_messages?select=*&line_user_id=eq.${enc(userId)}&kind=eq.ai&body=neq.&ts=gte.${enc(keepCutoff())}&order=ts.desc,id.desc&limit=${limit}`,
  );
  return result.ok ? (result.rows as BotMessage[]).reverse() : [];
}

/** 同じ知らせが2回届いたら false(最初の1回だけ true)。置き場所に書けないときは、答えるほうを選ぶ */
export async function firstSeen(config: AnalyticsConfig, eventId: string): Promise<boolean> {
  const result = await sbFetch(config, 'line_bot_events', { method: 'POST', body: { event_id: eventId } });
  return result.ok || result.status !== 409;
}

/**
 * 残す日数を過ぎた会話の文を消す(文だけを空にする。通数・原価・時間・評価の数字は残す)。評価の理由と、会話の続きの記録も、同じ日数で消す。
 * 1時間に1回まで。受け口に知らせが届いたときと、管理画面を開いたときに呼ぶ
 */
let lastPurge = 0;
export async function purgeOld(config: AnalyticsConfig, now: Date = new Date()): Promise<void> {
  if (now.getTime() - lastPurge < 3600000) return;
  lastPurge = now.getTime();
  const cutoff = enc(keepCutoff(now));
  // 紹介してよい、と本人が選んだ感想(route=voice)は、日数を過ぎても残す。本人が取り消すか、「記録を消す」と送ると消える
  await sbFetch(config, `line_bot_messages?ts=lt.${cutoff}&body=neq.&or=(route.is.null,route.neq.voice)`, {
    method: 'PATCH',
    body: { body: '' },
    headers: { Prefer: 'return=minimal' },
  });
  await sbFetch(config, `line_bot_messages?ts=lt.${cutoff}&meta=not.is.null`, {
    method: 'PATCH',
    body: { meta: null },
    headers: { Prefer: 'return=minimal' },
  });
  await sbFetch(config, `line_bot_feedback?ts=lt.${cutoff}&reason=not.is.null`, {
    method: 'PATCH',
    body: { reason: null },
    headers: { Prefer: 'return=minimal' },
  });
  await sbFetch(config, `line_bot_users?state_at=lt.${cutoff}&state=not.is.null`, {
    method: 'PATCH',
    body: { state: null },
    headers: { Prefer: 'return=minimal' },
  });
  await sbFetch(config, `line_bot_events?ts=lt.${cutoff}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

export async function botTablesReady(config: AnalyticsConfig): Promise<boolean> {
  // 列と表が、いまの作りに足りているかまで見る(足りなければ、supabase/linebot.sql をもう一度実行する)
  const result = await sbFetch(config, 'line_bot_users?select=line_user_id,consent_ver,state,blocked_at&limit=1');
  if (!result.ok) return false;
  const settings = await sbFetch(config, 'line_bot_settings?select=key&limit=1');
  if (!settings.ok) return false;
  const feedback = await sbFetch(config, 'line_bot_feedback?select=id&limit=1');
  if (!feedback.ok) return false;
  const messages = await sbFetch(config, 'line_bot_messages?select=rid,meta&limit=1');
  return messages.ok;
}

/** 前の作りの表だけがあるか(管理画面の案内に使う) */
export async function botTablesExist(config: AnalyticsConfig): Promise<boolean> {
  const result = await sbFetch(config, 'line_bot_users?select=line_user_id&limit=1');
  return result.ok;
}

/** 返事の番号から、その返事の歩み・力・型を引く(評価の記録に添える) */
export async function findReply(config: AnalyticsConfig, userId: string, rid: string): Promise<Pick<BotMessage, 'step' | 'power' | 'kata'> | null> {
  const result = await sbFetch(config, `line_bot_messages?select=step,power,kata&line_user_id=eq.${enc(userId)}&rid=eq.${enc(rid)}&limit=1`);
  return result.ok ? ((result.rows[0] as Pick<BotMessage, 'step' | 'power' | 'kata'> | undefined) ?? null) : null;
}

/** 評価を1件、記録する */
export async function saveFeedback(config: AnalyticsConfig, row: Omit<Partial<BotFeedback>, 'id' | 'ts'> & Pick<BotFeedback, 'line_user_id' | 'scope' | 'rating'>): Promise<boolean> {
  const result = await sbFetch(config, 'line_bot_feedback', { method: 'POST', body: row });
  return result.ok;
}

/** いちばん新しい評価(まだ文がついていないもの)に、理由・感想を書き足す */
export async function addFeedbackReason(config: AnalyticsConfig, userId: string, reason: string): Promise<boolean> {
  const found = await sbFetch(config, `line_bot_feedback?select=id&line_user_id=eq.${enc(userId)}&reason=is.null&order=ts.desc,id.desc&limit=1`);
  const id = found.ok ? (found.rows[0] as { id?: number } | undefined)?.id : undefined;
  if (!id) return false;
  const result = await sbFetch(config, `line_bot_feedback?id=eq.${id}`, { method: 'PATCH', body: { reason } });
  return result.ok;
}

// ── 歯止め(2026年12月24日。docs/content/line-bot.md の「リスクと備え」) ─────────────

/** 利用者の会話の文・AIの記録の行・評価の理由・会話の続きの記録を、すぐに消す(数字は残す)。利用者が「記録を消す」と送ったときと、管理画面から */
export async function eraseUser(config: AnalyticsConfig, userId: string): Promise<boolean> {
  const id = enc(userId);
  // 紹介してよいと選んだ感想は、同意を取り消した印に変える(管理画面の「紹介をやめた方」に出る。載せた分を外すため)
  await cancelVoices(config, userId);
  const a = await sbFetch(config, `line_bot_messages?line_user_id=eq.${id}`, { method: 'PATCH', body: { body: '', meta: null }, headers: { Prefer: 'return=minimal' } });
  const b = await sbFetch(config, `line_bot_feedback?line_user_id=eq.${id}&reason=not.is.null`, { method: 'PATCH', body: { reason: null }, headers: { Prefer: 'return=minimal' } });
  const c = await patchUser(config, userId, { state: null });
  return a.ok && b.ok && c;
}

/**
 * 「すべて消す」: 会話と評価の記録を、行ごと消す(型の名前・回数の内わけ・評価の数字も消える)。2026年12月26日
 * 利用者の行(LINEの番号・同意の記録・始めた日・使った回数・止めた印)は残す。消すと、お試しを何度でも受けられてしまうため。
 * その行も消してほしい、という連絡が来たときは、代表が Supabase の画面で消す(docs/content/line-bot.md §1a-21)
 */
export async function eraseAll(config: AnalyticsConfig, userId: string): Promise<boolean> {
  const id = enc(userId);
  const a = await sbFetch(config, `line_bot_messages?line_user_id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  const b = await sbFetch(config, `line_bot_feedback?line_user_id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  const c = await patchUser(config, userId, { state: null });
  return a.ok && b.ok && c;
}

/** 個別相談への引き継ぎを、やめる(渡した内容を消す。印は、やめた、に変える) */
export async function cancelHandoff(config: AnalyticsConfig, userId: string): Promise<boolean> {
  const result = await sbFetch(config, `line_bot_messages?line_user_id=eq.${enc(userId)}&route=eq.handoff`, {
    method: 'PATCH',
    body: { body: '', route: 'handoff_off' },
    headers: { Prefer: 'return=minimal' },
  });
  return result.ok;
}

/** いちばん新しい、相談の終わりの感想(文が残っているもの) */
export async function latestComment(config: AnalyticsConfig, userId: string): Promise<{ reason: string; rating: 'good' | 'bad' } | null> {
  const result = await sbFetch(config, `line_bot_feedback?select=reason,rating&line_user_id=eq.${enc(userId)}&scope=eq.session&reason=not.is.null&order=ts.desc,id.desc&limit=1`);
  const row = result.ok ? (result.rows[0] as { reason?: string | null; rating?: 'good' | 'bad' } | undefined) : undefined;
  return row?.reason ? { reason: row.reason, rating: row.rating === 'bad' ? 'bad' : 'good' } : null;
}

/**
 * 紹介してよい、と本人が選んだ感想を残す(会話の文とは別の印 route=voice。残す日数を過ぎても消さない)。
 * 同じ文を2回押しても、1つだけ残す
 */
export async function saveVoice(config: AnalyticsConfig, userId: string, comment: { reason: string; rating: 'good' | 'bad' }): Promise<boolean> {
  const had = await sbFetch(config, `line_bot_messages?select=body&line_user_id=eq.${enc(userId)}&route=eq.voice`);
  if (had.ok && (had.rows as { body?: string }[]).some((row) => row.body === comment.reason)) return true;
  return saveMessage(config, { line_user_id: userId, role: 'user', kind: 'system', body: comment.reason, route: 'voice' });
}

/** 感想の紹介を、取り消す(文を消す。印は、取り消した、に変える) */
export async function cancelVoices(config: AnalyticsConfig, userId: string): Promise<boolean> {
  const result = await sbFetch(config, `line_bot_messages?line_user_id=eq.${enc(userId)}&route=eq.voice`, {
    method: 'PATCH',
    body: { body: '', route: 'voice_off' },
    headers: { Prefer: 'return=minimal' },
  });
  return result.ok;
}

/** AIの返事を、全員ぶん止めているか(管理画面のボタン)。20秒は覚えておく。読めないときは、止めていない扱い */
let pausedCache: { at: number; value: boolean } | null = null;
export async function isPaused(config: AnalyticsConfig, now: number = Date.now()): Promise<boolean> {
  if (pausedCache && now - pausedCache.at < 20000) return pausedCache.value;
  const result = await sbFetch(config, 'line_bot_settings?select=value&key=eq.paused&limit=1');
  const value = result.ok && (result.rows[0] as { value?: string } | undefined)?.value === '1';
  pausedCache = { at: now, value };
  return value;
}
export async function setPaused(config: AnalyticsConfig, paused: boolean): Promise<boolean> {
  pausedCache = null;
  const result = await sbFetch(config, 'line_bot_settings?on_conflict=key', {
    method: 'POST',
    body: { key: 'paused', value: paused ? '1' : '0', updated_at: new Date().toISOString() },
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  });
  return result.ok;
}

/** 設定の置き場所(line_bot_settings)に、1つの値を読み書きする。点検の結果のように、利用者の文を含まないものだけを置く */
export async function getSetting(config: AnalyticsConfig, key: string): Promise<string | null> {
  const result = await sbFetch(config, `line_bot_settings?select=value&key=eq.${enc(key)}&limit=1`);
  return result.ok ? ((result.rows[0] as { value?: string } | undefined)?.value ?? null) : null;
}
export async function setSetting(config: AnalyticsConfig, key: string, value: string): Promise<boolean> {
  const result = await sbFetch(config, 'line_bot_settings?on_conflict=key', {
    method: 'POST',
    body: { key, value, updated_at: new Date().toISOString() },
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  });
  return result.ok;
}

export interface TodayUse {
  /** きょう(日本時間)、AIが答えた数と、その上限 */
  ai: number;
  aiMax: number;
  /** きょう、新しく始めた方の数と、その上限 */
  fresh: number;
  freshMax: number;
  /** これまでにお試しを始めた方の数と、合計の上限(先着の人数。上限がなければ null) */
  total: number;
  totalMax: number | null;
}
/** きょうの使われ方。数えられないときは、0 として通す(止めるより、答えるほうを選ぶ。1名ごとの上限は別にある) */
export async function todayUse(config: AnalyticsConfig, now: Date = new Date()): Promise<TodayUse> {
  const from = enc(jstDayStart(now));
  const aiMax = dailyAiMax();
  const freshMax = dailyNewMax();
  const ai = await sbFetch(config, `line_bot_messages?select=id&role=eq.assistant&kind=eq.ai&route=eq.ai&ts=gte.${from}&limit=${aiMax + 1}`);
  const fresh = await sbFetch(config, `line_bot_users?select=line_user_id&trial_started_at=gte.${from}&limit=${freshMax + 1}`);
  const totalMax = trialTotalMax();
  const all = await sbFetch(config, `line_bot_users?select=line_user_id&trial_started_at=not.is.null&limit=${(totalMax ?? 1000) + 1}`);
  return { ai: ai.ok ? ai.rows.length : 0, aiMax, fresh: fresh.ok ? fresh.rows.length : 0, freshMax, total: all.ok ? all.rows.length : 0, totalMax };
}

/**
 * 型の手帳: 受け取った型(名前と、はじめての日)・明日やることを決めた回数・「やってみた」と答えた回数。
 * 型の名前と回数は、会話の文ではないので、14日を過ぎても残る
 */
export async function loadNotebook(config: AnalyticsConfig, userId: string): Promise<{ katas: { name: string; date: string; power: number | null }[]; decided: number; did: number }> {
  const id = enc(userId);
  const got = await sbFetch(config, `line_bot_messages?select=ts,kata,step,power,route&line_user_id=eq.${id}&role=eq.assistant&route=in.(ai,did)&order=ts.asc,id.asc`);
  const rows = got.ok ? (got.rows as { ts: string; kata: string | null; step: number | null; power: number | null; route: string | null }[]) : [];
  const seen = new Map<string, string>();
  // 型がどの力にあたるか(AIが残した番号。はじめに1〜5が付いたものを使う)
  const powers = new Map<string, number>();
  let decided = 0;
  let did = 0;
  for (const r of rows) {
    if (r.route === 'did') did += 1;
    if (r.route !== 'ai') continue;
    if (r.step === 4) decided += 1;
    const name = (r.kata ?? '').trim();
    if (name && !seen.has(name)) seen.set(name, jpDate(new Date(r.ts)));
    if (name && r.power && r.power >= 1 && r.power <= 5 && !powers.has(name)) powers.set(name, r.power);
  }
  return { katas: [...seen].map(([name, date]) => ({ name, date, power: powers.get(name) ?? null })), decided, did };
}
