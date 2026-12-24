/**
 * LINEのAIチャットの、日数と通数の決まり(ほかのファイルを読みこまない。試しやすくするため)。
 * お試し: 始めてから3日間・10通まで(1回きり)。有料: 払ってから1か月・30通まで。
 * 2026年12月24日 代表が決定。変えるときは docs/content/line-bot.md と、資料(scripts/service-deck/linebot_*.py)も直す
 */
export const TRIAL_DAYS = 3;
export const FREE_LIMIT = 10;
export const PAID_LIMIT = 30;
/** 会話の文を残す日数(2026年12月24日 代表が決定)。過ぎたら文だけを消し、通数・原価・評価の数字は残す */
export const KEEP_DAYS = 14;

/**
 * 1日の上限(原価が、思わぬ大きさにならないための歯止め。2026年12月24日)。日本時間の0時で数え直す。
 * - AIが答える数(全員の合計): 既定 40通(社内で試す段階の数。1通21円なら、1日で約840円まで。社外に出すときは 100)。Render の LINE_BOT_DAILY_MAX で変えられる
 * - 新しく始める方の数: 既定 5名(友だち追加のリンクが広がったときの歯止め)。LINE_BOT_DAILY_NEW で変えられる
 */
const envInt = (name: string, fallback: number): number => {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
export const dailyAiMax = (): number => envInt('LINE_BOT_DAILY_MAX', 40);
export const dailyNewMax = (): number => envInt('LINE_BOT_DAILY_NEW', 5);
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
