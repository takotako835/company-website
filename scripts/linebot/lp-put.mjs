// AI相談のLP(/linebot/guide/)を、置き場所へ書き出す。
//   node scripts/linebot/lp-put.mjs
// 元のファイル: docs/content/linebot-lp/original.html(受け取った完成版。手を加えない)
// 書き出す先:   public/linebot/guide/index.html(Astro は public/ の中身を、そのまま配る。文節の目印も、共通のCSSも、かからない)
// 手を加えるのは、「▼サイト共通の計測は、ここに入れる▼」と「▲ここまで▲」のあいだと、下の FIX の1か所だけ。ほかは1バイトも変えない。
// FIX(2027年1月1日 代表の指示): 場面の例の全角「？」を、ほかと同じ半角にする(「何人が？どれだけ？」→「何人が?どれだけ?」)
// 計測の中身は src/layouts/Base.astro の計測と同じ(ページを開いた・スクロールの50%と90%・表示の速さ・LINEのボタン)。Base を変えたら、ここも見直す
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SRC = 'docs/content/linebot-lp/original.html';
const OUT = 'public/linebot/guide/index.html';
const OPEN = '<!-- ▼サイト共通の計測は、ここに入れる▼ -->\n';
const CLOSE = '<!-- ▲ここまで▲ -->';

const TRACK = `<script>(function(){var q=new URLSearchParams(location.search),b={path:location.pathname,referrer:document.referrer||null,utm_source:q.get('utm_source'),utm_medium:q.get('utm_medium'),utm_campaign:q.get('utm_campaign')},s=(q.get('src')||q.get('utm_source')||'').slice(0,60);
try{if(s)sessionStorage.setItem('ad_src',s);else s=sessionStorage.getItem('ad_src')||''}catch(e){}
function t(type,meta){try{var m=s?{src:s}:{};for(var k in meta)m[k]=meta[k];navigator.sendBeacon('/api/track',new Blob([JSON.stringify({type:type,path:b.path,referrer:b.referrer,utm_source:b.utm_source,utm_medium:b.utm_medium,utm_campaign:b.utm_campaign,meta:m})],{type:'application/json'}))}catch(e){}}
t('pageview');
document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href^="https://line.me/"]');if(a)t('cta_line_click',{loc:'ai_lp_consult'})});
var sent={};addEventListener('scroll',function(){var d=document.documentElement,p=(scrollY+innerHeight)/d.scrollHeight*100;[50,90].forEach(function(k){if(p>=k&&!sent[k]){sent[k]=1;t('scroll_depth',{depth:k})}})},{passive:true});
var lcp=0,cls=0,inp=0,done=0;try{new PerformanceObserver(function(l){var x=l.getEntries();if(x.length)lcp=Math.round(x[x.length-1].startTime)}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(function(l){l.getEntries().forEach(function(x){if(!x.hadRecentInput)cls+=x.value})}).observe({type:'layout-shift',buffered:true});new PerformanceObserver(function(l){l.getEntries().forEach(function(x){inp=Math.max(inp,Math.round(x.duration))})}).observe({type:'event',buffered:true,durationThreshold:40})}catch(e){}
addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'&&!done&&lcp>0){done=1;t('vitals',{lcp:lcp,cls:Math.round(cls*1000)/1000,inp:inp})}})})()</script>
`;

const FIX = ['「何人が？どれだけ？」', '「何人が?どれだけ?」'];

const src = readFileSync(SRC);
const raw = src.toString('utf8');
if (Buffer.compare(Buffer.from(raw, 'utf8'), src) !== 0) throw new Error('元のファイルが UTF-8 として読めません');
if (raw.split(FIX[0]).length !== 2) throw new Error('半角に直す所が、1つだけ見つかる形になっていません');
const text = raw.replace(FIX[0], FIX[1]);
const at = text.indexOf(OPEN);
if (at < 0 || text.indexOf(OPEN, at + 1) >= 0) throw new Error('計測を入れる目印が、1つだけ見つかる形になっていません');
const head = text.slice(0, at + OPEN.length);
const tail = text.slice(at + OPEN.length);
if (!tail.startsWith(CLOSE)) throw new Error('目印のあいだに、すでに何か入っています');
mkdirSync('public/linebot/guide', { recursive: true });
writeFileSync(OUT, Buffer.from(head + TRACK + tail, 'utf8'));
console.log(`${OUT} を書き出しました(${src.length} → ${Buffer.byteLength(head + TRACK + tail)} バイト)`);
