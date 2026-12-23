/**
 * 診断の設問(広告LP /lp/yoyuu/ と /lp/suhada/ で共用)。2026年12月9日 作り直し(ユーザー決定)。
 * 原稿と考え方: docs/content/lp-yoyuu.md の末尾「診断の作り直し」
 *
 * ねらいは2つ。
 *   1. 測り直したときに、答えを覚えていても点が上がらないようにする(Before/After を比べられるようにする)
 *   2. どれが高い点の答えかを、見ただけでは分からないようにする
 *
 * 作り方(心理測定の考え方にもとづく。ただし、この診断はまだ検証していない。サイトで「検証済み」とは書かない)
 *   - 形式は、場面を示して「自分ならどう動くか」を選ぶもの(状況判断テストの形)
 *   - 選択肢は3つとも、仕事の現場でふつうにある、まっとうな動き方にする(よく見せようとする答えの偏りを抑えるため)。
 *     いちばん丁寧・いちばん頑張る答えが、高い点とは限らない
 *   - 冗談の選択肢は、たまにだけ出す(2026年12月9日・ユーザー指示。持ち味を残すため)。5つの問いに用意し、
 *     1回の診断で出るのは1つまで。4つ目の選択肢として足すので、まっとうな3つの見分けにくさは変わらない(点は1)
 *   - 教示は「正解を当てる」ではなく「ふだんの自分に近いもの」
 *   - 選択肢の並びは毎回入れ替える(最初に見たものを選びやすい偏りを、設問ごとにならすため)
 *   - 1つの力につき4問を用意し、1回に2問を出す。測り直すときは、前回出なかった問いを先に出す
 *   - 点のつけ方は、その力の定義(講座で扱う型)にどれだけ近いかで 3・2・1。2 も「悪い答え」ではない
 *
 * 売り物にする前に要ること(未実施): 回答の記録(lp_diag_result の items)から、問いごとの選ばれ方・
 *   同じ力の問いどうしの一致・測り直しの安定を確かめる。問いを変えたら FORM_VERSION を上げる
 */
export type SkillId = 'goal' | 'analysis' | 'strategy' | 'solve' | 'comm';

export interface Question {
  /** 記録に残す名前(変えない。文を大きく変えるときは、新しい id で足す) */
  id: string;
  skill: SkillId;
  text: string;
  /** 2択の版で出す、短い問い(書かなければ text を出す) */
  ask?: string;
  /** 2択の版で出す、短い言葉の選択肢。[3点の動き方, 1点の動き方]。どちらも、現場でふつうにある動き方にする。
   *  (2026年12月24日・版4)1点のほうは、3択の「2点」の動き方から取る。片方が見るからに劣る2択にしない
   *  「|」は、札の中で行を分ける位置。1行は7字まで(スマホの札の幅に収めるため) */
  two: [string, string];
  /** [選択肢, 点数(3・2・1)]。長い版(受講する方の測定)で出す。画面では毎回並びを入れ替える */
  options: [string, number][];
  /** 冗談の選択肢(あれば、たまに4つ目として出す。1点) */
  joke?: string;
  /** 美容版の冗談(美容の言葉にする。筋トレ版の冗談をそのまま出すと、場違いになるため。5つすべてに書く) */
  jokeBeauty?: string;
}

/** 冗談の選択肢を、出題の order の中で表す添字(options の3つの次) */
export const JOKE_INDEX = 3;
/** 1回の診断で出す冗談の数の上限 */
export const JOKES_PER_FORM = 1;

/** 画面に出す選択肢(冗談を含む)。variant は、筋トレ版か美容版か */
export function optionsOf(question: Question, variant: 'yoyuu' | 'suhada' = 'yoyuu'): [string, number][] {
  const joke = variant === 'suhada' ? (question.jokeBeauty ?? question.joke) : question.joke;
  return joke ? [...question.options, [joke, 1]] : question.options;
}

