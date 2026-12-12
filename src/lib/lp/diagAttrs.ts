/** 職種・経験年数(結果のあとに、任意で聞く)。値は記録に残るので、変えない。サーバーと画面の両方で使う */
export const JOBS: [string, string][] = [
  ['sales', '営業'],
  ['plan', '企画・マーケティング'],
  ['office', '事務・管理'],
  ['tech', '技術・開発'],
  ['service', '接客・サービス'],
  ['other', 'その他'],
];
export const YEARS: [string, string][] = [
  ['y3', '3年目まで'],
  ['y9', '4〜9年目'],
  ['y10', '10年目から'],
];

/** 5つの力の並び(仕事が進む順)と名前。記録の s_goal 〜 s_comm も、この順 */
export const SKILL_KEYS = ['goal', 'analysis', 'strategy', 'solve', 'comm'] as const;
export type SkillKey = (typeof SKILL_KEYS)[number];
export const SKILL_NAMES: Record<SkillKey, string> = {
  goal: '目標設定力',
  analysis: '現状分析力',
  strategy: '戦略思考力',
  solve: '問題解決力',
  comm: 'コミュニケーション力',
};

/** 修了後の変化を聞く問い(受講する方の測定ページ)。値は記録に残るので、変えない */
export const FOLLOW_QUESTIONS: { key: 'ask' | 'scope' | 'use'; text: string; options: [string, string][] }[] = [
  {
    key: 'ask',
    text: '「で、結論は?」と聞き返されることは、受ける前とくらべて。',
    options: [
      ['up', '減った'],
      ['same', '変わらない'],
      ['down', '増えた'],
      ['unknown', '分からない'],
    ],
  },
  {
    key: 'scope',
    text: '任される仕事の範囲は、受ける前とくらべて。',
    options: [
      ['up', '広がった'],
      ['same', '変わらない'],
      ['down', '狭まった'],
      ['unknown', '分からない'],
    ],
  },
  {
    key: 'use',
    text: '講座で扱った型を、いまの仕事で。',
    options: [
      ['up', '週に何度も使う'],
      ['same', 'ときどき使う'],
      ['down', 'ほとんど使わない'],
      ['unknown', '分からない'],
    ],
  },
];
