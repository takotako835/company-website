/**
 * 次の日の声かけ(2026年12月24日 夜)。
 * 「明日、声をかけてほしい」を押した方のうち、日が変わった方に、決めたことを添えて1通送る。
 * こちらから送る文(push)なので、LINEの月の通数に、1名につき1通と数えられる。
 *
 * 動かし方は2つ:
 *  - 自動: サーバーが動いているあいだ、10分ごとに確かめ、日本時間の8時〜20時のあいだに送る(startNudgeTimer)。
 *    サーバーが入れ替わった直後は、受け口か管理画面に最初の1回が届いたときから動く。
 *  - 手で: 管理画面の「次の日の声かけ」のボタン(自動が動かなかったときの備え)。
 */
import { readAnalyticsConfig, type AnalyticsConfig } from '../analytics/db';
import { readLineConfig, sendText, type LineConfig } from './line';
import { FEATURES, nudge } from './lineMessages';
import { jstDayStart } from './limits';
import { patchUser, remaining, type BotUser } from './store';
import { sbFetch } from '../analytics/db';

/** 声かけを送る相手か(押している・決めたことがある・日が変わった・止めていない・使える残りがある) */
export function nudgeDue(user: BotUser, now: Date = new Date()): boolean {
  const st = user.state;
  return Boolean(
    st?.nudgeOptIn && st.lastAction && st.actionAt && st.actionAt < jstDayStart(now) && !user.blocked_at && user.consent_at && remaining(user, now).state === 'ok',
  );
}

/** 送る相手に、1通ずつ送る。送った数を返す */
export async function sendDueNudges(db: AnalyticsConfig, line: LineConfig, now: Date = new Date()): Promise<number> {
  const got = await sbFetch(db, 'line_bot_users?select=*&state=not.is.null');
  const users = got.ok ? (got.rows as BotUser[]) : [];
  let sent = 0;
  for (const user of users) {
    if (!nudgeDue(user, now) || !user.state?.lastAction) continue;
    // 先に印を下ろす(同じ方に、2回送らないため)。送れなかったときは、印を戻す
    const before = user.state;
    if (!(await patchUser(db, user.line_user_id, { state: { ...before, nudgeOptIn: false, checkPending: false } }))) continue;
    const out = nudge(user.state.lastAction);
    if ((await sendText(line, { userId: user.line_user_id }, out.text, out.quickReplies)) === 'failed') {
      await patchUser(db, user.line_user_id, { state: before });
      continue;
    }
    sent += 1;
  }
  return sent;
}

const TICK_MS = 10 * 60000;

/** 自動の見回りを始める(何回呼んでも、動くのは1つだけ) */
export function startNudgeTimer(): void {
  const g = globalThis as { __lineBotNudgeTimer?: ReturnType<typeof setInterval> };
  if (g.__lineBotNudgeTimer || !FEATURES.nudge) return;
  g.__lineBotNudgeTimer = setInterval(() => {
    const hour = new Date(Date.now() + 9 * 3600000).getUTCHours();
    if (hour < 8 || hour >= 20) return;
    const db = readAnalyticsConfig();
    const line = readLineConfig();
    if (!db || !line) return;
    void sendDueNudges(db, line).catch(() => undefined);
  }, TICK_MS);
  g.__lineBotNudgeTimer.unref?.();
}
