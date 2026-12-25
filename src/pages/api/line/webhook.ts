import { maskPrivate } from '../../../lib/linebot/mask';
import { randomBytes } from 'node:crypto';
import type { APIRoute } from 'astro';
import { readAnalyticsConfig, type AnalyticsConfig } from '../../../lib/analytics/db';
import { askAi, settingLabel, type Turn } from '../../../lib/linebot/ai';
import { readLineConfig, sendMany, sendText, showLoading, verifySignature, type LineConfig, type LineEvent } from '../../../lib/linebot/line';
import {
  BLOCKED,
  BUSY_TODAY,
  CONSENT_GUIDE,
  TERMS_SHORT,
  handoffDone,
  handoffLines,
  VOICE_NONE,
  CONSENT_REMIND,
  ERASED,
  ERASE_ALL_WORD,
  ERASE_WORD,
  erasedAll,
  LEFT_WORDS,
  NEW_CLOSED,
  NEW_FULL,
  PAUSED,
  CRISIS,
  RATED_BAD,
  RATED_GOOD,
  STOPPED,
  STOP_WORD,
  TERMS,
  TERMS_UPDATED,
  TERMS_VERSION,
  FEATURES,
  COMMANDS,
  notebookText,
  resolveAlias,
  endSoonNote,
  consentThanks,
  isConsentWord,
  normalizeWord,
  parseRateData,
  rateButtons,
  shareNote,
  type Outgoing,
  FREE_NOTE,
  trialRecapCard,
} from '../../../lib/linebot/lineMessages';
import { LINKS } from '../../../lib/linebot/persona';
import { startNudgeTimer } from '../../../lib/linebot/nudge';
import { detectCrisis, finishTurn, newState, planTurn, quickFor, type SessionState } from '../../../lib/linebot/session';
import {
  addFeedbackReason,
  cancelHandoff,
  cancelVoices,
  latestComment,
  saveVoice,
  countOne,
  eraseAll,
  eraseUser,
  findReply,
  firstSeen,
  getOrCreateUser,
  isPaused,
  patchUser,
  purgeOld,
  recentTurns,
  remaining,
  saveFeedback,
  saveMessage,
  todayUse,
  jpDate,
  loadNotebook,
  userCode,
  type BotUser,
} from '../../../lib/linebot/store';
import { AI_DECLINED, AI_ERROR, leftLine, leftNote, leftStatus, paidOver, paidUsed, trialOver } from '../../../lib/linebot/texts';

// LINEのAIチャットの受け口(テスト中・2026年12月24日)。考え方: docs/content/line-bot.md
// 流れ: 署名を確かめる → すぐ 200 を返す → 裏で、同意 → 決まった文か、AIか(session.ts)→ 回数 → 返信
// 設定(LINE_BOT_CHANNEL_SECRET・LINE_BOT_ACCESS_TOKEN・ANTHROPIC_API_KEY・Supabase)がそろうまで、何もしない
// 回数に数えるのは、AIが答えた1通だけ。同意・ボタンの決まった文・評価・お受けできない相談の注意の文は、数えない

export const prerender = false;

// 同じ方の文は、1通ずつ順番に片づける(回数の数えまちがいと、会話の前後を防ぐ)
const queues = new Map<string, Promise<void>>();
function inOrder(userId: string, job: () => Promise<void>): void {
  const next = (queues.get(userId) ?? Promise.resolve()).then(job).catch(() => undefined);
  queues.set(userId, next);
  void next.then(() => {
    if (queues.get(userId) === next) queues.delete(userId);
  });
}

type Target = { replyToken?: string; userId: string };

const send = (line: LineConfig, target: Target, out: Outgoing): Promise<'reply' | 'push' | 'failed'> =>
  out.card ? sendMany(line, target, [{ text: out.text, buttons: out.quickReplies, card: out.card }]) : sendText(line, target, out.text, out.quickReplies);

/** いくつかの文を、1回の返信で続けて送る(2通目からが「こちらから送る」形にならないように) */
const sendAll = (line: LineConfig, target: Target, outs: Outgoing[]): Promise<'reply' | 'push' | 'failed'> =>
  sendMany(line, target, outs.map((o) => ({ text: o.text, buttons: o.quickReplies, card: o.card })));

/** いまの版の文に、同意しているか */
const consented = (user: BotUser): boolean => Boolean(user.consent_at) && user.consent_ver === TERMS_VERSION;

