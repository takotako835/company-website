/**
 * 診断の結果を、CSV で出す(管理画面の中。2026年12月22日)。
 * 1回の測定で1行。お名前・連絡先は、もともと集めていない。
 * 受講する方の番号と、会社・部署の番号は、出さない(少ない人数だと、誰の答えかが分かってしまうため)
 * テストらしい回答(20秒未満・経路が test)も、行は出す。最後の列に印を付ける(2027年1月3日)
 */
import type { APIRoute } from 'astro';
import { isAuthenticated } from '../../../lib/analytics/auth';
import { SKILL_KEYS, SKILL_NAMES, dateStr, db, jobName, rows, yearsName, type ResultRow } from '../../../lib/diag/server';
import { inPeriod, jstDateTime, testReason, weakestOf, weakestTied } from '../../../lib/diag/stats';

export const prerender = false;

const SOURCES: Record<string, string> = { yoyuu: '筋トレ版', suhada: '美容版', houjin: '法人向け', member: '受講する方(20問)' };
const WHO: Record<string, string> = { self: '経営者が、自分を測った', other: '相手を測った', me: '管理職・社員が、自分を測った' };
const INDS: Record<string, string> = { common: '選ばない', maker: '製造・建設', shop: '小売・飲食', service: 'サービス・士業・医療介護', it: 'IT・Web' };
const PHASES: Record<string, string> = { start: '開始時', mid: '途中', end: '修了時' };

/** 表計算ソフトで開いたときに、式として動かないようにする */
const cell = (value: string | number | null | undefined): string => {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text) && typeof value !== 'number') text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const GET: APIRoute = async ({ request, url }) => {
  if (!isAuthenticated(request.headers.get('cookie'))) return new Response(null, { status: 302, headers: { Location: '/admin/' } });
  const config = db();
  if (!config) return new Response('Supabase が未設定です。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

  const from = dateStr(url.searchParams.get('from'));
  const to = dateStr(url.searchParams.get('to'));
  const all = await rows<ResultRow>(config, 'diag_results?select=*&order=ts.asc');
  const list = inPeriod(all, from, to);

  const head = [
    '日時(日本時間)',
    '入口',
    '設問の版',
    '測った時期(受講する方)',
    '立場(法人向け)',
    '業種(法人向け)',
    '職種(任意)',
    '年数(任意)',
    '合計(500点満点)',
    ...SKILL_KEYS.map((key) => SKILL_NAMES[key]),
    'いちばん低い力',
    '同点から選んだ',
    '同点のとき、ご本人が選んだ',
    'かかった時間(秒)',
    '測り直し',
    '端末',
    'どこから来たか',
    'テストらしい(まとめから、のぞく)',
  ];
  const lines = list.map((row) => {
    const weakest = weakestOf(row);
    return [
      jstDateTime(row.ts),
      SOURCES[row.source] ?? row.source,
      row.ver,
      row.phase ? (PHASES[row.phase] ?? row.phase) : '',
      row.who ? (WHO[row.who] ?? row.who) : '',
      row.ind ? (INDS[row.ind] ?? row.ind) : '',
      jobName(row.job),
      yearsName(row.years),
      row.total,
      row.s_goal,
      row.s_analysis,
      row.s_strategy,
      row.s_solve,
      row.s_comm,
      weakest ? SKILL_NAMES[weakest] : '',
      weakestTied(row) ? 'はい' : '',
      row.grow_pick === 'skip' ? '選ばずに進んだ' : row.grow_pick ? 'はい' : '',
      row.duration_ms && row.duration_ms > 0 ? Math.round(row.duration_ms / 1000) : '',
      row.retest ? 'はい' : '',
      row.device === 'mobile' ? 'スマホ' : row.device === 'desktop' ? 'パソコン' : '',
      row.src,
      testReason(row),
    ]
      .map(cell)
      .join(',');
  });

  // 先頭の BOM は、Excel で文字化けさせないため
  const body = `﻿${[head.map(cell).join(','), ...lines].join('\r\n')}\r\n`;
  const name = `diag_${from ?? 'start'}_${to ?? 'today'}.csv`;
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
};
