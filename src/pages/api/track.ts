import type { APIRoute } from 'astro';
import { readAnalyticsConfig, sbFetch, visitorHash } from '../../lib/analytics/db';
import { corsHeaders, preflight } from '../../lib/diag/server';

// レンタルサーバーに置いた広告LPの写しからも届くので、決めた送り元だけ、外からの送信を受ける
export const OPTIONS: APIRoute = ({ request }) => preflight(request);

// 受け付けるイベント種別(それ以外は捨てる)
const EVENT_TYPES = new Set([
  'pageview',
  'cta_line_click',
  'cta_contact_click',
  'form_view',
  'form_start',
  'form_submit',
  'shindan_start',
  'shindan_question',
  'shindan_result',
  'shindan_line_click',
  'shindan_interview_click',
  'legacy_click',
  // トップページから30秒診断へ(冒頭・途中・固定ボタン)
  'home_shindan_cta',
  'lp_question',
  'lp_diag_cta',
  'lp_diag_start',
  'lp_diag_result',
  'lp_diag_retry',
  'lp_diag_pdf',
  'lp_diag_share',
  'lp_diag_resume',
  'lp_diag_when',
  'lp_diag_who',
  'lp_diag_copy',
  // 2026年12月12日: 法人向けLPの工夫を、個人向けLPの診断に入れた(中断・最初に戻る・記録を消す・3か月後の予定・要点)
  'lp_diag_quit',
  'lp_diag_home',
  'lp_diag_record_delete',
  'lp_diag_ics',
  'lp_diag_point',
  'lp_diag_keep',
  // 同じ点で並んだ力があり、次に鍛える1か所を選ぶ画面を出した(2027年1月3日)
  'lp_diag_tie',
  // 結果の画面で、練習する場面を選んだ(HPから来た方の診断だけ。2027年1月3日)
  'lp_diag_practice',
  // HPから法人向けLPへ/メールの連絡先
  'houjin_lp_click',
  // トップの最初の画面で、個人か会社かを選んだ(2026年12月12日)
  'home_choose',
  'mail_click',
  // LPのサービス説明動画(冒頭のリンクを押した/再生した/最後まで見た)
  'lp_movie_link',
  'lp_movie_play',
  'lp_movie_end',
  'scroll_depth',
  'vitals',
]);

const BOT_PATTERN = /bot|crawl|spider|slurp|headless|lighthouse|prerender|preview/i;

/** 同一訪問者からの連投を抑える(1分あたり60イベントまで) */
const RATE = { max: 60, windowMs: 60000 };
const recent = new Map<string, number[]>();

function isRateLimited(key: string, now: number): boolean {
  const history = (recent.get(key) ?? []).filter((at) => now - at < RATE.windowMs);
  history.push(now);
  recent.set(key, history);
  if (recent.size > 2000) {
    for (const [k, v] of recent) {
      if (v.every((at) => now - at >= RATE.windowMs)) recent.delete(k);
    }
  }
  return history.length > RATE.max;
}

const clip = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value ? value.slice(0, max) : null;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const noContent = new Response(null, { status: 204, headers: corsHeaders(request) });

  // 未設定のあいだは計測を静かに無効化(サイト本体に影響させない)
  const config = readAnalyticsConfig();
  if (!config) return noContent;

  const ua = request.headers.get('user-agent') ?? '';
  if (!ua || BOT_PATTERN.test(ua)) return noContent;

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await request.text()) as Record<string, unknown>;
  } catch {
    return noContent;
  }

  const type = typeof body.type === 'string' ? body.type : '';
  const path = typeof body.path === 'string' ? body.path : '';
  if (!EVENT_TYPES.has(type) || !path.startsWith('/') || path.length > 200) return noContent;

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || clientAddress || '';
  const visitor = visitorHash(ip, ua);
  if (isRateLimited(visitor, Date.now())) return noContent;

  const meta =
    body.meta && typeof body.meta === 'object' && !Array.isArray(body.meta)
      ? (body.meta as Record<string, unknown>)
      : {};
  if (JSON.stringify(meta).length > 2000) return noContent;

  // 挿入の失敗で訪問者の体験を止めない(応答は常に204)
  await sbFetch(config, 'events', {
    method: 'POST',
    body: {
      visitor_hash: visitor,
      path,
      type,
      meta,
      referrer: clip(body.referrer, 300),
      utm_source: clip(body.utm_source, 100),
      utm_medium: clip(body.utm_medium, 100),
      utm_campaign: clip(body.utm_campaign, 100),
      device: /mobile|android|iphone|ipad/i.test(ua) ? 'mobile' : 'desktop',
    },
  });

  return noContent;
};
