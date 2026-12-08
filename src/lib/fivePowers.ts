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
}

export const POWER_FLOW: PowerStep[] = [
  { id: 'goal', name: '目標設定力', ask: 'どこへ行くのか' },
  { id: 'analysis', name: '現状分析力', ask: 'いま、どこにいるのか' },
  { id: 'strategy', name: '戦略思考力', ask: 'どの道で行くのか' },
  { id: 'solve', name: '問題解決力', ask: '詰まったら、どう抜くか' },
  { id: 'comm', name: 'コミュニケーション力', ask: 'それを、人にどう渡すか' },
];
