/**
 * 「なぜ、この5つの力なのか」の説明に使う並び。原稿: docs/content/portable-skills.md §5
 *
 * 5つは能力の一覧ではなく、仕事1件が進む順番(2026年12月8日 代表に確認済み)。
 * 1つ抜けると次へ進めないので、5つになる。
 * id と名前は、診断(src/lib/lp/yoyuuDiag.ts・suhadaDiag.ts)の SKILLS と同じ。名前を変えるときは3か所とも直す
 */
export interface PowerStep {
  id: 'goal' | 'analysis' | 'strategy' | 'solve' | 'comm';
  name: string;
  /** その力が答える問い */
  ask: string;
  /** 図の中の短い呼び名 */
  mark: string;
  /** 筋トレにあてはめると(診断のタイプ名の一言にもとづく) */
  gym: string;
  /** 美容にあてはめると(同上) */
  beauty: string;
}

export const POWER_FLOW: PowerStep[] = [
  { id: 'goal', name: '目標設定力', ask: 'どこへ、行くのか', mark: '行き先', gym: '大会の日を決めて、逆算する。', beauty: '予定の日を決めて、逆算する。' },
  { id: 'analysis', name: '現状分析力', ask: 'いま、どこにいるのか', mark: 'いま', gym: '体組成を測ってから、メニューを決める。', beauty: '肌を知ってから、塗るものを決める。' },
  { id: 'strategy', name: '戦略思考力', ask: 'どの道で、行くのか', mark: '道', gym: '全部は食べない。効くものだけを入れる。', beauty: '全部は塗らない。効くものだけを残す。' },
  { id: 'solve', name: '問題解決力', ask: '詰まったら、どう抜くか', mark: '詰まり', gym: '重さを足す前に、フォームを直す。', beauty: '隠すより、生活を直す。' },
  { id: 'comm', name: 'コミュニケーション力', ask: 'それを、人にどう渡すか', mark: '渡す', gym: '鍛えた体も、見せ方で伝わり方が変わる。', beauty: '着たい服より、その場に合う服を選ぶ。' },
];
