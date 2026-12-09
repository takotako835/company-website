// 美容版LP(/lp/suhada/)のコースと講座。料金・回数・条件は /lp/yoyuu/ と同じ(yoyuuPlans.ts を読み込む)。
// 変えているのは、筋トレのたとえを使っていた言い回しだけ。料金を変えるときは yoyuuPlans.ts を直す
import { PLANS as BASE_PLANS, SESSIONS as BASE_SESSIONS, type Plan } from './yoyuuPlans';

export { ALTERNATIVES, CASES, CASES_NOTE, PER_MONTH_NOTE, SESSION_OF_SKILL, formatYen, perMonth, planTerms } from './yoyuuPlans';

const headlines: Record<Plan['id'], string> = {
  basic: '基本のベースを、整える',
  practice: 'ベースを、仕事の場面で活かす',
  dedicated: 'あなたの課題に、長く伴走する',
};
export const PLANS: Plan[] = BASE_PLANS.map((plan) => ({ ...plan, headline: headlines[plan.id] }));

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
