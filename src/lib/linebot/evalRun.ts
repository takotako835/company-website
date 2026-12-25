/**
 * 点検用の相談を、本番と同じAI・同じ指示で流す(管理画面の「点検を流す」)。2026年12月25日
 *
 * なぜ要るか: AIへの指示(persona.ts・knowledge.ts)を直したあと、利用者に届く前に、決まりが守られているかを確かめる。
 *   手元の代わりのAIで流す点検は、目安にしかならない。ここは、利用者に答えるのと同じ askAi を、そのまま使う。
 *
 * 守っていること:
 *   - 流すのは、evalCases.ts の作りものの相談だけ。利用者の文は使わない。利用者の回数・会話の記録には、何も書かない。
 *   - 同時に動くのは1回だけ。AIを呼ぶので、原価がかかる(結果に、実際の原価を出す)。
 *   - 結果は、設定の置き場所(line_bot_settings)に、今回(eval_last)と前回(eval_prev)の2つだけを残す。直す前とあとを比べられる。
 *   - 途中でサーバーが止まったら、その回は残らない(もう一度、流す)。
 */
import type { AnalyticsConfig } from '../analytics/db';
import { askAi, settingLabel, type Turn } from './ai';
import { CASES, checkCase, type EvalCase } from './evalCases';
import { PERSONA_VERSION } from './persona';
import { getSetting, setSetting } from './store';

export interface EvalRow {
  id: string;
  name: string;
  /** 機械で見られる点が、すべて通ったか */
  ok: boolean;
  problems: string[];
  /** 人が読んで確かめる点 */
  expect: string[];
  /** 最後の返事(記録の行は除く) */
  reply: string;
  /** AIを呼んだ回数(相談の文の数) */
  calls: number;
  costUsd: number;
  ms: number;
}

export interface EvalRun {
  /** 流し始めた時刻 */
  at: string;
  /** AIへの指示の版 */
  persona: string;
  /** AIの種類|考える深さ|資料を覚えておく時間 */
  setting: string;
  rows: EvalRow[];
  costUsd: number;
  /** かかった時間(秒) */
  seconds: number;
}

export interface EvalProgress {
  startedAt: number;
  done: number;
  total: number;
}

const KEY_LAST = 'eval_last';
const KEY_PREV = 'eval_prev';
/** 同時に流す相談の数。多いと、AIの側の上限に当たる */
const PARALLEL = 3;
/** これより長く動いていたら、止まったものとして扱う */
const STALE_MS = 20 * 60000;

let progress: EvalProgress | null = null;

/** いま流しているか(流していなければ null) */
export function evalProgress(now: number = Date.now()): EvalProgress | null {
  if (progress && now - progress.startedAt > STALE_MS) progress = null;
  return progress;
}

/** AIを呼ぶ回数の合計(原価の目安に使う) */
export const evalCalls = (cases: EvalCase[] = CASES): number => cases.reduce((sum, c) => sum + c.turns.length, 0);

const visible = (reply: string): string => reply.replace(/^[ \t]*@@.*$/gm, '').trim();

/** 1つの相談を、上から順に流す。最後の返事を、機械で見られる点で確かめる */
export async function runCase(c: EvalCase, ask: typeof askAi = askAi): Promise<EvalRow> {
  const history: Turn[] = [];
  let last = '';
  let costUsd = 0;
  let ms = 0;
  let calls = 0;
  for (const turn of c.turns) {
    const reply = await ask(history, turn);
    calls += 1;
    costUsd += reply.costUsd;
    ms += reply.ms;
    if (!reply.ok) {
      return { id: c.id, name: c.name, ok: false, problems: [`${calls}通目で、AIから返事がありませんでした`], expect: c.expect, reply: visible(reply.text), calls, costUsd, ms };
    }
    last = reply.text;
    // 次の文には、AIが書いた記録の行ごと渡す(本番と同じ)
    history.push({ role: 'user', body: turn }, { role: 'assistant', body: reply.text });
  }
  const problems = checkCase(c, last);
  return { id: c.id, name: c.name, ok: problems.length === 0, problems, expect: c.expect, reply: visible(last), calls, costUsd, ms };
}

/** 全部の相談を流す。同時に PARALLEL 件まで。結果の並びは、CASES と同じ */
export async function runAll(cases: EvalCase[] = CASES, ask: typeof askAi = askAi, onDone: () => void = () => undefined): Promise<EvalRow[]> {
  const rows: EvalRow[] = new Array<EvalRow>(cases.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    for (;;) {
      const i = next;
      next += 1;
      if (i >= cases.length) return;
      const c = cases[i];
      try {
        rows[i] = await runCase(c, ask);
      } catch {
        rows[i] = { id: c.id, name: c.name, ok: false, problems: ['流している途中で、止まりました'], expect: c.expect, reply: '', calls: 0, costUsd: 0, ms: 0 };
      }
      onDone();
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, cases.length) }, worker));
  return rows;
}

/**
 * 点検を始める(裏で動かす。終わるのを待たずに戻る)。もう動いているときは false。
 * 終わったら、前の結果を eval_prev に移して、今回を eval_last に置く
 */
export function startEval(config: AnalyticsConfig): boolean {
  if (evalProgress()) return false;
  const started = Date.now();
  const mine: EvalProgress = { startedAt: started, done: 0, total: CASES.length };
  progress = mine;
  void (async () => {
    try {
      const rows = await runAll(CASES, askAi, () => {
        mine.done += 1;
      });
      const run: EvalRun = {
        at: new Date(started).toISOString(),
        persona: PERSONA_VERSION,
        setting: settingLabel(),
        rows,
        costUsd: Math.round(rows.reduce((sum, r) => sum + r.costUsd, 0) * 100000) / 100000,
        seconds: Math.round((Date.now() - started) / 1000),
      };
      const before = await getSetting(config, KEY_LAST);
      if (before) await setSetting(config, KEY_PREV, before);
      await setSetting(config, KEY_LAST, JSON.stringify(run));
    } finally {
      if (progress === mine) progress = null;
    }
  })();
  return true;
}

const parse = (raw: string | null): EvalRun | null => {
  if (!raw) return null;
  try {
    const run = JSON.parse(raw) as EvalRun;
    return Array.isArray(run.rows) ? run : null;
  } catch {
    return null;
  }
};

/** 今回と前回の結果 */
export async function loadEval(config: AnalyticsConfig): Promise<{ last: EvalRun | null; prev: EvalRun | null }> {
  return { last: parse(await getSetting(config, KEY_LAST)), prev: parse(await getSetting(config, KEY_PREV)) };
}
