/**
 * 広告LP /lp/suhada/(美容版)の「仕事の素肌力」診断。設問の中身・配点・5つの力は /lp/yoyuu/ と同じで、言い回しだけ美容に合わせてある。
 * 原稿: docs/content/lp-suhada.md(もとは lp-yoyuu.md §18)
 *
 * 5つの力は、当社が講座で扱うポータブルスキルにもとづく
 * (/portable-skills/ の4つ+ワークショップ・ブートキャンプで扱うコミュニケーション)。
 * 点数は本人の回答だけから出す。他人との比較や順位は出さない(根拠となるデータがないため)。
 * 文面はユーモアを交えるが、読み手を見下す言い方はしない(笑う対象は「あるある」な行動で、人ではない)
 */
export type SkillId = 'goal' | 'analysis' | 'strategy' | 'solve' | 'comm';

export interface Skill {
  id: SkillId;
  /** 力の名前。LINEに引き渡すキーワード「素肌力診断：◯◯力」にも使う(変えるときはLINE側の設定も変える) */
  name: string;
  /**
   * その力がいちばん高かった人のタイプ名。仕事の言葉で言う(診断の名前が「仕事の…」なので、答えも仕事の話にする)。
   * 筋トレ版・美容版で同じ名前。2026年12月9日 変更(それまでは「引き算の食事管理型」のように、たとえだけの名前だった)
   */
  type: string;
  /** タイプ名を2行に組むときの、1行目(残りが2行目)。type の先頭と一致させる */
  typeHead: string;
  /** タイプ名に添える、たとえの一言(「美容でいえば、」に続く文) */
  typeLike: string;
  /** 武器のときに「こういうこと、ありませんか」と見せる場面(想定。断定ではなく問いかけとして出す) */
  strengthScenes: [string, string];
  /** 伸びしろのときに見せる場面(同上) */
  growScenes: [string, string];
  what: string;
  strength: string;
  /** 伸びしろだったときの一言 */
  growQuip: string;
  grow: string;
  /** 鍛えたあとの場面(できるようになること) */
  after: string;
  /** 結果画面で見せる最初の一歩 */
  step1: string;
  /** 「いつ、試しますか」の選択肢。step1 のきっかけ(〜したら)に合う場面にする */
  when: [string, string, string];
  /** LINEで届ける続き(題だけを結果画面に出す) */
  next: [string, string];
}