/**
 * 2択の版(広告LPの診断。2026年12月23日・ユーザー決定)。
 * 3〜4択だと、読む字が多く、迷って途中でやめやすい。直感で答えられるよう、短い言葉の2択にした。
 *   - 選択肢は [3点の動き方, 1点の動き方]。左右の並びは、毎回入れ替える
 *   - 冗談の選択肢は、出さない(3つ目があると、2択にならないため)
 *   - 1つの力は2問なので、点数は 40・70・100 の3段階になる(前の版は5段階)。同点が増える
 *   - 長い版(受講する方の20問)は、これまでどおり3択
 */
export function twoOptions(question: Question): [string, number][] {
  return [
    [question.two[0], 3],
    [question.two[1], 1],
  ];
}

/**
 * 設問を変えたら上げる(端末に残した前回の記録と、集計の両方で、版を見分けるため)。3 = 2択の版(2026年12月23日)。
 * 4 = 2択の言葉を作り直した版(2026年12月24日。社外のレビューを受けて):
 *   - 1点のほうを、見るからに劣る動き方から、「別のやり方として妥当」な動き方に替えた(答えを読まれにくくする)
 *   - 「聞く」が高い点になる問いを減らした(目標設定力の goal-2 を、自分で合格の形を書く動き方に)。
 *     「聞く」は、高い点が3問(goal-1・comm-2・comm-3)、1点が3問(goal-3・analysis-1・analysis-3)でつり合う
 *   - クレームの問い(solve-4)は、「お客様にもう一度連絡」を1点にするのをやめた(現場では正しい動き方のため)
 */
export const FORM_VERSION = 4;
/** 長い版(受講する方の測定)の版。3択のまま。3 = クレームの問い(solve-4)の1点の選択肢を替えた(2026年12月24日) */
export const LONG_FORM_VERSION = 3;