const loadState = (user: BotUser): SessionState => ({ ...newState(), ...(user.state ?? {}) });
const saveState = (db: AnalyticsConfig, userId: string, state: SessionState): Promise<boolean> =>
  patchUser(db, userId, { state, state_at: new Date().toISOString() });

/** 返事ごとの評価のボタンが押されたとき(AIには渡さない。回数にも数えない) */
async function handleRating(line: LineConfig, db: AnalyticsConfig, target: Target, user: BotUser, data: string): Promise<void> {
  const parsed = parseRateData(data);
  if (!parsed) return;
  const reply = await findReply(db, user.line_user_id, parsed.rid);
  await saveFeedback(db, {
    line_user_id: user.line_user_id,
    scope: 'reply',
    rid: parsed.rid,
    rating: parsed.rating,
    step: reply?.step ?? null,
    power: reply?.power ?? null,
    kata: reply?.kata ?? null,
  });
  const state = loadState(user);
  if (parsed.rating === 'bad') {
    await saveState(db, user.line_user_id, { ...state, awaitingReason: true });
    await send(line, target, RATED_BAD);
    return;
  }
  // 押すとボタンが消えるので、歩みに合ったボタンを、もう一度つける
  const buttons = quickFor(state.step);
  await send(line, target, buttons.length ? { ...RATED_GOOD, quickReplies: buttons } : RATED_GOOD);
}

