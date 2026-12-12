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
  // HPにないページ(404)も、レンタルサーバーの側にあるかもしれないので、www なしへ移す(/lp/ の古いページなど)
  if (onWww && response.status === 404 && context.request.method === 'GET') return moved();

  // 広告LP(/lp/)だけ、折り返してよい位置に <wbr> を入れる。iPhone では CSS の auto-phrase が
  // 効かず、語の途中で折り返されるため(src/lib/lp/phrase.ts)
  if (context.url.pathname.startsWith('/lp/') && (response.headers.get('content-type') ?? '').includes('text/html')) {
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    response = new Response(phraseHtml(await response.text()), { status: response.status, headers });
  }
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');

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