export const SKILLS: Skill[] = [
  {
    id: 'goal',
    name: '目標設定力',
    type: 'ゴールから逆算するタイプ',
    typeHead: 'ゴールから',
    typeLike: '予定の日から逆算して整える人。',
    what: 'どこへ向かうかを、先に決める力',
    strengthScenes: ['頼まれごとを受けると、「これ、いつまでですか」と先に聞いている。', '何を決める場なのか分からない会議だと、落ち着かない。'],
    growScenes: ['言われたとおりに作ったのに、「そうじゃないんだよな」と返される。', '一日中忙しかったのに、何が進んだのかを説明できない。'],
    strength:
      '「どこへ向かうか」を先に決められる人です。期限と合格ラインを自分から確かめにいけるので、やり直しが少なく、まわりも動きやすくなります。',
    growQuip: 'いつまでに、どうなりたいかを決めずに、新作を買い足している。',
    grow: 'ゴールがあいまいなまま走り出すと、努力の量のわりに評価が伸びません。「いい感じに」を自分の言葉で言い直せるようになると、ほかの力が同じ方向を向きます。',
    after: '「金曜までに、A4で1枚、たたき台でいいですか」と、その場で確かめられるようになります。',
    when: ['次に頼まれごとを受けたとき', '今日の打ち合わせで', '明日の最初の依頼で'],
    step1: '頼まれごとを受けたら、その場で「いつまでに、どうなっていれば合格ですか」と1回だけ聞く。',
    next: ['合格ラインを数字に直す、3つの聞き方', '上司の「いい感じに」を言い直す型'],
  },
  {
    id: 'analysis',
    name: '現状分析力',
    type: 'まず数字で確かめるタイプ',
    typeHead: 'まず数字で',
    typeLike: '肌を診断してから塗るものを決める人。',
    what: '思い込みではなく、事実から始める力',
    strengthScenes: ['「たぶん」で話が進みそうになると、数字を確かめたくなる。', '報告のたびに、「ちなみに件数は」と足している。'],
    growScenes: ['「みんな言っています」と言って、「誰が?」と聞き返される。', '頑張ったのに、的が外れていたことがある。'],
    strength:
      '思い込みではなく、事実から話を始められる人です。「みんな」「いつも」を数字と固有名詞に直せるので、相手が誰でも話が通りやすくなります。',
    growQuip: '肌質を調べずに、高い美容液を塗っている。',
    grow: '事実を確かめる前に動くと、頑張る場所がずれます。数字を分けて見るくせがつくと、打ち手が的を外しにくくなります。',
    after: '「みんなって誰?」と聞かれても、誰が・何件・いつ、で返せるようになります。',
    when: ['次の報告で', '今日のチャットで', '明日の会議で'],
    step1: '「みんな」「いつも」「かなり」と言いかけたら、誰が・何件・いつ、に言い直す。',
    next: ['数字を「分けて」見る、最初の切り口3つ', '事実と意見を分けて報告する型'],
  },
  {
    id: 'strategy',
    name: '戦略思考力',
    type: 'やらないことを決めるタイプ',
    typeHead: 'やらないことを',
    typeLike: 'スキンケアを引き算で決める人。',
    what: 'やることと、やらないことを決める力',
    strengthScenes: ['やることリストから、平気で項目を消せる。', '「それ、いまやる必要ありますか」と言える。'],
    growScenes: ['全部に手をつけて、どれも終わっていない。', '頼まれると、断れずに引き受けてしまう。'],
    strength:
      '「全部はやらない」と決められる人です。効くところに力を集められるので、同じ時間でも成果の出方が変わります。',
    growQuip: '話題の美容液を、全部重ねている。',
    grow: '全部を同じ力でやろうとすると、いちばん大事なことに時間が残りません。「やらないこと」を決められるようになると、余裕が生まれます。',
    after: '「今週は、この2つに絞ります」と、自分から言えるようになります。',
    when: ['今日の終わりに', '明日の朝いちばんに', '月曜の朝に'],
    step1: '今週のやることを書き出し、効果の大きい上位3つに丸をつける。残りには「後回し」と書く。',
    next: ['ゴールから逆算して、進め方の案を2つ作る型', '「やらないこと」を上司と合意する言い方'],
  },
  {
    id: 'solve',
    name: '問題解決力',
    type: '原因から直すタイプ',
    typeHead: '原因から',
    typeLike: '隠すより生活から治す人。',
    what: 'いちばん効いている原因を見つけて、直す力',
    strengthScenes: ['同じミスを見ると、やり方そのものを直したくなる。', '「なぜ?」を重ねて、まわりに少し面倒がられる。'],
    growScenes: ['「次から気をつけます」を、今月もう言った。', '対策をいくつも打ったのに、状況が変わらない。'],
    strength:
      '起きたことの手前までさかのぼれる人です。気合いではなく仕組みで直すので、同じ問題がくり返しません。',
    growQuip: '肌荒れを、コンシーラーで隠し続けている。',
    grow: '目の前の火消しを続けると、同じ火事が何度も起きます。いちばん効いている原因を1つ指せるようになると、少ない手数で状況が動きます。',
    after: '「詰まっているのは、ここです」と、1つ指させるようになります。',
    when: ['次に困りごとが起きたとき', '今日の振り返りで', '今週の金曜に'],
    step1: '困りごとが起きたら、「なぜ」を3回くり返してメモに書く。',
    next: ['原因が5つあるとき、いちばん効く1つを選ぶ基準', '「気をつけます」を「仕組みを変えます」に変える型'],
  },
  {
    id: 'comm',
    name: 'コミュニケーション力',
    type: '相手に合わせて伝えるタイプ',
    typeHead: '相手に合わせて',
    typeLike: 'TPOで服を選ぶ人。',
    what: '相手が知りたい順番で、伝える力',
    strengthScenes: ['「結論から言うと」が、口ぐせになっている。', '反対されると、言い返す前に理由を聞きたくなる。'],
    growScenes: ['丁寧に説明したのに、「で、結論は?」と言われる。', '帰り道に、言うべきだった一言を思いつく。'],
    strength:
      '相手が知りたい順番で話せる人です。結論から置き、反対意見には先に耳を傾けられるので、格上の相手とも対話になります。',
    growQuip: 'いい服なのに、場に合っていない。',
    grow: '考えは合っているのに、伝える順番で損をしています。結論を先に置けるようになると、いまある力がそのまま評価に変わります。',
    after: '部長の「で、結論は?」に、ひと言めで返せるようになります。',
    when: ['次の報告で', '明日の朝会で', '今日のチャットで'],
    step1: '次の報告を「結論は◯◯です。理由は2つあります」の一文で始める。',
    next: ['「で、結論は?」と言われたときの立て直し方', '反対されたときに、まず聞く一言'],
  },
];