export const ITEM_POOL: Question[] = [
  // ----- 目標設定力: 動く前に、期限と「どうなっていれば合格か」を決める -----
  {
    id: 'goal-1',
    skill: 'goal',
    text: '金曜の17時。上司から「月曜の朝までに、この資料を直しておいて」と言われた。',
    ask: '金曜の17時。「月曜の朝までに、直しておいて」と言われた。',
    two: ['どこまで直すか|聞く', '指摘を3つ|予想して直す'],
    options: [
      ['「どこを、どの程度まで直せば足りますか」と、その場で聞く', 3],
      ['指摘されそうな点を3つ予想してから、直し始める', 2],
      ['気になるところを洗い出し、全体を見直す', 1],
    ],
  },
  {
    id: 'goal-2',
    skill: 'goal',
    text: '上司から「この件、いい感じに進めといて」と言われた。',
    two: ['合格の形を|書いて見せる', 'たたき台を|早めに見せる'],
    options: [
      ['「来週の会議で使う想定で合っていますか」と、使い道と期限を確かめる', 3],
      ['半日でたたき台を作り、早めに見せて反応を見る', 2],
      ['上司が以前ほめていた資料を探し、その形に寄せて作る', 1],
    ],
    joke: '「いい感じ」を全力で想像し、渾身の超大作を仕上げる',
    jokeBeauty: '「いい感じ」を全力で想像し、フルメイクなみの超大作を仕上げる',
  },
  {
    id: 'goal-3',
    skill: 'goal',
    text: '「来月から、後輩の育成を担当して」と言われた。',
    two: ['3か月後の姿を|決める', '本人の希望を|聞く'],
    options: [
      ['「3か月後に、何ができていれば成功か」を、上司と決める', 3],
      ['後輩と1対1で話し、本人の希望を聞く', 2],
      ['自分が新人のころに助かったことを思い出し、教える順番を組む', 1],
    ],
  },
  {
    id: 'goal-4',
    skill: 'goal',
    text: '忙しい1週間が終わった。何が進んだのかは、はっきりしない。来週に向けて。',
    ask: '忙しい1週間が終わった。来週に向けて。',
    two: ['来週の合格を|1つ書く', 'やったことを|振り返る'],
    options: [
      ['来週の終わりに「これができていれば合格」と言えることを、1つ書く', 3],
      ['今週やったことを書き出して、時間の使い方を振り返る', 2],
      ['予定を詰めすぎないよう、空き時間を先に押さえる', 1],
    ],
  },
  // ----- 現状分析力: 思い込みではなく、事実(誰が・何件・いつ)から始める -----
  {
    id: 'analysis-1',
    skill: 'analysis',
    text: '先月より成果が落ちた。まず何をしますか。',
    ask: '先月より、成果が落ちた。',
    two: ['数字を分けて|探す', 'できる同僚に|違いを聞く'],
    options: [
      ['数字を相手別・週別に分けて、どこで落ちたのかを探す', 3],
      ['うまくいっている同僚に、やり方の違いを聞く', 2],
      ['先月から変えたことを思い出し、元に戻してみる', 1],
    ],
    joke: '気合いが足りなかったと結論し、早起きを誓う',
    jokeBeauty: 'お手入れが足りなかったと結論し、今夜は念入りにパックをする',
  },
  {
    id: 'analysis-2',
    skill: 'analysis',
    text: '明日の会議で「現場から不満が出ています」と報告する。その前に。',
    ask: '「現場から不満が出ています」と、報告する前に。',
    two: ['誰から何件か|数える', '2〜3人の話を|まとめる'],
    options: [
      ['誰から・何件・いつ出たのかを、数えておく', 3],
      ['強く言っていた2〜3人の話を、具体的にまとめておく', 2],
      ['不満の中身を整理し、対策の案を添えておく', 1],
    ],
  },
  {
    id: 'analysis-3',
    skill: 'analysis',
    text: 'お客様から「最近、対応が遅いですね」と言われた。',
    two: ['かかった日数を|調べる', '担当に事情を|聞く'],
    options: [
      ['直近の対応を見返し、どの件で何日かかったのかを確かめる', 3],
      ['担当したメンバーに、事情を聞いて回る', 2],
      ['まずお詫びし、今後は早く返すと伝える', 1],
    ],
  },
  {
    id: 'analysis-4',
    skill: 'analysis',
    text: '新しい施策を提案したい。上司は慎重な人だ。',
    ask: '慎重な上司に、新しい施策を提案したい。',
    two: ['自社の数字で|差を示す', '他社の事例を|集める'],
    options: [
      ['自社のいまの数字を調べ、どこに差があるのかを示す', 3],
      ['他社の成功事例を集めて、資料に入れる', 2],
      ['施策のよさが伝わるよう、効果の見込みを厚く書く', 1],
    ],
  },
  // ----- 戦略思考力: やることと、やらないことを決める -----
  {
    id: 'strategy-1',
    skill: 'strategy',
    text: 'やることが10個ある。時間は半分しかない。',
    ask: 'やることが10個。時間は半分しかない。',
    two: ['2〜3個に|絞る', '優先順位を|つけて順に'],
    options: [
      ['効果の大きい2〜3個に絞り、残りはやらないと決める', 3],
      ['優先順位をつけて、上から順に片づける', 2],
      ['短い時間で終わるものから片づけて、数を減らす', 1],
    ],
    joke: 'プロテインを飲んで、気合いで全部やる',
    jokeBeauty: 'シートマスクをして、気合いで全部やる',
  },
  {
    id: 'strategy-2',
    skill: 'strategy',
    text: '新しい仕事を任された。最初の30分で何をしますか。',
    ask: '新しい仕事を任された。最初の30分。',
    two: ['進め方を2案|比べる', '似た資料を|参考にする'],
    options: [
      ['ゴールから逆算して、進め方の案を2つ出して比べる', 3],
      ['過去の似た資料を探して、進め方を参考にする', 2],
      ['関係しそうな人に、ひととおり相談の連絡を入れる', 1],
    ],
  },
  {
    id: 'strategy-3',
    skill: 'strategy',
    text: 'すでに手いっぱいのところに、別の部署から頼まれごとが来た。',
    ask: '手いっぱいなのに、別の部署から頼まれた。',
    two: ['止めるか断るか|決める', 'できる時期を|答える'],
    options: [
      ['いまの仕事と比べて、どれかを止めるか、断るかを決める', 3],
      ['いまの仕事の期限を伝えたうえで、いつならできるかを答える', 2],
      ['相手との関係を考えて引き受け、空いた時間で進める', 1],
    ],
  },
  {
    id: 'strategy-4',
    skill: 'strategy',
    text: '半年かけた取り組みが、思ったほど成果につながっていない。',
    ask: '半年続けた取り組みの成果が、出ていない。',
    two: ['やめる条件を|決めて試す', 'やり方を変え|様子を見る'],
    options: [
      ['続ける条件とやめる条件を決めて、あと1か月だけ試す', 3],
      ['やり方を少し変えて、様子を見る', 2],
      ['ここまでの半年を無駄にしないよう、もう一段、力を入れる', 1],
    ],
  },
  // ----- 問題解決力: 起きたことの手前までさかのぼり、いちばん効く1か所を変える -----
  {
    id: 'solve-1',
    skill: 'solve',
    text: '同じミスが3回続いた。',
    two: ['手順そのものを|変える', '確認する人を|1人増やす'],
    options: [
      ['ミスが起きるまでの手順をたどり、手順そのものを変える', 3],
      ['チェックする人を、1人増やす', 2],
      ['本人と話し、注意する点を一緒に確かめる', 1],
    ],
    joke: '「次こそ気をつける」と、3回目の決意をする',
    jokeBeauty: '「次こそ気をつける」と誓い、気分を変えるために新作のリップを買う',
  },
  {
    id: 'solve-2',
    skill: 'solve',
    text: 'プロジェクトが遅れている。原因は5つありそうだ。',
    ask: 'プロジェクトが遅れている。原因は5つありそうだ。',
    two: ['いちばん効く|1つに集中', '5つに担当を|決める'],
    options: [
      ['いちばん遅れに効いている1つを見つけ、そこに集中する', 3],
      ['5つそれぞれに担当を決めて、対策を打つ', 2],
      ['遅れを取り戻すため、まず全員の作業時間を増やす', 1],
    ],
  },
  {
    id: 'solve-3',
    skill: 'solve',
    text: 'チームの残業が、なかなか減らない。',
    two: ['1週間、時間を|記録する', '定時で帰る日を|決める'],
    options: [
      ['何に時間がかかっているかを1週間記録し、いちばん長い作業を見直す', 3],
      ['定時で帰る曜日を決めて、全員で守る', 2],
      ['1人ひとりに、効率よく進める工夫を考えてもらう', 1],
    ],
  },
  {
    id: 'solve-4',
    skill: 'solve',
    text: 'お客様からのクレームに、対応し終えた。そのあと。',
    ask: 'クレームの対応が、終わった。そのあと。',
    two: ['やり方を|1か所変える', '経緯を共有し|注意を促す'],
    options: [
      ['起きた流れを最初からたどり、やり方を1か所変える', 3],
      ['経緯をまとめてチームに共有し、注意を呼びかける', 2],
      ['担当した本人に、次は気をつけるよう伝える', 1],
    ],
  },
  // ----- コミュニケーション力: 結論から話す。相手の引っかかりを、先に聞く -----
  {
    id: 'comm-1',
    skill: 'comm',
    text: '部長に「で、結論は?」と言われた。',
    two: ['結論と理由を|言い直す', '要点を3つに|絞って話す'],
    options: [
      ['「結論はAです。理由は2つあります」と言い直す', 3],
      ['要点を3つに絞って、もう一度説明する', 2],
      ['背景から順に、さっきより短く説明し直す', 1],
    ],
  },
  {
    id: 'comm-2',
    skill: 'comm',
    text: '自分の案に、先輩が反対してきた。',
    two: ['気になる点を|聞く', '持ち帰って|案を直す'],
    options: [
      ['「どこが気になりますか」と聞き、懸念を先に確かめる', 3],
      ['反対された点を持ち帰り、案を直して出し直す', 2],
      ['根拠を足して、その場でもう一度説明する', 1],
    ],
    joke: '「たしかに」と引き下がり、帰り道で完璧な反論を思いつく',
    jokeBeauty: '「たしかに」と引き下がり、湯船の中で完璧な反論を思いつく',
  },
  {
    id: 'comm-3',
    skill: 'comm',
    text: '後輩が「この仕事、難しいです」と言ってきた。',
    two: ['どの場面でか|聞く', '手順に分けて|説明し直す'],
    options: [
      ['「例えば、どの場面で?」と、具体的なところを聞く', 3],
      ['進め方を、手順に分けて説明し直す', 2],
      ['自分が同じ仕事でつまずいたときの話をする', 1],
    ],
  },
  {
    id: 'comm-4',
    skill: 'comm',
    text: '忙しい上司に、5分だけ時間をもらえた。相談したいことは3つある。',
    ask: '忙しい上司に、5分もらえた。相談は3つある。',
    two: ['1つだけ|最初に言う', '経緯を1分で|伝えてから'],
    options: [
      ['いちばん決めてほしい1つを最初に言い、残りは資料で渡す', 3],
      ['経緯を1分で伝えてから、相談に入る', 2],
      ['3つを手短に、順番に話す', 1],
    ],
  },
];

