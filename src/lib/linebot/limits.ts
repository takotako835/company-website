/**
 * LINEのAIチャットの、日数と通数の決まり(ほかのファイルを読みこまない。試しやすくするため)。
 * お試し: 始めてから1週間・40通まで(1回きり。2026年12月24日 夕方 代表が決定: 登録者の先着20名・原価15,000円ほどの試し。はじめは3日間・10通だった)。有料: 払ってから1か月・30通まで。
 * 2026年12月24日 代表が決定。変えるときは docs/content/line-bot.md と、資料(scripts/service-deck/linebot_*.py)も直す
 */
// 2026年12月24日 夕方 代表が決定: 登録者から先着で募る試しでは、利用の期間を1週間にする(はじめは3日間だった)
export const TRIAL_DAYS = 7;
export const FREE_LIMIT = 40;
export const PAID_LIMIT = 30;
/** 会話の文を残す日数(2026年12月24日 代表が決定)。過ぎたら文だけを消し、通数・原価・評価の数字は残す */
export const KEEP_DAYS = 14;

/**
 * 1日の上限(原価が、思わぬ大きさにならないための歯止め。2026年12月24日)。日本時間の0時で数え直す。
 * - AIが答える数(全員の合計): 既定 200通(先着20名・1人40通の試しの数。平均は1日約115通。1通16円なら、1日で約3,200円まで)。Render の LINE_BOT_DAILY_MAX で変えられる
 * - 新しく始める方の数: 既定 21名(先着20名と代表。全員が同じ日に始めても、止まらないように。友だち追加のリンクが広がったときの歯止め)。LINE_BOT_DAILY_NEW で変えられる
 */
const envInt = (name: string, fallback: number): number => {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
export const dailyAiMax = (): number => envInt('LINE_BOT_DAILY_MAX', 200);
export const dailyNewMax = (): number => envInt('LINE_BOT_DAILY_NEW', 21);
/**
 * お試しを始められる方の、合計の上限(先着の人数)。既定は 21名(先着20名と、代表ご自身)。
 * 変えるときは、Render の LINE_BOT_TRIAL_TOTAL に数字を入れる。0 を入れると、合計の上限をなくす(1日の上限だけになる)
 */
export const trialTotalMax = (): number | null => {
  const n = envInt('LINE_BOT_TRIAL_TOTAL', 21);
  return n > 0 ? n : null;
};
/** 日本時間の、きょうの0時(ISO) */
export function jstDayStart(now: Date = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 3600000);
  return new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()) - 9 * 3600000).toISOString();
}

/** 日本時間の「◯月◯日」 */
export function jpDate(date: Date): string {
  const jst = new Date(date.getTime() + 9 * 3600000);
  return `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日`;
}