export interface Question {
  skill: SkillId;
  text: string;
  /** [選択肢, 点数(3・2・1)]。並び順は、最初がいつも高得点にならないようにばらしてある */
  options: [string, number][];
}

export const QUESTIONS: Question[] = [
  {
    skill: 'comm',
    text: '部長に「で、結論は?」と言われた。',
    options: [
      ['最初からもう一度、今度はゆっくり説明する', 1],
      ['「結論はAです。理由は2つあります」と返す', 3],
      ['「えーっと」で3秒かせぎ、要点をまとめ直す', 2],
    ],
  },
  {
    skill: 'goal',
    text: '上司から「この件、いい感じに進めといて」と言われた。',
    options: [
      ['とりあえず作り、途中で見せて様子をうかがう', 2],
      ['「いい感じ」を全力で想像し、渾身の超大作を仕上げる', 1],
      ['「いつまでに、どうなっていれば合格ですか」と確かめる', 3],
    ],
  },
  {
    skill: 'analysis',
    text: '先月より成果が落ちた。まず何をしますか。',
    options: [
      ['数字を分けて、どこが落ちたのかを確かめる', 3],
      ['気合いが足りなかったと結論し、早起きを誓う', 1],
      ['心当たりのある原因から、ひとまず手を打つ', 2],
    ],
  },
  {
    skill: 'strategy',
    text: 'やることが10個ある。時間は半分しかない。',
    options: [
      ['シートマスクをして、気合いで全部やる', 1],
      ['優先順位をつけて、上から順に片づける', 2],
      ['効果の大きい2〜3個に絞り、残りは捨てる', 3],
    ],
  },
  {
    skill: 'solve',
    text: '同じミスが3回続いた。',
    options: [
      ['チェックの回数を増やす', 2],
      ['なぜ起きるのかをさかのぼり、仕組みを変える', 3],
      ['「次こそ気をつける」と、3回目の決意をする', 1],
    ],
  },
  {
    skill: 'goal',
    text: 'スキンケアでたとえると、いまの仕事の目標はどれに近いですか。',
    options: [
      ['「3か月後の予定までに、肌荒れを治す」のように、期限と目的がある', 3],
      ['「きれいになりたい」という気持ちはある', 2],
      ['今日もなんとなく新作を買った、という状態', 1],
    ],
  },
  {
    skill: 'analysis',
    text: '会議で「現場はみんな困っています」と報告した。「みんなって誰?」と聞かれたら。',
    options: [
      ['「みんなは、みんなです」と押し切る', 1],
      ['2〜3人の顔は浮かぶ', 2],
      ['誰が、何件、いつ困ったかをすぐ言える', 3],
    ],
  },
  {
    skill: 'strategy',
    text: '新しい仕事を任された。最初の30分で何をしますか。',
    options: [
      ['過去の似た資料を探して、型をまねる', 2],
      ['ゴールから逆算して、進め方の案を2つ考える', 3],
      ['資料の表紙のデザインに、こだわり始める', 1],
    ],
  },
  {
    skill: 'solve',
    text: 'プロジェクトが遅れている。原因は5つありそうだ。',
    options: [
      ['いちばん効いている1つを見つけ、そこから手を打つ', 3],
      ['まず残業する。考えるのは、そのあと', 1],
      ['5つ全部に、少しずつ対策を打つ', 2],
    ],
  },
  {
    skill: 'comm',
    text: '自分の案に、先輩が反対してきた。',
    options: [
      ['自分の案のよさを、もう一度、熱く語る', 2],
      ['「たしかに」と引き下がり、帰り道で完璧な反論を思いつく', 1],
      ['「どこが気になりますか」と聞き、懸念を先に確かめる', 3],
    ],
  },
];