async function handle(line: LineConfig, db: AnalyticsConfig, event: LineEvent): Promise<void> {
  const userId = event.source?.userId;
  // 1対1のトークの、利用者からの知らせだけを扱う
  if (event.source?.type !== 'user' || !userId || event.mode === 'standby') return;
  if (event.type !== 'message' && event.type !== 'follow' && event.type !== 'postback') return;
  if (event.webhookEventId && !(await firstSeen(db, event.webhookEventId))) return;
  const target: Target = { replyToken: event.replyToken, userId };
  void purgeOld(db);

  const user = await getOrCreateUser(db, userId);
  if (!user) {
    await sendText(line, target, AI_ERROR);
    return;
  }

  // 友だちに追加されたとき: 同意がまだの方に、ご利用の前の案内を返す
  if (event.type === 'follow') {
    if (!consented(user)) await sendAll(line, target, CONSENT_GUIDE);
    return;
  }

  const isText = event.type === 'message' && event.message?.type === 'text' && typeof event.message.text === 'string';
  // メールアドレスと電話番号は、記録する前・AIに渡す前に伏せる(禁止事項)
  const text = isText ? resolveAlias(maskPrivate((event.message?.text ?? '').trim())) : '';
  const word = normalizeWord(text);

  // 命に関わる言葉は、同意の前でも、利用を止めている方でも、先に受ける
  if (isText && (!consented(user) || user.blocked_at) && detectCrisis(text)) {
    await send(line, target, CRISIS);
    return;
  }
  // 代表が、この方の利用を止めているとき(禁止事項にあたる利用など)
  if (user.blocked_at) {
    await send(line, target, BLOCKED);
    return;
  }
  // 「記録を消す」: 同意の前でも、止めたあとでも、受ける
  if (isText && word === normalizeWord(ERASE_ALL_WORD)) {
    // 「すべて消す」: 会話と評価の記録を、行ごと消す。消したあとに、消したことの印も残さない
    await eraseAll(db, userId);
    await send(line, target, erasedAll(userCode(userId)));
    return;
  }
  if (isText && word === normalizeWord(ERASE_WORD)) {
    await eraseUser(db, userId);
    await saveMessage(db, { line_user_id: userId, role: 'user', kind: 'system', body: '', route: 'erase' });
    await send(line, target, ERASED);
    return;
  }

  // 同意がまだなら、AIは答えない。何が届いても、ご利用の前の案内を返す(文の版が変わったときも、もう一度聞く)
  if (!consented(user)) {
    if (isText && isConsentWord(text)) {
      // 新しく始める方には、歯止めがある(AIを止めているあいだ・その日の人数の上限)
      if (!user.trial_started_at) {
        const use = await todayUse(db);
        // 先着の人数に届いたあとは、新しい方を受け付けない
        if (use.totalMax !== null && use.total >= use.totalMax) {
          await send(line, target, NEW_FULL);
          return;
        }
        if ((await isPaused(db)) || use.fresh >= use.freshMax) {
          await send(line, target, NEW_CLOSED);
          return;
        }
      }
      const nowIso = new Date().toISOString();
      // お試しの期間は、最初に同意したときから数える(止めて、また始めても、延びない)
      await patchUser(db, userId, { consent_at: nowIso, consent_ver: TERMS_VERSION, ...(user.trial_started_at ? {} : { trial_started_at: nowIso }) });
      await saveMessage(db, { line_user_id: userId, role: 'user', kind: 'system', body: '', route: `consent_v${TERMS_VERSION}` });
// いつまで・あと何通かを、日付で伝える。あいさつ(maido!)は、最初の案内で言ったので、ここでは言わない
      const now = remaining({ ...user, consent_at: nowIso, trial_started_at: user.trial_started_at ?? nowIso });
      await saveState(db, userId, { ...loadState(user), maidoSaid: false });
      await send(line, target, consentThanks(now.until ? jpDate(now.until) : '', now.left));
    } else if (user.consent_ver && user.consent_ver !== TERMS_VERSION) {
      // お願いの文が新しくなった: ひとこと添えて、全文をもう一度
      await sendAll(line, target, [TERMS_UPDATED, TERMS_SHORT]);
    } else if (isText && [COMMANDS.notice, '注意'].map(normalizeWord).includes(word)) {
      await send(line, target, TERMS);
    } else if (Date.now() - new Date(user.created_at).getTime() > 60000) {
      // 2回目よりあと: 長い文をくり返さず、短く案内する
      await send(line, target, CONSENT_REMIND);
    } else {
      await sendAll(line, target, CONSENT_GUIDE);
    }
    return;
  }
  if (isText && word === normalizeWord(STOP_WORD)) {
    await patchUser(db, userId, { consent_at: null });
    await send(line, target, STOPPED);
    return;
  }
  if (event.type === 'postback') {
    await handleRating(line, db, target, user, event.postback?.data ?? '');
    return;
  }

  // 「残り」: あと何通使えるかを返す(回数に数えない)
  if (isText && LEFT_WORDS.map(normalizeWord).includes(word)) {
    const q = remaining(user);
    if (q.state === 'ok') {
      await sendText(line, target, leftStatus(q));
      return;
    }
  }

  // 型の手帳: 受け取った型と、決めた回数を返す(回数に数えない)
  if (isText && text.trim() === COMMANDS.notebook) {
    const book = await loadNotebook(db, userId);
    await send(line, target, notebookText({ ...book, action: loadState(user).lastAction ?? null }));
    return;
  }
  // 「やってみました」: 回数を数えるための印を残す(答えそのものは、このあとAIが受ける)
  if (isText && text.trim() === COMMANDS.did) {
    await saveMessage(db, { line_user_id: userId, role: 'assistant', kind: 'system', body: '', route: 'did' });
  }

  // 決まった文で返すか、AIに渡すかを決める(命に関わる言葉は、回数が残っていなくても、先に受ける)
  const quotaNow = remaining(user);
  const leftInfo = { leftLine: quotaNow.state === 'ok' ? leftLine(quotaNow) : '' };
  const plan = planTurn(loadState(user), isText ? { type: 'text', text } : { type: 'other' }, leftInfo);
  if (plan.kind === 'fixed') {
    const { log } = plan;
    // 役に立った、と答えてくれた方に、1回だけ、紹介のリンクを添える(LINE_BOT_SHARE_URL が入っているときだけ。社外に出すまでは入れない)
    const shareUrl = process.env.LINE_BOT_SHARE_URL?.trim() ?? '';
    const share = log.route === 'feedback_good' && shareUrl !== '' && !plan.state.shareShown;
    await saveState(db, userId, share ? { ...plan.state, shareShown: true } : plan.state);
    if (log.route === 'feedback_good' || log.route === 'feedback_bad') {
      await saveFeedback(db, {
        line_user_id: userId,
        scope: 'session',
        rating: log.route === 'feedback_good' ? 'good' : 'bad',
        step: log.step ?? null,
        power: log.power ?? null,
        kata: log.kata ?? null,
      });
    } else if (log.route === 'feedback_reason' && log.reason) {
      await addFeedbackReason(db, userId, log.reason);
    }
    const outs = plan.messages;
    if (log.route === 'handoff') {
      // 個別相談への引き継ぎ: 本人が押したときだけ。前の印は消して、いまの書きとめを1つ残す(管理画面で、番号と並べて読む)
      const lines = handoffLines(plan.state);
      await cancelHandoff(db, userId);
      await saveMessage(db, { line_user_id: userId, role: 'user', kind: 'system', body: lines.join('\n') || '(まだ、相談の記録がありません)', route: 'handoff' });
      await sendAll(line, target, [handoffDone(userCode(userId), LINKS.consultBook, lines)]);
      return;
    }
    if (log.route === 'handoff_off') {
      await cancelHandoff(db, userId);
      await sendAll(line, target, outs);
      return;
    }
    if (log.route === 'voice_ok') {
      // 感想の紹介: 本人が押したときだけ。いちばん新しい感想の文を、紹介してよいものとして残す
      const comment = await latestComment(db, userId);
      const kept = comment ? await saveVoice(db, userId, comment) : false;
      await sendAll(line, target, kept ? outs : [VOICE_NONE]);
      return;
    }
    if (log.route === 'voice_off') {
      await cancelVoices(db, userId);
      await sendAll(line, target, outs);
      return;
    }
    if (log.route === 'starter') {
      // はじめのボタンと、決まった聞き返し: 会話として残す(次の回に、AIが読む)。AIは呼んでいないので、原価も回数もない
      await saveMessage(db, { line_user_id: userId, role: 'user', kind: 'ai', body: text, route: 'starter' });
      await saveMessage(db, { line_user_id: userId, role: 'assistant', kind: 'ai', body: plan.messages.map((m) => m.text).join('\n'), route: 'starter', step: log.step ?? null });
    } else {
      await saveMessage(db, { line_user_id: userId, role: 'assistant', kind: 'system', body: '', route: log.route, step: log.step ?? null });
    }
    await sendAll(line, target, share ? [...outs, shareNote(shareUrl)] : outs);
    return;
  }

  const quota = remaining(user);
  if (quota.state !== 'ok') {
    const code = userCode(userId);
    if (quota.state === 'trial_over') {
      // お試しの終わり: はじめの1回だけ、まとめの札(受け取った型・決めたこと・やってみた)を先に出す。そのあとに、続け方の文
      const st = loadState(user);
      const book = st.recapShown ? null : await loadNotebook(db, userId);
      if (book && (book.katas.length > 0 || book.decided > 0)) {
        const card = trialRecapCard({ ...book, action: st.lastAction ?? null }, LINKS.consultBook);
        const sent = await sendMany(line, target, [{ text: trialOver(code), card }]);
        if (sent !== 'failed') await saveState(db, userId, { ...st, recapShown: true });
        return;
      }
      await sendText(line, target, trialOver(code, st));
      return;
    }
    await sendText(line, target, quota.state === 'paid_over' ? paidOver(code) : paidUsed(code, quota.until));
    return;
  }

  // ここから先は、AIが答える(20秒ほどかかる)。届いたことが分かるように、「入力中」の印を、いちばん先に出す。
  // このあとの歯止めで決まった文を返すときは、その文が届いた時点で、印は消える(LINEの決まり)
  void showLoading(line, userId);

  // 歯止め: 代表が止めているあいだと、その日の上限に届いたあとは、AIを呼ばない(回数にも数えない)
  if (await isPaused(db)) {
    await send(line, target, PAUSED);
    return;
  }
  const use = await todayUse(db);
  if (use.ai >= use.aiMax) {
    await saveMessage(db, { line_user_id: userId, role: 'assistant', kind: 'system', body: '', route: 'daily_cap' });
    await send(line, target, BUSY_TODAY);
    return;
  }

  // 前の返事には、AIが書いた記録の行を戻して渡す(行の形を、AIが忘れないように)
  const history: Turn[] = (await recentTurns(db, userId)).map((row) => ({
    role: row.role,
    body: row.role === 'assistant' && row.meta ? `${row.body}\n${row.meta}` : row.body,
  }));
  const reply = await askAi(history, plan.userContent);
  if (!reply.ok) {
    await sendText(line, target, reply.text || reply.outTok > 0 ? AI_DECLINED : AI_ERROR);
    return;
  }
  // 相談の終わりに添える残りは、この1通を数えたあとの数
  // 回数に数えない返事(聞き直しの最初の1回・今日の1問の出題)は、残りを減らさない
  const free = plan.free === true;
  const leftAfter = quota.left - (free ? 0 : 1);
  const done = finishTurn(plan.state, reply.text, { leftLine: leftLine({ ...quota, left: leftAfter }) });
  // AIへの指示の文の目印が、返事に混ざっていたら、送らない(指示の文を外に出さない)
  const leaked = /【決まった文|【つづきのメモ|プログラムからの記録|終わった相談の記録/.test(done.message.text);
  if (done.log.route === 'error' || leaked) {
    await sendText(line, target, AI_ERROR);
    return;
  }

  const rid = randomBytes(9).toString('base64url');
  const step = done.log.step;
  // お受けできない相談(9)と、記録の行が読めなかった返事には、評価のボタンをつけない
  // 明日やることが決まった返事(4)は、相談の終わりの評価のボタンを出すので、返事ごとの評価のボタンは重ねない
  const buttons = step === undefined || step === 9 ? [] : step === 4 ? (done.message.quickReplies ?? []) : [...(done.message.quickReplies ?? []), ...(FEATURES.replyRating ? rateButtons(rid) : [])];
  // お試しの終わりまで24時間を切ったら、1回だけ知らせる(通数が残っているのに、急に使えなくなった、とならないように)
  const msLeft = quota.plan === 'free' && quota.until ? quota.until.getTime() - Date.now() : Infinity;
  const endSoon = msLeft < 86400000 && !done.state.endSoonShown && quota.until !== null;
  const untilLabel = quota.until ? `${jpDate(quota.until)}の${new Date(quota.until.getTime() + 9 * 3600000).getUTCHours()}時` : '';
  if (endSoon) done.state.endSoonShown = true;
  const tail = (step === 4 ? '' : free ? FREE_NOTE : leftNote(leftAfter, quota.plan)) + (endSoon ? endSoonNote(untilLabel) : '');
  // 明日やることが決まった返事は、札 → 締めの文 → 評価の札、の順に送る(記録に残す文は、これまでと同じ)
  const sent = done.parts
    ? await sendAll(line, target, done.parts.map((p, i, all) => (i === all.length - 1 ? { ...p, text: p.text + tail } : p)))
    : await send(line, target, { text: done.message.text + tail, quickReplies: buttons, card: done.message.card });
  if (sent === 'failed') return;

  if (!free) await countOne(db, user);
  await saveState(db, userId, done.state);
  await saveMessage(db, { line_user_id: userId, role: 'user', kind: 'ai', body: text });
  await saveMessage(db, {
    line_user_id: userId,
    role: 'assistant',
    kind: 'ai',
    body: done.message.text,
    // 答えた種類|考える深さ|資料を覚えておく時間(設定ごとに、原価と満足度を比べるため)
    model: `${reply.model}|${settingLabel().split('|').slice(1).join('|')}`,
    in_tok: reply.inTok,
    cache_read_tok: reply.cacheReadTok,
    cache_write_tok: reply.cacheWriteTok,
    out_tok: reply.outTok,
    cost_usd: reply.costUsd,
    ms: reply.ms,
    rid,
    route: 'ai',
    step: step ?? null,
    power: done.log.power ?? null,
    kata: done.log.kata ?? null,
    issues: done.log.issues?.length ? done.log.issues.join(',') : null,
    meta: reply.text.match(/^[ \t]*@@.*$/gm)?.pop()?.trim() ?? null,
  });
}

export const POST: APIRoute = async ({ request }) => {
  const line = readLineConfig();
  const db = readAnalyticsConfig();
  if (!line || !db || !process.env.ANTHROPIC_API_KEY) {
    return new Response(JSON.stringify({ error: 'not configured' }), { status: 503 });
  }
  startNudgeTimer();
  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get('x-line-signature'), line.secret)) {
    return new Response(JSON.stringify({ error: 'bad signature' }), { status: 401 });
  }
  let events: LineEvent[] = [];
  try {
    const parsed = JSON.parse(raw) as { events?: LineEvent[] };
    events = Array.isArray(parsed.events) ? parsed.events : [];
  } catch {
    return new Response(JSON.stringify({ error: 'bad json' }), { status: 400 });
  }
  // LINEには先に 200 を返し、答えは裏で作る(公式のすすめ)
  for (const event of events) {
    const key = event.source?.userId ?? 'unknown';
    inOrder(key, () => handle(line, db, event));
  }
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