/**
 * 1回の診断で出す力の順番(1つの力を2問ずつ・全10問)。最初は、LPの見出しと同じ「話す場面」から入る。
 * 2026年12月8日までの固定10問も、この順番だった(端末に残っている古い記録の点数を、力ごとに戻すのに使う)
 */
export const FORM_SKILLS: SkillId[] = ['comm', 'goal', 'analysis', 'strategy', 'solve', 'goal', 'analysis', 'strategy', 'solve', 'comm'];
export const FORM_LENGTH = FORM_SKILLS.length;

/** 1回分の出題(どの問いを、選択肢をどの並びで出したか) */
export interface FormItem {
  id: string;
  /** options の添字の並び */
  order: number[];
}

export const itemById = (id: string): Question | undefined => ITEM_POOL.find((item) => item.id === id);

function shuffled<T>(list: T[], random: () => number): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * 1回分の出題を作る。seen(前回出た問いの id)にないものを先に選ぶ。
 * 1つの力に4問あるので、2回目は、前回と1問も重ならない
 */
export function buildForm(seen: string[] = [], random: () => number = Math.random): FormItem[] {
  const queues = new Map<SkillId, Question[]>();
  for (const skill of new Set(FORM_SKILLS)) {
    const own = shuffled(
      ITEM_POOL.filter((item) => item.skill === skill),
      random,
    );
    queues.set(skill, [...own.filter((item) => !seen.includes(item.id)), ...own.filter((item) => seen.includes(item.id))]);
  }
  const picked = FORM_SKILLS.map((skill) => queues.get(skill)!.shift()!);
  // 2択。左右の並びを、問いごとに入れ替える(order は twoOptions の添字)
  return picked.map((question) => ({ id: question.id, order: shuffled([0, 1], random) }));
}