/** 1つの力は2問・各3〜1点。合計2〜6点を、40〜100の点数に直す(5つで500点満点) */
export function toPower(raw: number): number {
  return 40 + (Math.min(6, Math.max(2, raw)) - 2) * 15;
}

/** 合計点に添える所見。点が低くても、けなさない */
export function verdict(total: number): string {
  if (total >= 440) return '中身も、かなり整っています。残っているのは、仕上げだけです。';
  if (total >= 350) return '土台はできています。手を入れるところを決めれば、まだ伸びます。';
  if (total >= 260) return 'スキンケアでいえば、いちばん変化が出る時期です。';
  return '正直に答えた人の数字です。ここからが、いちばん伸びます。';
}

/** 設問の途中で出す一言(done = 答え終えた問いの数、total = 全問数) */
export function cheer(done: number, total: number): string {
  const left = total - done;
  if (left === 1) return 'あと1問です';
  if (left <= 3) return `あと${left}問`;
  if (done >= Math.ceil(total / 2)) return '折り返しました。いいペースです';
  return '深く考えず、直感でどうぞ';
}

export interface DiagResult {
  powers: Record<SkillId, number>;
  total: number;
  /** いちばんの武器(同点のときは SKILLS の並び順で先のもの) */
  best: Skill;
  /** 伸びしろ(同点のときは SKILLS の並び順で後ろのもの。best と重ならないようにする) */
  grow: Skill;
}

/** answers[i] は QUESTIONS[i] で選んだ選択肢の点数 */
export function score(answers: number[]): DiagResult {
  const raw: Record<SkillId, number> = { goal: 0, analysis: 0, strategy: 0, solve: 0, comm: 0 };
  QUESTIONS.forEach((question, index) => {
    raw[question.skill] += answers[index] ?? 1;
  });
  const powers = Object.fromEntries(SKILLS.map((skill) => [skill.id, toPower(raw[skill.id])])) as Record<
    SkillId,
    number
  >;
  let best = SKILLS[0]!;
  let grow = SKILLS[SKILLS.length - 1]!;
  for (const skill of SKILLS) {
    if (powers[skill.id] > powers[best.id]) best = skill;
  }
  for (const skill of [...SKILLS].reverse()) {
    if (skill.id !== best.id && powers[skill.id] < powers[grow.id]) grow = skill;
  }
  if (grow.id === best.id) grow = SKILLS.find((skill) => skill.id !== best.id)!;
  return { powers, total: SKILLS.reduce((sum, skill) => sum + powers[skill.id], 0), best, grow };
}

/** 結果画面と結果シートで使う言葉。点数に合わせて言い方を変える */
export interface ResultWords {
  /** 見出しを1文で言ったもの(「あなたは「◯◯タイプ」です」など) */
  typeHeading: string;
  /** タイプ名。決まっていないときは空 */
  typeName: string;
  /** 見出しの前置き(「あなたは、」「あなたの」) */
  typeLead: string;
  /** 見出しを2行に組むときの1行目・2行目 */
  typeLines: [string, string];
  /** たとえの札(「美容でいえば」)。出さないときは空 */
  likeLabel: string;
  /** たとえの一言。タイプが決まっていないときは、その説明 */
  typeQuip: string;
  /** どの力から決めたタイプか(根拠の一文)。出さないときは空 */
  typeBasis: string;
  /** 友だちに共有するときの文 */
  shareText: string;
  bestLabel: string;
  bestHeading: string;
  bestBody: string;
  bestScenes: string[];
  growLabel: string;
  growHeading: string;
  /** 空なら出さない */
  growQuip: string;
  growBody: string;
  growScenes: string[];
  /** 空なら出さない */
  growReassure: string;
  /** 同じ点数の力が複数あるときの断り書き。なければ空 */
  tieNote: string;
}

