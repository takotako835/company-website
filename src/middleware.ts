import { defineMiddleware } from 'astro:middleware';
import { phraseHtml } from './lib/lp/phrase';

// 静的サイトのときは render.yaml で付けていたヘッダを、SSR ではここで付与する
// (docs/05_tech-spec.md §5)
/*
 * 独自ドメイン(2026年12月12日)。HPに www.ywc-maido-okini.com を付ける。
 * www なしの ywc-maido-okini.com は、これまでどおりレンタルサーバー(広告LP・申し込みLPなど)。
 * 切り替える前は、www ありでもレンタルサーバーのページが開けていたので、
 * www ありで、レンタルサーバーにしかないページが開かれたら、www なしの同じ場所へ移す。
 */
const WWW_HOST = 'www.ywc-maido-okini.com';
const RENTAL_ORIGIN = 'https://ywc-maido-okini.com';
/** レンタルサーバーにだけあるフォルダ(HPには、同じ名前のページがない) */
/** Render が最初にくれたアドレス。開かれたら、正式なアドレス(www あり)の同じ場所へ移す */
const OLD_HOST = 'maido-crafts-website.onrender.com';
const HP_ORIGIN = 'https://www.ywc-maido-okini.com';
const RENTAL_ONLY = /^\/(?:yoyuu|suhada|houjin|apply|sim|pdf|img)(?:\/|$)/;

/** レンタルサーバーに、その場所があるか。結果は10分おぼえておく(同じ場所を、何度も確かめに行かない) */
const rentalSeen = new Map<string, { ok: boolean; at: number }>();
async function onRental(pathname: string): Promise<boolean> {
  // ファイル名らしくないもの・長すぎるものは、確かめに行かない
  if (pathname.length > 120 || !/^\/[A-Za-z0-9._~\-/]*$/.test(pathname)) return false;
  const hit = rentalSeen.get(pathname);
  if (hit && Date.now() - hit.at < 600000) return hit.ok;
  let ok = false;
  try {
    const res = await fetch(RENTAL_ORIGIN + pathname, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(2500) });
    ok = res.status >= 200 && res.status < 400;
  } catch {
    ok = false;
  }
  if (rentalSeen.size > 500) rentalSeen.clear();
  rentalSeen.set(pathname, { ok, at: Date.now() });
  return ok;
}

/*
 * 読み込んでよい先を決める(Content-Security-Policy。2026年12月12日)。
 * ページの中のスクリプトとスタイルは、Astro が直接書き出すので 'unsafe-inline' を外せない。そのかわり、読み込み先を自サイトに絞る。
 * 外から読むのは、広告LPの Meta ピクセル(connect.facebook.net / www.facebook.com)だけ。足すときは、ここに書く
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.facebook.com",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  "connect-src 'self' https://www.facebook.com https://connect.facebook.net",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

export const onRequest = defineMiddleware(async (context, next) => {
  const host = (context.request.headers.get('x-forwarded-host') ?? context.request.headers.get('host') ?? '').split(',')[0]!.trim().toLowerCase();
  const onWww = host === WWW_HOST;
  // 古いアドレス → 正式なアドレス。ページを開くとき(GET・HEAD)だけ。フォームの送信・計測(/api/)・死活確認は、そのまま通す
  if (
    host === OLD_HOST &&
    (context.request.method === 'GET' || context.request.method === 'HEAD') &&
    !context.url.pathname.startsWith('/api/') &&
    context.url.pathname !== '/healthz'
  ) {
    return new Response(null, { status: 301, headers: { Location: HP_ORIGIN + context.url.pathname + context.url.search, 'Cache-Control': 'no-cache' } });
  }
  const moved = (): Response =>
    new Response(null, { status: 301, headers: { Location: RENTAL_ORIGIN + context.url.pathname + context.url.search, 'Cache-Control': 'no-cache' } });
  if (onWww && RENTAL_ONLY.test(context.url.pathname)) return moved();

  let response = await next();
  // HPにないページ(404)は、レンタルサーバーの側に同じ場所があるときだけ、www なしへ移す(/lp/ の古いページなど)。
  // どちらにも無ければ、HPの「ページが見つかりません」を出す(2026年12月12日。それまでは、いつもレンタルサーバーへ移していた)
  if (onWww && response.status === 404 && context.request.method === 'GET' && (await onRental(context.url.pathname))) return moved();

  // 折り返してよい位置に <wbr> を入れる。iPhone では CSS の auto-phrase が効かず、語の途中で折り返されるため(src/lib/lp/phrase.ts)。
  // 2026年12月22日: 広告LP(/lp/)だけだったのを、HPの全ページに広げた(管理画面は除く)。文字組みの決まりは docs/02_design-system.md §3
  if (!context.url.pathname.startsWith('/admin') && (response.headers.get('content-type') ?? '').includes('text/html')) {
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    response = new Response(phraseHtml(await response.text(), { keepQuotes: !context.url.pathname.startsWith('/lp/') }), { status: response.status, headers });
  }
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  // 次からは必ず https で開かせる(1年)。使わない機能(カメラ・マイク・位置など)は、止めておく
  response.headers.set('Strict-Transport-Security', 'max-age=31536000');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  if ((response.headers.get('content-type') ?? '').includes('text/html')) response.headers.set('Content-Security-Policy', CSP);

  /*
   * キャッシュ制御(docs/05_tech-spec.md §5)。
   * HTML は毎回サーバーに確認させる(no-cache = 保存はするが、使う前に必ず問い合わせる)。
   * 更新が即座に届くことに加えて、次の2点で HTML のキャッシュは望ましくない:
   *   - A/Bテストの変種を訪問者ごとに割り当てている(キャッシュされると割り当てが固定される)
   *   - 管理画面はログイン状態で内容が変わる
   * 画像・CSS・JS はファイル名にハッシュが入っており、内容が変われば名前が変わるため、
   * 長期キャッシュのままでよい(それらは Node アダプタの静的配信が担当し、ここは通らない)。
   */
  const path = context.url.pathname;
  const isPrivate = path.startsWith('/admin') || path.startsWith('/api/');
  const contentType = response.headers.get('content-type') ?? '';

  if (isPrivate) {
    // 認証後の画面と API は、そもそも保存させない
    response.headers.set('Cache-Control', 'no-store');
  } else if (contentType.includes('text/html')) {
    response.headers.set('Cache-Control', 'no-cache');
  }

  return response;
});