/** 出題として成り立っているか(端末に残した途中の記録を読むときに確かめる) */
export function isValidForm(form: unknown): form is FormItem[] {
  if (!Array.isArray(form) || form.length !== FORM_LENGTH) return false;
  return form.every((item, index) => {
    if (!item || typeof item !== 'object') return false;
    const { id, order } = item as FormItem;
    const question = typeof id === 'string' ? itemById(id) : undefined;
    if (!question || question.skill !== FORM_SKILLS[index] || !Array.isArray(order)) return false;
    return [...order].sort().join() === '0,1';
  });
}

/** 1つの力は2問・各3〜1点。合計2〜6点を、40〜100の点数に直す(5つで500点満点)。2択の版では、合計は2・4・6点(40・70・100点) */
export function toPower(raw: number): number {
  return 40 + (Math.min(6, Math.max(2, raw)) - 2) * 15;
}

/** answers[i] は、FORM_SKILLS[i] の力の問いで選んだ点数。答えていない問いは1点として数える */
export function powersOf(answers: number[]): Record<SkillId, number> {
  const raw: Record<SkillId, number> = { goal: 0, analysis: 0, strategy: 0, solve: 0, comm: 0 };
  FORM_SKILLS.forEach((skill, index) => {
    raw[skill] += answers[index] ?? 1;
  });
  return {
    goal: toPower(raw.goal),
    analysis: toPower(raw.analysis),
    strategy: toPower(raw.strategy),
    solve: toPower(raw.solve),
    comm: toPower(raw.comm),
  };
}