/** 5つの力が同じ点数で、どれも高いときのタイプ名(並び順で先頭のタイプ名を出さない) */
export const BALANCED_TYPE = { type: '5つを偏りなく使えるタイプ', typeHead: '5つを偏りなく', typeLike: '全体をまんべんなく整えてある人。' };

/** たとえの札(タイプ名の下に「美容でいえば、◯◯な人。」と添える) */
export const LIKE_LABEL = '美容でいえば';

/**
 * 点数と文面が食い違わないようにする。
 * - いちばん高い力が55点以下のときは、タイプ名も「強み」も言い切らない(まだ飛び抜けていないため)
 * - 5つとも同じ点数のときは、どれか1つを強みと呼ばない
 * - 伸びしろの力が85点以上のときは、弱いところとして書かない(十分に高いため)
 * - いちばん上、またはいちばん下に同じ点数の力が複数あるときは、その中から選んだことを断る
 */
export function resultWords(result: DiagResult): ResultWords {
  const { best, grow, powers } = result;
  const values = SKILLS.map((skill) => powers[skill.id]);
  const top = Math.max(...values);
  const bottom = Math.min(...values);
  const allEqual = top === bottom;
  const tie = values.filter((value) => value === top).length > 1 || values.filter((value) => value === bottom).length > 1;
  const bestStrong = powers[best.id] >= 70;
  const growHigh = powers[grow.id] >= 85;
  const picked = !bestStrong ? null : allEqual ? BALANCED_TYPE : best;
  const typeName = picked ? picked.type : '';
  return {
    typeHeading: typeName ? `あなたは「${typeName}」です` : 'あなたのタイプは、まだ決まっていません',
    typeName,
    typeLead: picked ? 'あなたは、' : 'あなたの',
    typeLines: picked ? [picked.typeHead, picked.type.slice(picked.typeHead.length)] : ['タイプは、まだ', '決まっていません'],
    likeLabel: picked ? LIKE_LABEL : '',
    typeQuip: picked ? picked.typeLike : '飛び抜けた力が、まだ出ていない状態です。ここから決まっていきます。',
    typeBasis: !picked
      ? ''
      : allEqual
        ? '5つの力が同じ点数の人の、タイプです。'
        : `5つの力のうち、${best.name}がいちばん高い人のタイプです。`,
    shareText: typeName
      ? `仕事の素肌力を測ったら、「${typeName}」でした。11問・約2分で測れます。`
      : '仕事の素肌力を測りました。11問・約2分で測れます。',
    bestLabel: allEqual ? '同じ点数' : bestStrong ? 'いちばんの強み' : 'いちばん高い力',
    bestHeading: allEqual
      ? '5つの力が、同じ点数です'
      : bestStrong
        ? `${best.name}が、あなたの強みです`
        : `いちばん高いのは、${best.name}`,
    bestBody: allEqual
      ? bestStrong
        ? '偏りがありません。5つを、同じだけ使えている状態です。'
        : '偏りはありません。飛び抜けた強みは、まだ出ていない状態です。'
      : bestStrong
        ? best.strength
        : 'まだ、飛び抜けた強みは出ていません。ここが、最初の足場になります。',
    bestScenes: bestStrong && !allEqual ? best.strengthScenes : [],
    growLabel: allEqual ? '同じ点数' : growHigh ? '次に磨く力' : '伸びしろ',
    growHeading: `次に整えるなら、${grow.name}`,
    growQuip: growHigh ? '' : grow.growQuip,
    growBody: growHigh ? '点数は高いので、弱点ではありません。さらに磨くなら、という話です。' : grow.grow,
    growScenes: growHigh ? [] : grow.growScenes,
    growReassure: growHigh ? '' : '弱点ではありません。手入れの仕方を、まだ知らないだけです。',
    tieNote: allEqual
      ? '5つとも同じ点数でした。下の「次に整えるなら」は、話す場面でいちばん先に出る力を選んでいます。'
      : tie
        ? '同じ点数の力が、複数あります。上の2つは、その中から1つずつ選んだものです。'
        : '',
  };
}

/** LINEに引き渡す文言(コロンは全角)。LINE側のキーワード応答と一致させる */
export function diagLineMessage(skill: Skill): string {
  return `素肌力診断：${skill.name}`;
}
