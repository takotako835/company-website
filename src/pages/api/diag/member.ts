import type { APIRoute } from 'astro';
import { sbFetch } from '../../../lib/analytics/db';
import {
  db,
  ipOf,
  json,
  limited,
  memberByCode,
  normalizeCode,
  preflight,
  readJson,
  rows,
  str,
  type FollowupRow,
  type MemberRow,
  type ResultRow,
} from '../../../lib/diag/server';

/*
 * 受講する方の測定ページ(/m/)が使う。2026年12月12日
 *   action: 'open'   … 番号を確かめて、これまでの測定の記録を返す(呼び名・メモは返さない)
 *   action: 'follow' … 修了後の変化の答えを残す
 */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);

/** 修了後の変化を聞く問い(文と値は src/lib/lp/diagAttrs.ts) */
const FOLLOW_KEYS = ['ask', 'scope', 'use'] as const;
const FOLLOW_VALUES = ['up', 'same', 'down', 'unknown'];
const FOLLOW_AFTER_DAYS = 75;

function followDue(member: MemberRow, followups: FollowupRow[]): { due: boolean; months: number } {
  if (!member.ended_on) return { due: false, months: 0 };
  const days = Math.floor((Date.now() - new Date(`${member.ended_on}T00:00:00Z`).getTime()) / 86400000);
  if (days < FOLLOW_AFTER_DAYS) return { due: false, months: 0 };
  const last = followups.map((row) => new Date(row.ts).getTime()).sort((a, b) => b - a)[0];
  if (last && Date.now() - last < FOLLOW_AFTER_DAYS * 86400000) return { due: false, months: 0 };
  return { due: true, months: Math.max(3, Math.round(days / 30)) };
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const config = db();
  if (!config) return json(request, { ok: false, reason: 'off' }, 503);
  // 番号の総当たりを防ぐ
  if (limited(`m|${ipOf(request, clientAddress)}`, 12)) return json(request, { ok: false, reason: 'busy' }, 429);
  const body = await readJson(request, 3000);
  const code = body ? normalizeCode(body.code) : '';
  if (!body || !code) return json(request, { ok: false, reason: 'code' }, 400);
  const member = await memberByCode(config, code);
  if (!member) return json(request, { ok: false, reason: 'code' }, 404);

  const followups = await rows<FollowupRow>(config, `diag_followups?select=*&member_id=eq.${member.id}`);

  if (body.action === 'follow') {
    const due = followDue(member, followups);
    if (!due.due) return json(request, { ok: false, reason: 'not-due' }, 400);
    const given = (body.answers ?? {}) as Record<string, unknown>;
    const answers: Record<string, string> = {};
    for (const key of FOLLOW_KEYS) {
      const value = given[key];
      if (typeof value !== 'string' || !FOLLOW_VALUES.includes(value)) return json(request, { ok: false, reason: 'answers' }, 400);
      answers[key] = value;
    }
    const saved = await sbFetch(config, 'diag_followups', {
      method: 'POST',
      body: { member_id: member.id, months: due.months, answers, comment: str(body.comment, 600) },
    });
    return json(request, { ok: saved.ok }, saved.ok ? 200 : 503);
  }

  const results = await rows<ResultRow>(
    config,
    `diag_results?select=ts,phase,total,s_goal,s_analysis,s_strategy,s_solve,s_comm&member_id=eq.${member.id}&form=eq.long&order=ts.asc`,
  );
  return json(request, {
    ok: true,
    history: results.map((row) => ({
      ts: row.ts,
      phase: row.phase,
      total: row.total,
      scores: [row.s_goal, row.s_analysis, row.s_strategy, row.s_solve, row.s_comm],
    })),
    follow: followDue(member, followups),
  });
};
