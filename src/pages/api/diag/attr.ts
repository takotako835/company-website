import type { APIRoute } from 'astro';
import { sbFetch } from '../../../lib/analytics/db';
import { JOBS, YEARS, db, ipOf, isBot, json, limited, oneOf, preflight, readJson, str } from '../../../lib/diag/server';

/*
 * 結果のあとに任意で聞く、職種と経験年数を、その測定の記録に足す。2026年12月12日
 * 足せるのは、測ってから1日のあいだだけ(rid を知っていても、古い記録は書き換えられない)。
 */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const config = db();
  if (!config || isBot(request)) return json(request, { ok: true });
  if (limited(`a|${ipOf(request, clientAddress)}`, 30)) return json(request, { ok: false }, 429);
  const body = await readJson(request, 500);
  const rid = body && str(body.rid, 40);
  if (!body || !rid || !/^[A-Za-z0-9-]{12,40}$/.test(rid)) return json(request, { ok: false }, 400);

  const patch: Record<string, string> = {};
  const job = oneOf(
    body.job,
    JOBS.map(([key]) => key),
  );
  const years = oneOf(
    body.years,
    YEARS.map(([key]) => key),
  );
  if (job) patch.job = job;
  if (years) patch.years = years;
  if (!Object.keys(patch).length) return json(request, { ok: false }, 400);

  const since = new Date(Date.now() - 86400000).toISOString();
  // 受講する方の記録(member_id あり)は、管理画面の内容を使うので、ここでは書き換えない
  await sbFetch(config, `diag_results?rid=eq.${rid}&member_id=is.null&ts=gte.${encodeURIComponent(since)}`, { method: 'PATCH', body: patch });
  return json(request, { ok: true });
};
