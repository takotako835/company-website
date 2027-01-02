import type { APIRoute } from 'astro';
import { powersFromItems } from '../../../lib/lp/diagItems';
import { sbFetch } from '../../../lib/analytics/db';
import {
  SKILL_KEYS,
  db,
  deviceOf,
  int,
  ipOf,
  isBot,
  json,
  limited,
  memberByCode,
  normalizeCode,
  normalizeTeam,
  oneOf,
  preflight,
  readJson,
  rows,
  str,
  type ResultRow,
} from '../../../lib/diag/server';

/*
 * 診断の結果を1件、消えない置き場所(diag_results)に残す。2026年12月12日
 * 送ってくるのは、HPの広告LP・レンタルサーバーの広告LP(筋トレ版・美容版・法人向け)・受講する方の測定ページ。
 * 名前・連絡先は受け取らない。受講する方の測定だけ、測定用の番号でご本人の記録につなぐ。
 */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);

interface Item {
  id: string;
  pick: number;
  pos?: number;
  ms?: number;
  chg?: number;
}

function readItems(value: unknown, pattern: RegExp): Item[] | null {
  if (!Array.isArray(value) || value.length < 5 || value.length > 40) return null;
  const out: Item[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') return null;
    const { id, pick, pos, ms, chg } = raw as Record<string, unknown>;
    const point = int(pick, 1, 3);
    if (typeof id !== 'string' || !pattern.test(id) || point === null) return null;
    const item: Item = { id, pick: point };
    const p = int(pos, 0, 5);
    const m = int(ms, 0, 600000);
    const c = int(chg, 0, 20);
    if (p !== null) item.pos = p;
    if (m !== null) item.ms = m;
    if (c !== null) item.chg = c;
    out.push(item);
  }
  return out;
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const done = (body: unknown = { ok: true }, status = 200): Response => json(request, body, status);
  const config = db();
  // 置き場所がまだ無いあいだは、何もしない(ページの動きは止めない)
  if (!config || isBot(request)) return done();
  if (limited(`r|${ipOf(request, clientAddress)}`, 20)) return done({ ok: false }, 429);

  const body = await readJson(request);
  if (!body) return done({ ok: false }, 400);

  const rid = str(body.rid, 40);
  const source = oneOf(body.source, ['yoyuu', 'suhada', 'houjin', 'member']);
  const ver = str(body.ver, 20);
  if (!rid || !/^[A-Za-z0-9-]{12,40}$/.test(rid) || !source || !ver) return done({ ok: false }, 400);

  let scores: Record<string, number>;
  let items: Item[] | null;
  let form: string;
  if (source === 'houjin') {
    // 法人向けは、設問が別(問いの番号は goal1 など)。点数は、LPの計算をそのまま受け取り、範囲だけ確かめる
    items = readItems(body.items, /^[a-z]{3,10}\d{1,2}$/);
    const given = (body.scores ?? {}) as Record<string, unknown>;
    scores = {};
    for (const key of SKILL_KEYS) {
      const value = int(given[key], 40, 100);
      if (value === null) return done({ ok: false }, 400);
      scores[key] = value;
    }
    form = 'short';
  } else {
    // 個人向けと受講する方の測定は、問いの答えから、サーバーで点数を出し直す(でたらめな点を入れさせない)
    items = readItems(body.items, /^[a-z]+-\d{1,2}$/);
    const powers = items && powersFromItems(items);
    if (!powers) return done({ ok: false }, 400);
    scores = powers;
    form = items!.length > 10 ? 'long' : 'short';
  }
  if (!items) return done({ ok: false }, 400);
  if (source === 'member' && form !== 'long') return done({ ok: false }, 400);

  const row: Record<string, unknown> = {
    rid,
    source,
    form,
    ver,
    who: oneOf(body.who, ['self', 'other', 'me']),
    ind: str(body.ind, 20),
    team_code: normalizeTeam(body.team) || null,
    total: SKILL_KEYS.reduce((sum, key) => sum + scores[key]!, 0),
    items,
    duration_ms: int(body.ms, 0, 3600000),
    retest: body.retest === true || body.retest === 1,
    src: str(body.src, 60),
    device: deviceOf(request),
  };
  for (const key of SKILL_KEYS) row[`s_${key}`] = scores[key];
  // 同じ点で並んだ力の中から、ご本人が選んだ力(広告LPの診断だけ。2027年1月3日)。いちばん低い点で並んだ力の1つであることを、確かめてから残す
  if (source === 'yoyuu') {
    const pick = oneOf(body.pick, [...SKILL_KEYS, 'skip']);
    const values = SKILL_KEYS.map((key) => scores[key]!);
    const low = Math.min(...values);
    const tied = values.filter((value) => value === low).length > 1;
    if (pick && tied && (pick === 'skip' || scores[pick] === low)) row.grow_pick = pick;
  }
  if (body.zure && typeof body.zure === 'object' && JSON.stringify(body.zure).length < 400) row.zure = body.zure;

  let phase: string | null = null;
  if (source === 'member') {
    const code = normalizeCode(body.code);
    const member = code ? await memberByCode(config, code) : null;
    if (!member) return done({ ok: false, reason: 'code' }, 403);
    const before = await rows<ResultRow>(config, `diag_results?select=id&member_id=eq.${member.id}&form=eq.long`);
    const today = new Date().toISOString().slice(0, 10);
    phase = before.length === 0 ? 'start' : member.ended_on && today >= member.ended_on ? 'end' : 'mid';
    row.member_id = member.id;
    row.phase = phase;
    row.retest = before.length > 0;
    row.job = member.job;
    row.years = member.years;
    row.team_code = member.team_code;
  }

  let saved = await sbFetch(config, 'diag_results', { method: 'POST', body: row });
  // 置き場所に grow_pick の列がまだ無いあいだ(supabase/diag.sql を流し直す前)は、その欄だけ外して残す。測定の記録そのものを、落とさない
  if (!saved.ok && saved.status !== 409 && 'grow_pick' in row) {
    delete row.grow_pick;
    saved = await sbFetch(config, 'diag_results', { method: 'POST', body: row });
  }
  // 同じ測定が2回届いたとき(送り直し)は、成功として扱う
  if (!saved.ok && saved.status !== 409) return done({ ok: false }, 503);
  return done({ ok: true, phase });
};
