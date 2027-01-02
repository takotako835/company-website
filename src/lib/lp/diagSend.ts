/**
 * 診断の結果を、HPのサーバー(/api/diag/…)へ送る。ブラウザで動く。2026年12月12日
 * 広告LP(筋トレ版・美容版)は、レンタルサーバーに置いた写しでも動くので、送り先はHPの正式なアドレスにする。
 * 送るのは、問いごとの答え・画面での位置・かかった時間と、任意で選んだ職種・経験年数。名前や連絡先は送らない。
 * 置き場所と項目: docs/09_diag-data.md
 */
import { JOBS, YEARS } from './diagAttrs';

const HP_ORIGIN = 'https://www.ywc-maido-okini.com';
/** HPの中で開いているとき(と、手元で試すとき)は、同じサーバーへ。それ以外(レンタルサーバーの写し)は、HPへ */
const apiBase = (): string =>
  /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.origin === HP_ORIGIN ? '' : HP_ORIGIN;

export async function postDiag(path: string, body: unknown): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`${apiBase()}/api/diag/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
    });
    return (await res.json().catch(() => null)) as Record<string, unknown> | null;
  } catch {
    // 送れなくても、結果の表示は止めない
    return null;
  }
}

/** 1回の測定の番号(あとから職種・年数を足すときに使う) */
export function newRid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

/**
 * 問いごとに、答えるまでの時間と、選び直した回数を数える。
 * 迷った問いと、すぐ答えた問いを見分けるため(設問の見直しにも使う)
 */
export class AnswerTimer {
  private shownAt = 0;
  private readonly ms: number[] = [];
  private readonly picks: number[] = [];
  private readonly pos: number[] = [];
  private startedAt = Date.now();

  reset(): void {
    this.ms.length = 0;
    this.picks.length = 0;
    this.pos.length = 0;
    this.startedAt = Date.now();
    this.shownAt = 0;
  }
  /** 問いを画面に出した */
  shown(): void {
    this.shownAt = Date.now();
  }
  /** index 番目の問いで、上から position 番目の選択肢を選んだ */
  picked(index: number, position: number): void {
    if (this.shownAt) this.ms[index] = (this.ms[index] ?? 0) + (Date.now() - this.shownAt);
    this.shownAt = 0;
    this.picks[index] = (this.picks[index] ?? 0) + 1;
    this.pos[index] = position;
  }
  /** 記録に足す分(途中から再開した問いは、時間が分からないので、入れない) */
  of(index: number): { pos?: number; ms?: number; chg?: number } {
    const out: { pos?: number; ms?: number; chg?: number } = {};
    if (this.pos[index] !== undefined) out.pos = this.pos[index];
    if (this.ms[index] !== undefined) out.ms = Math.min(600000, this.ms[index]!);
    if (this.picks[index] !== undefined) out.chg = Math.max(0, this.picks[index]! - 1);
    return out;
  }
  total(): number {
    return Math.min(3600000, Date.now() - this.startedAt);
  }
}

/**
 * 結果のあとに任意で聞く、職種と経験年数の枠。押さなくても、何も困らない場所に置く。
 * chip は、選択肢のボタンに付ける class(LPごとの見た目に合わせる)
 * 2027年1月3日: 答える方が少なかった(結果のいちばん下にあり、何のために聞くのかが伝わりにくかった)。
 * 結果の要点のすぐあとに置けるよう、枠を小さくし、聞く理由を先に書いた。「同じ職種の方とくらべる」とは書かない
 * (くらべられる件数がまだ無く、結果の画面でも「ほかの人との比較ではありません」と断っているため)
 */
export function attrBlockHtml(chip: string, muted: string, wrap = 'mt-10 border-t border-current/20 pt-6'): string {
  const row = (kind: string, legend: string, list: [string, string][]): string =>
    `<fieldset class="mt-4"><legend class="text-sm font-bold">${legend}</legend><div class="mt-2 flex flex-wrap gap-2">${list
      .map(([value, label]) => `<button type="button" class="js-diag-attr ${chip}" data-kind="${kind}" data-value="${value}" aria-pressed="false">${label}</button>`)
      .join('')}</div></fieldset>`;
  return `<section class="${wrap}" aria-labelledby="diag-attr-h">
    <h3 id="diag-attr-h" class="text-base font-bold">この診断を直すために、2つだけ教えてください(任意・2タップ)</h3>
    <p class="mt-2 text-xs leading-relaxed ${muted}">お仕事の種類や年数によって、つまずく場面が違うのかを調べています。分かったことは、問いと、結果の文を直すのに使います。お名前や連絡先とは、結びつきません。答えなくても、結果は変わりません。</p>
    ${row('job', 'お仕事の種類', JOBS)}
    ${row('years', '働きはじめてから', YEARS)}
    <p id="diag-attr-note" class="mt-3 min-h-5 text-xs ${muted}" role="status"></p>
  </section>`;
}

/** 職種・年数のボタンが押されたら、記録に足す。扱ったら true */
export function handleAttrClick(target: HTMLElement, rid: string): boolean {
  if (!target.classList.contains('js-diag-attr')) return false;
  const kind = target.dataset.kind ?? '';
  const value = target.dataset.value ?? '';
  target.parentElement?.querySelectorAll('.js-diag-attr').forEach((other) => other.setAttribute('aria-pressed', String(other === target)));
  const note = document.getElementById('diag-attr-note');
  // 2つとも選んだら、お礼だけにする(片方だけのときは、もう片方があることを伝える)
  const section = target.closest('section');
  const chosen = new Set([...(section?.querySelectorAll<HTMLElement>('.js-diag-attr[aria-pressed="true"]') ?? [])].map((el) => el.dataset.kind));
  if (note) note.textContent = chosen.size >= 2 ? 'ありがとうございます。2つとも、記録しました。' : 'ありがとうございます。記録しました。よければ、もう1つもお願いします。';
  if (rid) void postDiag('attr', { rid, [kind]: value });
  return true;
}
