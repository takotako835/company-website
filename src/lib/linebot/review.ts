/**
 * 読んでおきたい相談を、選び出す(管理画面)。2026年12月25日
 *
 * なぜ要るか: 満足度を上げるいちばん確かな材料は、合わなかった相談そのもの。評価の数だけでは、直しどころが分からない。
 *   会話の記録を「1回の相談」ごとにまとめ、次のものを上に出す。
 *     - 終わりの評価、または返事ごとの評価が「いまひとつ」
 *     - 途中で止まった(型を受け取ったあと、返事がない、など)
 *     - 明日やることを決めずに、終えた
 *     - 送る前の点検で、気になる点があった
 *
 * ここは、記録を並べ替えるだけ(置き場所にも、AIにも、触れない)。
 */
import type { BotFeedback, BotMessage } from './store';

export interface Consultation {
  userId: string;
  startTs: string;
  endTs: string;
  /** この相談の、AIとのやりとり(古い順) */
  rows: BotMessage[];
  /** いちばん進んだ歩み(1〜4)。お受けできない相談(9)・記録なしは、数えない */
  reached: number;
  /** 最後のAIの返事の、歩み */
  lastStep: number | null;
  kata: string | null;
  /** 明日やることが決まった */
  decided: boolean;
  /** 利用者が「相談を終える」「相談を始める」で区切った */
  endedByUser: boolean;
  /** 返事ごとの「いまひとつ」 */
  badReplies: BotFeedback[];
  /** 終わりの評価(あれば) */
  session: BotFeedback | null;
  /** 送る前の点検で、気になる点があった返事の数 */
  flagged: number;
}

const CLOSING_ROUTES = new Set(['end', 'new_scene']);

/** 会話の記録を、利用者ごと・相談ごとにまとめる(古い順) */
export function buildConsultations(messages: BotMessage[], feedback: BotFeedback[]): Consultation[] {
  const sorted = [...messages].sort((a, b) => (a.ts === b.ts ? a.id - b.id : a.ts < b.ts ? -1 : 1));
  const open = new Map<string, Consultation>();
  const all: Consultation[] = [];

  for (const row of sorted) {
    const current = open.get(row.line_user_id);
    if (row.kind !== 'ai') {
      // 利用者が区切った(「相談を終える」「相談を始める」)
      if (current && row.route && CLOSING_ROUTES.has(row.route)) {
        current.endedByUser = true;
        open.delete(row.line_user_id);
      }
      continue;
    }
    let c = current;
    if (!c) {
      c = { userId: row.line_user_id, startTs: row.ts, endTs: row.ts, rows: [], reached: 0, lastStep: null, kata: null, decided: false, endedByUser: false, badReplies: [], session: null, flagged: 0 };
      open.set(row.line_user_id, c);
      all.push(c);
    }
    c.rows.push(row);
    c.endTs = row.ts;
    if (row.role !== 'assistant') continue;
    if (row.step !== null) {
      c.lastStep = row.step;
      if (row.step >= 1 && row.step <= 4) c.reached = Math.max(c.reached, row.step);
    }
    if (row.kata) c.kata = row.kata;
    if (row.issues) c.flagged += 1;
    // 明日やることが決まったら、相談はそこで終わり。次の文からは、新しい相談
    if (row.step === 4 && row.route === 'ai') {
      c.decided = true;
      open.delete(row.line_user_id);
    }
  }

  // 評価をつなぐ。返事ごとは、返事の番号で。終わりの評価は、その時刻より前に始まった、いちばん新しい相談へ
  const byRid = new Map<string, Consultation>();
  for (const c of all) for (const row of c.rows) if (row.rid) byRid.set(row.rid, c);
  const lastReplyFb = new Map<string, BotFeedback>();
  for (const f of feedback) if (f.scope === 'reply' && f.rid) lastReplyFb.set(f.rid, f); // 2回押した方は、あとの1回
  for (const f of lastReplyFb.values()) if (f.rating === 'bad') byRid.get(f.rid ?? '')?.badReplies.push(f);
  for (const f of feedback) {
    if (f.scope !== 'session') continue;
    let target: Consultation | null = null;
    for (const c of all) if (c.userId === f.line_user_id && c.startTs <= f.ts) target = c;
    if (target) target.session = f;
  }
  return all;
}

export interface ReviewItem {
  c: Consultation;
  /** なぜ、読んでおきたいか */
  why: string[];
}

const STEP_AFTER: Record<number, string> = { 1: '場面を聞いたあと', 2: '型を受け取ったあと', 3: '書いた文を見てもらったあと' };

/** 読んでおきたい相談(新しい順)。止まったかどうかは、最後の返事から stallHours 時間たっているかで見る */
export function reviewQueue(list: Consultation[], now: number = Date.now(), stallHours = 6): ReviewItem[] {
  const items: ReviewItem[] = [];
  for (const c of list) {
    const why: string[] = [];
    if (c.session?.rating === 'bad') why.push('終わりの評価が「いまひとつ」');
    if (c.badReplies.length) why.push(`返事に「いまひとつ」(${c.badReplies.length}件)`);
    const last = c.rows[c.rows.length - 1];
    const waiting = last?.role === 'assistant' && c.lastStep !== null && c.lastStep >= 1 && c.lastStep <= 3;
    if (!c.decided && waiting) {
      const where = STEP_AFTER[c.lastStep ?? 0] ?? '';
      if (c.endedByUser) why.push(`明日やることを決めずに、終えた(${where})`);
      else if (now - new Date(c.endTs).getTime() > stallHours * 3600000) why.push(`途中で止まった(${where}、返事がない)`);
    }
    if (c.flagged) why.push(`送る前の点検で、気になる点があった返事(${c.flagged}件)`);
    if (why.length) items.push({ c, why });
  }
  return items.sort((a, b) => (a.c.endTs < b.c.endTs ? 1 : -1));
}