/**
 * 前回との差を、どう読むか。1つの力は2問・2択なので、30点は1問ぶんの差で、問いが変わっただけでも動く。
 * 60点(2問とも変わった)の差を、変化の目安にする。2択にする前(2026年12月23日まで)は、15点と30点だった
 */
export const STEP = 30;
export const CHANGE_THRESHOLD = 60;

/*
 * ===== 長い版(受講する方の測定。2026年12月12日) =====
 * 20問すべてを出す。1つの力を4問で測るので、点の刻みが細かくなる(9段階)。
 * 冗談の選択肢は出さない。5問ごとに、5つの力を1問ずつ出す(同じ力の問いが続かないようにする)。
 */
export const LONG_ROUNDS = 4;
const LONG_ORDER: SkillId[] = ['comm', 'goal', 'analysis', 'strategy', 'solve'];
export const LONG_LENGTH = LONG_ORDER.length * LONG_ROUNDS;

export function buildLongForm(random: () => number = Math.random): FormItem[] {
  const queues = new Map<SkillId, Question[]>();
  for (const skill of LONG_ORDER) {
    queues.set(
      skill,
      shuffled(
        ITEM_POOL.filter((item) => item.skill === skill),
        random,
      ),
    );
  }
  const out: FormItem[] = [];
  for (let round = 0; round < LONG_ROUNDS; round++) {
    for (const skill of LONG_ORDER) {
      const question = queues.get(skill)!.shift()!;
      out.push({ id: question.id, order: shuffled([0, 1, 2], random) });
    }
  }
  return out;
}

export function isValidLongForm(form: unknown): form is FormItem[] {
  if (!Array.isArray(form) || form.length !== LONG_LENGTH) return false;
  const ids = new Set<string>();
  for (const item of form) {
    if (!item || typeof item !== 'object') return false;
    const { id, order } = item as FormItem;
    if (typeof id !== 'string' || !itemById(id) || ids.has(id) || !Array.isArray(order)) return false;
    if ([...order].sort().join() !== '0,1,2') return false;
    ids.add(id);
  }
  return true;
}

/** 長い版: 1つの力は4問・各3〜1点。合計4〜12点を、40〜100の点数に直す(短い版と同じ物差し) */
export function toPowerLong(raw: number): number {
  return 40 + Math.round((Math.min(12, Math.max(4, raw)) - 4) * 7.5);
}

/** 長い版で、変化の目安にする差(2段階ぶん) */
export const LONG_CHANGE_THRESHOLD = 15;

/** 問いの id と点から、5つの力の点数を出す(短い版・長い版のどちらも。サーバーでの確かめにも使う) */
export function powersFromItems(items: { id: string; pick: number }[]): Record<SkillId, number> | null {
  const raw: Record<SkillId, number> = { goal: 0, analysis: 0, strategy: 0, solve: 0, comm: 0 };
  const count: Record<SkillId, number> = { goal: 0, analysis: 0, strategy: 0, solve: 0, comm: 0 };
  for (const { id, pick } of items) {
    const question = itemById(id);
    if (!question || ![1, 2, 3].includes(pick)) return null;
    raw[question.skill] += pick;
    count[question.skill]++;
  }
  const per = count.goal;
  if ((per !== 2 && per !== 4) || Object.values(count).some((n) => n !== per)) return null;
  const convert = per === 2 ? toPower : toPowerLong;
  return {
    goal: convert(raw.goal),
    analysis: convert(raw.analysis),
    strategy: convert(raw.strategy),
    solve: convert(raw.solve),
    comm: convert(raw.comm),
  };
}
