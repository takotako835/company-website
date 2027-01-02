/**
 * 広告LP /lp/yoyuu/ の「仕事の戦闘力」診断。原稿: docs/content/lp-yoyuu.md §18
 *
 * 5つの力は、当社が講座で扱うポータブルスキルにもとづく
 * (/portable-skills/ の4つ+ワークショップ・ブートキャンプで扱うコミュニケーション)。
 * 点数は本人の回答だけから出す。他人との比較や順位は出さない(根拠となるデータがないため)。
 * 文面はユーモアを交えるが、読み手を見下す言い方はしない(笑う対象は「あるある」な行動で、人ではない)
 */
import { powersOf, type SkillId } from './diagItems';
// 設問は diagItems.ts(筋トレ版・美容版で共用。2026年12月9日に作り直した)
export type { SkillId } from './diagItems';

export interface Skill {
  id: SkillId;
  /** 力の名前。LINEに引き渡すキーワード「戦闘力診断：◯◯力」にも使う(変えるときはLINE側の設定も変える) */
  name: string;
  /**
   * その力がいちばん高かった人のタイプ名。仕事の言葉で言う(診断の名前が「仕事の…」なので、答えも仕事の話にする)。
   * 筋トレ版・美容版で同じ名前。2026年12月9日 変更(それまでは「引き算の食事管理型」のように、たとえだけの名前だった)
   */
  type: string;
  /** タイプ名を2行に組むときの、1行目(残りが2行目)。type の先頭と一致させる */
  typeHead: string;
  /** タイプ名に添える、たとえの一言(「筋トレでいえば、」に続く文) */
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
    typeLike: '大会の日から逆算して仕上げる人。',
    what: 'どこへ向かうかを、先に決める力',
    strengthScenes: ['頼まれごとを受けると、「これ、いつまでですか」と先に聞いている。', '何を決める場なのか分からない会議だと、落ち着かない。'],
    growScenes: ['言われたとおりに作ったのに、「そうじゃないんだよな」と返される。', '一日中忙しかったのに、何が進んだのかを説明できない。'],
    strength:
      '「どこへ向かうか」を先に決められる人です。期限と合格ラインを自分から確かめにいけるので、やり直しが少なく、まわりも動きやすくなります。',
    growQuip: 'いつまでに、どうなりたいかを決めずに、ジムに通っている。',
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
    typeLike: '体組成を測ってからメニューを決める人。',
    what: '思い込みではなく、事実から始める力',
    strengthScenes: ['「たぶん」で話が進みそうになると、数字を確かめたくなる。', '報告のたびに、「ちなみに件数は」と足している。'],
    growScenes: ['「みんな言っています」と言って、「誰が?」と聞き返される。', '頑張ったのに、的が外れていたことがある。'],
    strength:
      '思い込みではなく、事実から話を始められる人です。「みんな」「いつも」を数字と固有名詞に直せるので、相手が誰でも話が通りやすくなります。',
    growQuip: '体組成を測らずに、流行りのメニューを回している。',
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
    typeLike: '食事を引き算で決める人。',
    what: 'やることと、やらないことを決める力',
    strengthScenes: ['やることリストから、平気で項目を消せる。', '「それ、いまやる必要ありますか」と言える。'],
    growScenes: ['全部に手をつけて、どれも終わっていない。', '頼まれると、断れずに引き受けてしまう。'],
    strength:
      '「全部はやらない」と決められる人です。効くところに力を集められるので、同じ時間でも成果の出方が変わります。',
    growQuip: '話題のサプリを、全部飲んでいる。',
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
    typeLike: '重さを足す前にフォームを直す人。',
    what: 'いちばん効いている原因を見つけて、直す力',
    strengthScenes: ['同じミスを見ると、やり方そのものを直したくなる。', '「なぜ?」を重ねて、まわりに少し面倒がられる。'],
    growScenes: ['「次から気をつけます」を、今月もう言った。', '対策をいくつも打ったのに、状況が変わらない。'],
    strength:
      '起きたことの手前までさかのぼれる人です。気合いではなく仕組みで直すので、同じ問題がくり返しません。',
    growQuip: '痛みを、サポーターでごまかし続けている。',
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
    typeLike: 'ポージングで見せ方を変える人。',
    what: '相手が知りたい順番で、伝える力',
    strengthScenes: ['「結論から言うと」が、口ぐせになっている。', '反対されると、言い返す前に理由を聞きたくなる。'],
    growScenes: ['丁寧に説明したのに、「で、結論は?」と言われる。', '帰り道に、言うべきだった一言を思いつく。'],
    strength:
      '相手が知りたい順番で話せる人です。結論から置き、反対意見には先に耳を傾けられるので、格上の相手とも対話になります。',
    growQuip: 'いい筋肉なのに、見せ方で損をしている。',
    grow: '考えは合っているのに、伝える順番で損をしていることが多いようです。結論を先に置けるようになると、いまある力が評価につながりやすくなります。',
    after: '部長の「で、結論は?」に、ひと言めで返せるようになります。',
    when: ['次の報告で', '明日の朝会で', '今日のチャットで'],
    step1: '次の報告を「結論は◯◯です。理由は2つあります」の一文で始める。',
    next: ['「で、結論は?」と言われたときの立て直し方', '反対されたときに、まず聞く一言'],
  },
];

