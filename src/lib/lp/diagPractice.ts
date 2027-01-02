/**
 * 診断の結果の画面: 「明日からの一歩」を、場面で選び直せる枠と、そのすぐ下に置く個別相談の枠(2027年1月3日・同日 作り直し)。
 *
 * - 出すのは、HPから来た方の診断(/lp/yoyuu/?v=2&from=hp)だけ。広告LP(いまの版・絞った版・レンタルサーバーの写し)には出さない
 * - はじめに見せるのは、診断の結果で決まる「明日からの一歩」(診断からのおすすめ)。一律の例で上書きしない
 * - 場面(報告・提案・説明)は、ご本人が選んだときだけ見せる。「診断からのおすすめ」に戻せる
 * - 例は、架空の場面。実績や、効果の約束として書かない
 * - 選んでも、点数・タイプ・記録・LINEへ送る言葉は変わらない。何も送らない・何も保存しない(計測にも数えない)
 */

export interface Practice {
  id: 'report' | 'propose' | 'client';
  label: string;
  /** 試すこと(1つ) */
  tryIt: string;
  /** 言い方の例(架空の場面) */
  example: string;
}

export const PRACTICES: Practice[] = [
  {
    id: 'report',
    label: '上司に報告する',
    tryIt: '経緯を話す前に、「いま、どうなっているか」と「何を確かめてほしいか」を伝える。',
    example: '納期が、3日遅れる見込みです。提出日を3日後ろにずらしてよいか、確かめさせてください。',
  },
  {
    id: 'propose',
    label: '上司に提案する',
    tryIt: '提案の背景より先に、「今日、何を決めてほしいか」を伝える。',
    example: 'まず1チームで、2週間試す承認をお願いします。',
  },
  {
    id: 'client',
    label: 'お客様に説明する',
    tryIt: '社内の経緯より先に、「相手にどう影響するか」と「次に、いつ連絡するか」を伝える。',
    example: 'ご提出いただく資料は、増えません。対応の日程は、明日の午前中にお知らせします。',
  },
];

/** 診断の結果で決まる一歩(次に鍛える力の名前と、その「明日からの一歩」) */
export interface Recommended {
  skillName: string;
  step: string;
}

const esc = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

const recPanel = (rec: Recommended): string =>
  `<p class="text-xs font-bold text-lp-muted">診断からのおすすめ(${esc(rec.skillName)})</p>
    <p class="mt-1 font-bold text-lp-carbon">${esc(rec.step)}</p>`;

const scenePanel = (practice: Practice): string =>
  `<p class="text-xs font-bold text-lp-muted">${esc(practice.label)}とき</p>
    <p class="mt-1 font-bold text-lp-carbon">${esc(practice.tryIt)}</p>
    <p class="mt-4 text-xs font-bold text-lp-muted">言い方の例(架空の場面です)</p>
    <p class="mt-1 border-l-2 border-brand-orange pl-4 text-lp-carbon">「${esc(practice.example)}」</p>`;

/** 「明日からの一歩」の枠。chip は、選ぶボタンに付ける class(結果の画面の、ほかの丸いボタンと同じもの) */
export function practiceHtml(chip: string, rec: Recommended): string {
  const button = (id: string, label: string, pressed: boolean): string =>
    `<button type="button" class="js-lp-practice ${chip}" aria-pressed="${pressed}" aria-controls="lp-practice-panel" data-practice="${id}">${esc(label)}</button>`;
  return `<section class="mt-8 rounded-md border border-lp-carbon bg-white p-5" aria-labelledby="lp-practice-heading">
      <h3 id="lp-practice-heading" class="text-lg font-bold text-lp-carbon">明日からの一歩</h3>
      <div id="lp-practice-panel" class="mt-3" role="region" aria-live="polite" aria-label="試すこと">${recPanel(rec)}</div>
      <div class="mt-5 border-t border-lp-carbon/20 pt-4">
        <p class="text-xs font-bold text-lp-muted">自分の仕事に合わせて選ぶ(任意)</p>
        <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="自分の仕事に合わせて選ぶ">${button('rec', '診断からのおすすめ', true)}${PRACTICES.map((practice) => button(practice.id, practice.label, false)).join('')}</div>
        <p class="mt-2 text-xs text-lp-muted">選ぶと、上の一歩が入れ替わります。点数や結果は、変わりません。</p>
      </div>
    </section>`;
}

/**
 * 個別相談の枠(LINEの案内のすぐ下)。入口は、これまでと同じ(公式LINEで「個別相談」と送ると、予約フォームが届く)。新しい入口は作らない。
 * 申し込みへ進むボタンと、説明へ移るリンク(くわしい結果の中の「個別相談」の章)は、役割を分ける
 */
export function consultCardHtml(consultLabel: string, consultUrl: string): string {
  return `<section class="mt-6 rounded-md border border-lp-carbon/20 bg-white p-5" aria-labelledby="lp-next-consult">
      <p class="text-xs font-bold tracking-[0.2em] text-lp-muted">自分の仕事を、一緒に整理したい方へ</p>
      <h3 id="lp-next-consult" class="mt-2 font-bold text-lp-carbon">個別相談|代表と1対1・オンライン・${consultLabel}(税込)</h3>
      <p class="mt-2 text-sm">実際の報告・提案・説明を1つ持ち込んで、一緒に整理します。場面は、<span class="whitespace-nowrap">まとまっていなくて</span><span class="whitespace-nowrap">構いません。</span>明日から<span class="whitespace-nowrap">試すことを、</span><span class="whitespace-nowrap">一緒に1つ決めます。</span>相談だけで終えて、構いません。</p>
      <p class="mt-4"><a href="${consultUrl}" target="_blank" rel="noopener" data-nosrc data-track="cta_line_click" data-loc="lp_yoyuu_result_consult_top" class="inline-flex min-h-12 items-center rounded-md border border-lp-carbon bg-white px-5 py-2 font-bold text-lp-carbon transition-colors duration-200 hover:bg-lp-chalk">実際の仕事を1つ持ち込んで、相談する</a></p>
      <p class="mt-2 text-xs text-lp-muted">LINEが開きます。「個別相談」と入力済みなので、送信するだけです(初めての方は、<span class="whitespace-nowrap">友だち追加が</span><span class="whitespace-nowrap">要ります)。</span>予約フォームが届きます。この時点では、日時は決まりません。診断の<span class="whitespace-nowrap">点数や回答は、</span><span class="whitespace-nowrap">LINEには届きません。</span><span class="whitespace-nowrap">7日間メニューを</span>受け取っていなくても、相談できます。</p>
      <p class="mt-1"><a href="#lp-consult-heading" class="inline-flex min-h-11 items-center text-sm font-bold text-lp-carbon underline underline-offset-4">個別相談のことを、くわしく見る</a></p>
    </section>`;
}

/** 選ぶボタンが押されたら、上の一歩を入れ替える。扱ったら true */
export function handlePracticeClick(target: HTMLElement, root: HTMLElement, rec: Recommended | null): boolean {
  if (!target.classList.contains('js-lp-practice')) return false;
  const id = target.dataset.practice;
  const practice = PRACTICES.find((item) => item.id === id);
  if (!practice && !(id === 'rec' && rec)) return true;
  root.querySelectorAll('.js-lp-practice').forEach((other) => other.setAttribute('aria-pressed', String(other === target)));
  const panel = root.querySelector('#lp-practice-panel');
  if (panel) panel.innerHTML = practice ? scenePanel(practice) : recPanel(rec!);
  return true;
}
