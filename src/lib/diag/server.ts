/**
 * 診断のデータ(消えない置き場所)の、サーバー側の道具。2026年12月12日
 * テーブルは supabase/diag.sql。考え方は docs/09_diag-data.md
 */
import { randomInt } from 'node:crypto';
import { readAnalyticsConfig, sbFetch, type AnalyticsConfig } from '../analytics/db';

export { SKILL_KEYS, SKILL_NAMES, FOLLOW_QUESTIONS, type SkillKey } from '../lp/diagAttrs';
export { JOBS, YEARS } from '../lp/diagAttrs';
import { JOBS, YEARS } from '../lp/diagAttrs';
export const jobName = (value: string | null | undefined): string => JOBS.find(([key]) => key === value)?.[1] ?? '';
export const yearsName = (value: string | null | undefined): string => YEARS.find(([key]) => key === value)?.[1] ?? '';

export interface ResultRow {
  id: number;
  rid: string;
  ts: string;
  source: string;
  form: string;
  ver: string;
  member_id: number | null;
  phase: string | null;
  who: string | null;
  ind: string | null;
  job: string | null;
  years: string | null;
  team_code: string | null;
  total: number;
  s_goal: number;
  s_analysis: number;
  s_strategy: number;
  s_solve: number;
  s_comm: number;
  items: { id: string; pick: number; pos?: number; ms?: number; chg?: number }[];
  duration_ms: number | null;
  retest: boolean;
  zure: Record<string, unknown> | null;
  src: string | null;
  device: string | null;
  /** 同じ点で並んだ力の中から、ご本人が選んだ力(goal など)。選ばずに進んだときは skip。選ぶ画面が出なかった回と、前の記録は空(2027年1月3日) */
  grow_pick?: string | null;
}

export interface MemberRow {
  id: number;
  code: string;
  label: string;
  course: string | null;
  job: string | null;
  years: string | null;
  team_code: string | null;
  started_on: string | null;
  ended_on: string | null;
  note: string | null;
  created_at: string;
}

export interface SessionRow {
  id: number;
  member_id: number;
  held_on: string;
  skills: string;
  kata: string | null;
  task: string | null;
  feel: number | null;
  note: string | null;
}

export interface RatingRow {
  id: number;
  member_id: number;
  rated_on: string;
  work_kind: string | null;
  work_title: string | null;
  s_goal: number | null;
  s_analysis: number | null;
  s_strategy: number | null;
  s_solve: number | null;
  s_comm: number | null;
  reason: string | null;
}

export interface FollowupRow {
  id: number;
  member_id: number;
  ts: string;
  months: number | null;
  answers: Record<string, string>;
  comment: string | null;
}

export interface TeamRow {
  code: string;
  label: string;
  min_n: number;
  created_at: string;
}

export const db = (): AnalyticsConfig | null => readAnalyticsConfig();

/** 読み取り。失敗したら空(画面を止めない) */
export async function rows<T>(config: AnalyticsConfig, path: string): Promise<T[]> {
  const out: T[] = [];
  const joiner = path.includes('?') ? '&' : '?';
  for (let offset = 0; offset < 50000; offset += 1000) {
    const result = await sbFetch(config, `${path}${joiner}limit=1000&offset=${offset}`);
    if (!result.ok) break;
    out.push(...(result.rows as T[]));
    if (result.rows.length < 1000) break;
  }
  return out;
}

/** テーブルがまだ無いとき(SQL を実行していないとき)を見分ける */
export async function tablesReady(config: AnalyticsConfig): Promise<boolean> {
  const result = await sbFetch(config, 'diag_members?select=id&limit=1');
  return result.ok;
}

// 見まちがえやすい字(0 O 1 I L)は使わない
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newCode(length = 8): string {
  let out = '';
  for (let i = 0; i < length; i++) out += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return length === 8 ? `${out.slice(0, 4)}-${out.slice(4)}` : out;
}
/** 入力された番号をそろえる(小文字・空白・ハイフンなしでも通す) */
export function normalizeCode(input: unknown): string {
  if (typeof input !== 'string') return '';
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (raw.length !== 8 || [...raw].some((char) => !CODE_CHARS.includes(char))) return '';
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}
export function normalizeTeam(input: unknown): string {
  if (typeof input !== 'string') return '';
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return raw.length === 6 && [...raw].every((char) => CODE_CHARS.includes(char)) ? raw : '';
}

export async function memberByCode(config: AnalyticsConfig, code: string): Promise<MemberRow | null> {
  const result = await sbFetch(config, `diag_members?select=*&code=eq.${encodeURIComponent(code)}&limit=1`);
  return result.ok ? ((result.rows[0] as MemberRow | undefined) ?? null) : null;
}

// ----- 外(レンタルサーバーの広告LP)からの送信を受ける -----
const ORIGINS = new Set(['https://ywc-maido-okini.com', 'https://www.ywc-maido-okini.com', 'https://maido-crafts-website.onrender.com']);
export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') ?? '';
  const ok = ORIGINS.has(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (!ok) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}
export const preflight = (request: Request): Response => new Response(null, { status: 204, headers: corsHeaders(request) });
export const json = (request: Request, body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders(request) } });

const BOT_PATTERN = /bot|crawl|spider|slurp|headless|lighthouse|prerender|preview/i;
export const isBot = (request: Request): boolean => {
  const ua = request.headers.get('user-agent') ?? '';
  return !ua || BOT_PATTERN.test(ua);
};
export const deviceOf = (request: Request): string =>
  /mobile|android|iphone|ipad/i.test(request.headers.get('user-agent') ?? '') ? 'mobile' : 'desktop';
export const ipOf = (request: Request, fallback = ''): string =>
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || fallback;

/** 連投を抑える(同じ相手から、1分あたり max 回まで) */
const recent = new Map<string, number[]>();
export function limited(key: string, max: number, windowMs = 60000): boolean {
  const now = Date.now();
  const history = (recent.get(key) ?? []).filter((at) => now - at < windowMs);
  history.push(now);
  recent.set(key, history);
  if (recent.size > 5000) {
    for (const [k, v] of recent) if (v.every((at) => now - at >= windowMs)) recent.delete(k);
  }
  return history.length > max;
}

export async function readJson(request: Request, maxLength = 8000): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (text.length > maxLength) return null;
    const body = JSON.parse(text) as unknown;
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const str = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;
export const int = (value: unknown, min: number, max: number): number | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value !== '' ? Number(value) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null;
};
export const oneOf = (value: unknown, list: readonly string[]): string | null =>
  typeof value === 'string' && list.includes(value) ? value : null;
export const dateStr = (value: unknown): string | null =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

export const scoresOf = (row: { s_goal: number | null; s_analysis: number | null; s_strategy: number | null; s_solve: number | null; s_comm: number | null }): (number | null)[] => [
  row.s_goal,
  row.s_analysis,
  row.s_strategy,
  row.s_solve,
  row.s_comm,
];