/** 合計点に添える所見。点が低くても、けなさない */
export function verdict(total: number): string {
  if (total >= 440) return '中身も、かなり仕上がっています。残っているのは、仕上げの部位だけです。';
  if (total >= 350) return '土台はできています。効かせる部位を決めれば、まだ伸ばせます。';
  if (total >= 260) return '筋トレでいえば、数字が動きやすい時期です。';
  return '正直に答えた人の数字です。ここから、伸ばしていけます。';
}

/** 設問の途中で出す一言(done = 答え終えた問いの数、total = 全問数) */
export function cheer(done: number, total: number): string {
  const left = total - done;
  if (left === 1) return 'ラスト1問。追い込みです';
  if (left <= 3) return `ラスト${left}セット`;
  if (done >= Math.ceil(total / 2)) return '折り返しました。いいペースです';
  return 'フォームは気にせず、直感でどうぞ';
}

export interface DiagResult {
  powers: Record<SkillId, number>;
  total: number;
  /** いちばんの武器(同点のときは SKILLS の並び順で先のもの) */
  best: Skill;
  /** 伸びしろ(同点のときは SKILLS の並び順で先のもの=仕事が進む順で手前の力。best と重ならないようにする) */
  grow: Skill;
  /** 同じ点で並んだ力の中から、ご本人が選んだときだけ true(2027年1月3日) */
  picked?: boolean;
}

/**
 * 「次に鍛える1か所」の候補(いちばん高い力をのぞいて、いちばん低い点で並んだ力。仕事が進む順)。
 * 2つ以上あるときは、広告LPの診断では、ご本人に場面で選んでもらう(2027年1月3日)。1つなら、選ぶ画面は出さない
 */
export function growCandidates(powers: Record<SkillId, number>): Skill[] {
  let best = SKILLS[0]!;
  for (const skill of SKILLS) {
    if (powers[skill.id] > powers[best.id]) best = skill;
  }
  const rest = SKILLS.filter((skill) => skill.id !== best.id);
  const low = Math.min(...rest.map((skill) => powers[skill.id]));
  return rest.filter((skill) => powers[skill.id] === low);
}

/**
 * 5つの力の点数から、結果(合計・いちばん高い力・伸びしろ)を出す。
 * pick = 同じ点で並んだときに、ご本人が選んだ力(候補の中にあるときだけ使う。無ければ、これまでどおり仕事が進む順で手前の力)
 */
export function resultFromPowers(powers: Record<SkillId, number>, pick?: string | null): DiagResult {
  let best = SKILLS[0]!;
  let grow = SKILLS[SKILLS.length - 1]!;
  for (const skill of SKILLS) {
    if (powers[skill.id] > powers[best.id]) best = skill;
  }
  // 同じ点で並んだら、仕事が進む順(目標 → 現状 → 戦略 → 解決 → 伝える)で、手前の力を出す(2026年12月24日。
  // 前は、あとの力を出していて、コミュニケーション力に偏っていた。手前が抜けると先へ進めない、という考え方に合わせる。/m/ と同じ)
  const rest = SKILLS.filter((skill) => skill.id !== best.id);
  grow = rest[0]!;
  for (const skill of rest) {
    if (powers[skill.id] < powers[grow.id]) grow = skill;
  }
  // 同じ点で並んだ力の中から、ご本人が選んだもの(広告LPの診断だけ。受講する方の測定 /m/ は、上の決め方のまま)
  const candidates = growCandidates(powers);
  const chosen = pick && candidates.length > 1 ? candidates.find((skill) => skill.id === pick) : undefined;
  if (chosen) grow = chosen;
  return { powers, total: SKILLS.reduce((sum, skill) => sum + powers[skill.id], 0), best, grow, ...(chosen ? { picked: true } : {}) };
}

