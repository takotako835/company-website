/**
 * 診断の結果の画面: 「次の仕事で、何を練習しますか。」の枠と、そのすぐ下の2つの道(2027年1月3日)。
 *
 * - 出すのは、HPから来た方の診断(/lp/yoyuu/?v=2&from=hp)だけ。広告LP(いまの版・絞った版・レンタルサーバーの写し)には出さない
 * - 練習の例は、点数では決めない。ご本人が選んだ場面に合わせる。はじめは「上司に報告する」を見せておく(選ばなくても読める)
 * - 例は、架空の場面。実績や、効果の約束として書かない
 * - 何も送らない・何も保存しない(押した場面の名前だけを、計測に数える)
 */

export interface Practice {
  id: 'report' | 'propose' | 'client';
  label: string;
  /** 次に試すこと(1つ) */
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
    tryIt: '提案の背景より先に、「今日、何を決めてほしいか」を1文にする。',
    example: 'まず1チームで、2週間試す承認をお願いします。本導入は、作業時間と手戻りをくらべて判断します。',
  },
  {
    id: 'client',
    label: 'お客様に説明する',
    tryIt: '社内の経緯より先に、「相手にどう影響するか」と「次に、いつ連絡するか」を伝える。',
    example: '今回の変更で、ご提出いただく資料は増えません。対応の日程は、明日の午前中にお知らせします。',
  },
];

const esc = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

const panelHtml = (practice: Practice): string =>
  `<p class="text-xs font-bold text-lp-muted">次に試すことを、1つ</p>
    <p class="mt-1 font-bold text-lp-carbon">${esc(practice.tryIt)}</p>
    <p class="mt-4 text-xs font-bold text-lp-muted">言い方の例(架空の場面です)</p>
    <p class="mt-1 border-l-2 border-brand-orange pl-4 text-lp-carbon">「${esc(practice.example)}」</p>`;

/** 練習の枠。chip は、場面のボタンに付ける class(結果の画面の、ほかの丸いボタンと同じもの) */
export function practiceHtml(chip: string): string {
  const first = PRACTICES[0]!;
  return `<section class="mt-8 rounded-md border border-lp-carbon bg-white p-5" aria-labelledby="lp-practice-heading">
      <h3 id="lp-practice-heading" class="text-lg font-bold text-lp-carbon">次の仕事で、何を練習しますか。</h3>
      <p class="mt-1 text-sm text-lp-muted">場面を選ぶと、下の例が変わります。点数とは別に、ご自身で選べます。</p>
      <div class="mt-3 flex flex-wrap gap-2" role="group" aria-label="練習する場面">${PRACTICES.map(
        (practice) =>
          `<button type="button" class="js-lp-practice ${chip}" aria-pressed="${practice === first}" aria-controls="lp-practice-panel" data-practice="${practice.id}">${esc(practice.label)}</button>`,
      ).join('')}</div>
      <div id="lp-practice-panel" class="mt-4 border-t border-lp-carbon/20 pt-4" role="region" aria-live="polite" aria-label="選んだ場面の練習">${panelHtml(first)}</div>
    </section>`;
}

/**
 * 練習の枠のすぐ下: 「自分で試す」と「実際の仕事を、一緒に整理する」。
 * 個別相談の入口は、これまでと同じ(LINEで「個別相談」と送ると、予約フォームが届く)。新しい入口は作らない
 */
export function practiceNextHtml(consultLabel: string, consultUrl: string): string {
  const link = 'inline-flex min-h-11 items-center text-sm font-bold text-lp-carbon underline underline-offset-4';
  return `<div class="mt-4 grid gap-4 md:grid-cols-2">
      <section class="rounded-md bg-lp-chalk p-5" aria-labelledby="lp-next-self">
        <h3 id="lp-next-self" class="font-bold text-lp-carbon">自分で、試す</h3>
        <p class="mt-2 text-sm">上の練習を、次の仕事で、そのまま試してください。登録は、要りません。</p>
        <p class="mt-3 text-sm text-lp-muted">この結果は、PDFで保存できます(LINEは要りません)。7日間メニューのPDFは、LINEで届きます。どちらも、要る方だけで構いません。</p>
        <p class="mt-1 flex flex-wrap gap-x-5"><a href="#lp-r-keep" class="${link}">結果を、PDFで保存する</a><a href="#lp-r-gift" class="${link}">7日間メニューのこと</a></p>
      </section>
      <section class="rounded-md border border-lp-carbon/20 bg-white p-5" aria-labelledby="lp-next-consult">
        <h3 id="lp-next-consult" class="font-bold text-lp-carbon">実際の仕事を、一緒に整理する</h3>
        <p class="mt-2 text-sm font-bold text-lp-carbon">個別相談|代表と1対1・オンライン・${consultLabel}(税込)</p>
        <p class="mt-2 text-sm">場面は、まとまっていなくて構いません。明日から試すことを、一緒に1つ決めます。相談だけで終えて、構いません。</p>
        <p class="mt-4"><a href="${consultUrl}" target="_blank" rel="noopener" data-nosrc data-track="cta_line_click" data-loc="lp_yoyuu_result_consult_top" class="inline-flex min-h-12 items-center rounded-md border border-lp-carbon bg-white px-5 py-2 font-bold text-lp-carbon transition-colors duration-200 hover:bg-lp-chalk">実際の仕事を1つ持ち込んで、相談する</a></p>
        <p class="mt-2 text-xs text-lp-muted">LINEが開きます。「個別相談」と入力済みなので、送信するだけです。予約フォームが届きます。この時点では、日時は決まりません。診断の点数や回答は、LINEには届きません。</p>
      </section>
    </div>`;
}

/** 場面のボタンが押されたら、例を入れ替える。扱ったら、選んだ場面の id を返す */
export function handlePracticeClick(target: HTMLElement, root: HTMLElement): string | null {
  if (!target.classList.contains('js-lp-practice')) return null;
  const practice = PRACTICES.find((item) => item.id === target.dataset.practice);
  if (!practice) return null;
  // すでに選んである場面を押したときは、何もしない(計測を重ねない)
  if (target.getAttribute('aria-pressed') === 'true') return null;
  root.querySelectorAll('.js-lp-practice').forEach((other) => other.setAttribute('aria-pressed', String(other === target)));
  const panel = root.querySelector('#lp-practice-panel');
  if (panel) panel.innerHTML = panelHtml(practice);
  return practice.id;
}
