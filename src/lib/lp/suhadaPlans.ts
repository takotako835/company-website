// 美容版LP(/lp/suhada/)のコースと講座。料金・回数・条件は /lp/yoyuu/ と同じ(yoyuuPlans.ts を読み込む)。
// 変えているのは、筋トレのたとえを使っていた言い回しだけ。料金を変えるときは yoyuuPlans.ts を直す
import { PLANS as BASE_PLANS, SESSIONS as BASE_SESSIONS, type Plan } from './yoyuuPlans';

export { ALTERNATIVES, CASES, CASES_NOTE, COURSE_TIME, PER_MONTH_NOTE, PRICE_BASIS, WHY_ONE_ON_ONE, SESSION_OF_SKILL, formatYen, perMonth, planTerms } from './yoyuuPlans';

// 筋トレのたとえを使っている行だけ、美容の言葉に言い換える(見出し・一言・「こういう方に」の1行目)
const words: Record<Plan['id'], { headline: string; lead: string; firstFor?: string }> = {
  basic: { headline: '基本のベースを、整える', lead: '自己流を、いったん基本の手順に整える2か月です。' },
  practice: {
    headline: 'ベースを、仕事の場面で活かす',
    lead: '習った型を、実際の仕事で使って、直す。それを4か月、繰り返します。',
    firstFor: '自己流のケアは続かなかったのに、プロに見てもらうと続いた',
  },
  dedicated: {
    headline: '大事な日に向けて、仕上げる',
    lead: '大事な予定の日から逆算して整えるように、仕事の本番に向けて仕上げる6か月です。',
  },
};
export const PLANS: Plan[] = BASE_PLANS.map((plan) => {
  const w = words[plan.id];
  return {
    ...plan,
    headline: w.headline,
    lead: w.lead,
    forWhom: w.firstFor ? [w.firstFor, ...plan.forWhom.slice(1)] : plan.forWhom,
  };
});

// 第1回の題材は、講座では「食事のあとの皿洗い」。このLPでは「朝の支度」に置き換えている
export const SESSIONS = BASE_SESSIONS.map((session, index) =>
  index === 0
    ? {
        ...session,
        hook: '朝の支度を、3つに分けてみてください',
        body: '分けてみると、いちばん迷う工程が見えてきます。仕事も同じように分けて、いちばん弱いところを1つ見つけます。',
      }
    : session,
);