/** answers[i] は、出題の i 番目で選んだ選択肢の点数(力の順番は diagItems.ts の FORM_SKILLS) */
export function score(answers: number[]): DiagResult {
  return resultFromPowers(powersOf(answers));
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
  /** たとえの札(「筋トレでいえば」)。出さないときは空 */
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
export const BALANCED_TYPE = { type: '5つを偏りなく使えるタイプ', typeHead: '5つを偏りなく', typeLike: '全身をまんべんなく鍛えてある人。' };

/** たとえの札(タイプ名の下に「筋トレでいえば、◯◯な人。」と添える) */
export const LIKE_LABEL = '筋トレでいえば';

/**
 * 点数と文面が食い違わないようにする。
 * - いちばん高い力が55点以下のときは、タイプ名も「武器」も言い切らない(まだ飛び抜けていないため)
 * - 5つとも同じ点数のときは、どれか1つを武器と呼ばない
 * - 伸びしろの力が85点以上のときは、弱いところとして書かない(十分に高いため)
 * - いちばん上、またはいちばん下に同じ点数の力が複数あるときは、その中から選んだことを断る
 *   (ご本人が場面で選んだときは、そのことを書く。2027年1月3日)
 */
export function resultWords(result: DiagResult): ResultWords {
  const { best, grow, powers } = result;
  const values = SKILLS.map((skill) => powers[skill.id]);
  const top = Math.max(...values);
  const bottom = Math.min(...values);
  const allEqual = top === bottom;
  const topTie = values.filter((value) => value === top).length > 1;
  const tie = topTie || values.filter((value) => value === bottom).length > 1;
  const picked = result.picked === true;
  const bestStrong = powers[best.id] >= 70;
  const growHigh = powers[grow.id] >= 85;
  const shown = !bestStrong ? null : allEqual ? BALANCED_TYPE : best;
  const typeName = shown ? shown.type : '';
  return {
    typeHeading: typeName ? `あなたは「${typeName}」です` : 'あなたのタイプは、まだ決まっていません',
    typeName,
    typeLead: shown ? 'あなたは、' : 'あなたの',
    typeLines: shown ? [shown.typeHead, shown.type.slice(shown.typeHead.length)] : ['タイプは、まだ', '決まっていません'],
    likeLabel: shown ? LIKE_LABEL : '',
    typeQuip: shown ? shown.typeLike : '飛び抜けた力が、まだ出ていない状態です。ここから決まっていきます。',
    typeBasis: !shown
      ? ''
      : allEqual
        ? '5つの力が同じ点数の人の、タイプです。'
        : `5つの力のうち、${best.name}がいちばん高い人のタイプです。`,
    shareText: typeName
      ? `仕事の戦闘力を測ったら、「${typeName}」でした。11問・約2分で測れます。`
      : '仕事の戦闘力を測りました。11問・約2分で測れます。',
    bestLabel: allEqual ? '同じ点数' : bestStrong ? 'いちばんの武器' : 'いちばん高い力',
    bestHeading: allEqual
      ? '5つの力が、同じ点数です'
      : bestStrong
        ? `${best.name}が、あなたの武器です`
        : `いちばん高いのは、${best.name}`,
    bestBody: allEqual
      ? bestStrong
        ? '偏りがありません。5つを、同じだけ使えている状態です。'
        : '偏りはありません。飛び抜けた武器は、まだ出ていない状態です。'
      : bestStrong
        ? best.strength
        : 'まだ、飛び抜けた武器は出ていません。ここが、最初の足場になります。',
    bestScenes: bestStrong && !allEqual ? best.strengthScenes : [],
    growLabel: allEqual ? '同じ点数' : growHigh ? '次に磨く力' : '伸びしろ',
    growHeading: `次に鍛えるなら、${grow.name}`,
    growQuip: growHigh ? '' : grow.growQuip,
    growBody: growHigh ? '点数は高いので、弱点ではありません。さらに磨くなら、という話です。' : grow.grow,
    growScenes: growHigh ? [] : grow.growScenes,
    growReassure: growHigh ? '' : '弱点ではありません。負荷のかけ方を、まだ教わっていないだけです。',
    tieNote: picked
      ? allEqual
        ? '5つとも同じ点数でした。下の「次に鍛えるなら」は、あなたが選んだ場面の力です。'
        : topTie
          ? '同じ点数の力が、複数あります。「次に鍛えるなら」は、その中から、あなたが選んだ場面の力です。いちばん高い力は、仕事が進む順で手前の力を出しています。'
          : '同じ点数の力が、複数あります。「次に鍛えるなら」は、その中から、あなたが選んだ場面の力です。'
      : allEqual
        ? '5つとも同じ点数でした。下の「次に鍛えるなら」は、仕事が進む順で、手前の力を選んでいます。'
        : tie
          ? '同じ点数の力が、複数あります。上の2つは、その中から、仕事が進む順で手前の力を選んだものです。'
          : '',
  };
}

/** LINEに引き渡す文言(コロンは全角)。LINE側のキーワード応答と一致させる */
export function diagLineMessage(skill: Skill): string {
  return `戦闘力診断：${skill.name}`;
}
