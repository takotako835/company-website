/**
 * AIを通さずに、プログラムからそのまま送る文と、ボタン(v0.3・新しく足したファイル)。
 *
 * なぜ要るか: 利用者がいちばん迷うのは、最初の一通(何を書けばよいか)と、返事のあと(次に何をすればよいか)。
 *   そこにボタンを置くと、打たなくても1歩進める。決まった文は、AIに作らせず、同じ文を出す(速く、ぶれず、料金もかからない)。
 *
 * ★ここの文は、代表(玉岡)が読んで直す前の下書き。話し方の決まり(persona.ts)に合わせてある。
 *   「!」と絵文字は使っていない。成果を約束する言葉も、入れていない。
 * ★ボタンは、LINEの「クイックリプライ」を使う想定。ボタンの名前(label)は20字まで。
 *   押すと、text が利用者の文として送られる。
 */
import { POWER_FLOW } from '../fivePowers';
import { FREE_LIMIT, KEEP_DAYS, TRIAL_DAYS } from './limits';
import { CRISIS_TEXT, LINKS } from './persona';

export interface QuickReply {
  /** ボタンの名前。20字まで */
  label: string;
  /** 押したときに、利用者の文として送られるもの(data があるときは、トークに表示されるだけの文) */
  text: string;
  /** あるときは、押すとこのアドレスのページが開く(文は送られない) */
  url?: string;
  /**
   * あるときは、文としては送らず、この印だけがプログラムに届く(LINEの「ポストバック」)。
   * 返事ごとの評価に使う。AIには渡らず、回数にも数えない
   */
  data?: string;
}

export interface Outgoing {
  text: string;
  quickReplies?: QuickReply[];
  /** 文の下に、押して選ぶ札(絵)を出す。いまは、相談の終わりの評価だけ */
  card?: {
    alt: string;
    tiles?: { image: string; label: string; text: string }[];
    hides?: string[];
    /** まとめの札(型の手帳・お試しのまとめ)。札 → 文の順に出る */
    sheet?: {
      title: string;
      headline?: string;
      stats: { value: string; label: string }[];
      groups: { label: string; lines: string[] }[];
      button?: { label: string; url: string };
      plain: string;
    };
  };
}

/** 使うか使わないかを、切りかえるもの */
export const FEATURES = {
  /**
   * 次の日の声かけ。利用者が「明日、声をかけてほしい」のボタンを押したときだけ、こちらから1通送る。
   * 決まった時刻に送る仕組み(プッシュ送信)ができるまでは、false のままにする。
   */
  nudge: true,
  /** やりとりの終わりに、「役に立ちましたか」を聞く */
  feedback: true,
  /**
   * 返事ごとの評価のボタン(役に立った/いまひとつ)。2026年12月25日 外した: 返事の下のボタンが5つ前後になり、
   * 相談の終わりの評価と重なるため。評価は、相談の終わりの1回にまとめる。true に戻すと、また出る
   */
  replyRating: false,
} as const;

// ── あいさつ(2026年12月24日 代表が決定: 大阪の文化を、あいさつで表す) ──────────────
// 表記の決まり(docs/04_copywriting-guide.md)では「!」を使わないが、この2つの言葉だけは例外にする。
// AIには書かせず、プログラムが足す(replyGuard.ts は、AIの文の「!」を外すため)。
/** 初めてのあいさつ・新しい相談の始まり */
export const MAIDO = 'maido!';
/** 相談の終わり */
export const OOKINI = 'maido! おおきに!';

// ── 最初の一通 ──────────────────────────────────────────

/** はじめに選べる場面。5つの力の「よくある場面」(persona.ts)から、そのまま取った */
export const STARTERS: QuickReply[] = [
  { label: '「で、結論は?」と言われる', text: '丁寧に説明したのに「で、結論は?」と言われます' },
  { label: '「そうじゃない」と言われる', text: '頑張って作ったのに「そうじゃないんだよな」と言われます' },
  { label: '忙しいのに、進まない', text: '一日中忙しいのに、いちばん大事な仕事が進みません' },
  { label: '同じことが、また起きる', text: '対策を打ったのに、同じことがまた起きます' },
  { label: '部下に任せきれない', text: '部下に任せたいのに、任せきれません' },
  { label: 'うまく言えない', text: '何に困っているのか、うまく言えません' },
];

/**
 * はじめのボタンで始まった相談への、最初の聞き返し(AIを呼ばずに返す。回数に数えない)。2026年12月24日 追加。
 * ボタンの文は決まっているので、最初に聞くことも決まっている。AIを呼ぶのは、場面を書いてもらってから。
 * 並びは STARTERS と同じ。質問は1つだけにする(persona.ts の「1回に1問」に合わせる)
 */
export const STARTER_ASKS: string[] = [
  `ありがとうございます。いちばん最近、そう言われたのは、どんな場面でしたか。相手と、伝えようとしたことを、そのまま書いてください。まとまっていなくて大丈夫です。`,
  `ありがとうございます。いちばん最近、そう言われたのは、どんな仕事でしたか。頼まれたときの言葉と、出したものを、覚えている範囲で書いてください。`,
  `ありがとうございます。きのう、またはきょうの1日を、思い出せる範囲で書いてください。何に時間を使い、進めたかった仕事は何でしたか。`,
  `ありがとうございます。いちばん最近、また起きたのは、どんなことでしたか。起きたことと、前に打った対策を、そのまま書いてください。`,
  `ありがとうございます。いちばん最近、任せようとして、任せきれなかった仕事は何でしたか。相手と、そのときのやりとりを、そのまま書いてください。`,
  `大丈夫です。最近、仕事で「うまくいかなかったな」と感じた出来事を1つ、思いつくままに書いてください。いつ、だれとの場面でしたか。`,
];

// ── 利用の前の同意 ───────────────────────────────────────
// 2026年12月24日 代表が決定: 利用の前に、必ず同意を取る。トラブルにならないように、責任の範囲も書く。
// ★下書き。社外の方に出す前に、文面を専門家(弁護士など)に見てもらうこと。
//   11(責任の範囲)は、「どんな場合も責任を負わない」とは書いていない(消費者との契約では、その書き方は無効になるため)。
//   2026年12月25日 代表の指示で直した(版6): 前の文は、軽い過失のときの責任を、すべて負わない形に読めた。
//   故意・重い過失のときは賠償する/軽い過失のときは、通常生じる直接の損害に限る(有料のときは、その月の料金が上限)、と書き分けた。
//   同日 追加: 9(AIの返事と型を、そのままの形で商用に使わない。使いたいときは、事前に当社と協議する)。
//   2026年12月25日 見直し(版7。厳しく読み直した結果。docs/content/line-bot.md §1a-17):
//     はじめに(これは利用条件である・当社との間で適用される)と、そのほか(日本法・東京地方裁判所・運営する会社)を足した。
//     9 は、権利の主張ではなく、利用の条件として書いた(そのまま、または一部を変えて。対価を得る目的でほかの人に提供すること。社内の無償の研修は、かまわない)。
//     10 に、相談の内容を、分からない形に直して例に使うことがあること、米国の制度のことを足した。11 の「重い過失」を「重大な過失」に直した。
//   2026年12月26日 見直し(版8。説明書へのレビューを受けて。docs/content/line-bot.md §1a-21):
//     10 から「分からない形に直して、コラム・講座の例に使うことがある」を外し、「社外に出すものには使わない(同意のある感想を除く)」と書いた。
//     相談をためらう理由を減らすため。試しのあいだ、例に使う必要もない。
//   同日 見直し(版9。説明書へのレビューのつづき。§1a-21):
//     10 に、読む目的(改善と、禁止事項の確認)、型の名前と「明日やること」は日数を過ぎても残ること、「記録を消す」で消えるもの・残るものを書いた。
//     そのほか に、利用条件を変えるときの手続き(トークで知らせ、もう一度同意を聞く)を書いた。
//   同日 見直し(版10。レビューの4回目。§1a-21):
//     10 の「評価の理由」を「感想」に(トークで書くときの言葉に合わせる)。紹介してよい感想は日数を過ぎても残ること・取り消せること、
//     数字と型の名前は利用を終えたあとも残ること、「すべて消す」で消えるもの・残るものを書いた。そのほか に、同意の取り消し(AIを止める)を書いた。
//   同日 見直し(版11。レビューの5回目。§1a-21): 10 が長い1段落になったので、「・見出し: 文」の行に分けた(中身は同じ)。
//     足したのは1つ: 「記録を消す」「すべて消す」のときは、紹介してよいと選んだ感想も消し、同意を取り消したものとして扱う。載せた分は、確かめしだい外す。
//   同日 見直し(版12。レビューの6回目。§1a-24): 10 の「残すもの」に、決めた「明日やること」を、次の日の声かけにも使うことを足した。
//     あわせて、トークでの呼び名を「利用条件」にそろえた(前は「ご利用の前のお願い」「注意」「利用条件」が混ざっていた)。条項の中身は、ほかは同じ。
//   2027年1月1日 見直し(版13): サービスの呼び名を「maido! AIエージェント」に統一した(代表の指示)。はじめの1文の呼び名だけ。条項の中身は同じ。
//   ★どれも、弁護士の確認は、まだ。版ごとの全文の控えは docs/content/line-bot-terms.md。文を変えたら、そこにも残す。

/** 同意の文の版。文を変えたら、数字を上げる。上げると、前の版に同意した方にも、もう一度同意を聞く */
export const TERMS_VERSION = '13';

/** 合言葉(空白と「。」は無視する) */
export const CONSENT_WORD = '同意する';
export const STOP_WORD = 'AIを止める';
/** 会話の文を、すぐに消してほしいとき */
export const ERASE_WORD = '記録を消す';
/** 会話と評価の記録を、型の名前と数字も含めて、すべて消してほしいとき(2026年12月26日) */
export const ERASE_ALL_WORD = 'すべて消す';
export const normalizeWord = (text: string): string =>
  text
    .replace(/[。.\s]/g, '')
    .replace(/[Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .toUpperCase();

/**
 * ご利用の前に(同意してもらうこと)。「注意」「使い方」と送られたときも、これを見せる。
 * 2026年12月24日 代表が決定: 個人の情報と、会社の機密は、書かないことを「禁止事項」にする。例も添える。
 * AIを使うときの、一般的な決まり(まちがうことがある・自分で確かめる・勤め先の決まりに従う・人の文章を貼らない)も、ここで伝える。
 * 説明書のページ(src/pages/linebot/guide/manual.astro)とPDF(scripts/service-deck/linebot_manual.py)も、この文をそのまま読みこんで載せる。
 * 形を変えるとき(「■ 」の見出し・「数字. 」の項目・「例:」の行・「・見出し: 文」の行)は、読みこむ側も直す。
 */
export const TERMS_ITEMS = `■ はじめに
これは、maido! AIエージェント(以下「このサービス」)の利用条件です。「${CONSENT_WORD}」を押すと、maido&crafts strategy株式会社(以下「当社」)との間で、この利用条件が適用されます。

■ このサービスについて
1. 返事をするのは、AIです。代表の玉岡本人ではありません。AIの返事は、当社や代表の公式の見解ではありません。代表が、その場で読むこともありません。急ぎのご連絡には、お使いいただけません。

2. AIの返事は、まちがうことがあります。考えるための参考としてお使いください。大事なことは、ご自身で確かめてください。内容の正しさや、仕事の成果を保証するものではありません。返事をもとにした判断と行動は、ご自身の責任でお願いします。

3. 命に関わるご相談、心や体の不調のご相談、医療・法律・税務・労務の判断は、お受けできません。医療機関や専門の窓口にご相談ください。

4. お仕事をされている、18歳以上の方が対象です。

■ 禁止事項
5. 個人の情報。ご自身のものも、ほかの方のものも、書かないでください。
例: 氏名、住所、電話番号、メールアドレス、社員番号、健康のこと、人事の評価

6. 会社の機密。お勤め先や取引先の、社外に出せない情報は、書かないでください。
例: 会社名や取引先の名前、公表前の売上や計画の数字、お客さまの名簿、契約や見積もりの中身、IDやパスワード、社内の資料やメールの文をそのまま貼ること

7. ほかの人が書いた文章(本、記事、有料の教材など)を、そのまま貼ること。

8. 法令に反する目的、人を傷つける目的で使うこと。不正を隠すことや、特定の人を攻撃する文を作ることには、お答えしません。

9. AIの返事や、お渡しした型を、そのまま、または一部を変えて、商用に使うこと(対価を得る目的で、ほかの人に提供すること)。ご自身の仕事や学びに使うこと、職場で同僚に伝えること、社内の無償の研修や勉強会で使うことは、かまいません。
例: 販売する、有料の講座・研修・教材・記事・サービスに使う
商用に使いたいときは、事前に当社へご相談ください(ホームページのお問い合わせから)。そのうえで、協議して決めます。

書きかえの例:「田中部長」→「上司」/「◯◯商事」→「取引先のA社」/「売上3億2千万円」→「売上が目標の8割」
お勤め先に、AIの利用についての決まりがあるときは、その決まりに従ってください。
会話の内容は、代表が確かめることがあります。禁止事項にあたる、または、このサービスの目的に合わないと代表が判断したときは、予告なく、ご利用を止めることがあります。

■ 記録と責任
10. 会話の記録について。
・記録と使い道: 会話は記録します。代表が読み、サービスの改善と、禁止事項にあたる使い方がないかの確認に使います。会話の文を、コラムや講座など、社外に出すものに使うことはありません。ただし、相談の終わりに書いていただいた感想は、ご本人が「紹介してよい」を選んだときに限り、紹介することがあります。
・残すもの: 会話の文は${KEEP_DAYS}日で消します。回数や評価などの数字と、受け取った型の名前は、ご利用を終えたあとも残します。受け取った型の名前と、決めた「明日やること」は、次の相談でAIが参考にするためと、次の日の声かけ(ボタンで頼んだ方にだけ送ります)に使うために、${KEEP_DAYS}日を過ぎても残します。紹介してよいと選んだ感想も、${KEEP_DAYS}日を過ぎても残します。
・AIの提供会社: 返事を作るために、会話の文を、AIの提供会社(Anthropic, PBC。米国の会社)へ送ります。米国には、すべての分野にわたる個人情報の保護の法律はなく、分野ごと・州ごとの法律があります。提供会社が受け取った文をどう扱うかは、同社と当社との契約で定めています。提供会社の側でも、一定の期間、保管されます。
・消し方: 「${ERASE_WORD}」と送ると、会話の文、感想、決めた「明日やること」を、当社の記録からすぐに消します。数字と、型の名前は残ります。「${ERASE_ALL_WORD}」と送ると、数字と型の名前も含めて、会話と評価の記録をすべて消します。このときも、LINEが利用者ごとに付ける番号、同意の記録、始めた日、使った回数は残します(お試しを何度も受けることを防ぐためです)。この記録も消したいときは、ホームページのお問い合わせからご連絡ください。
・感想の紹介をやめる: 「紹介をやめる」と送ると、感想の紹介を取り消せます。「${ERASE_WORD}」「${ERASE_ALL_WORD}」と送ったときも、紹介してよいと選んだ感想を消し、紹介の同意を取り消したものとして扱います。すでにホームページや資料に載せた分は、当社が確かめしだい、外します。
・くわしくは、プライバシーポリシーをご覧ください。
${LINKS.policy}

11. このサービスのご利用によって損害が生じたとき、当社の責任は、次のとおりです。当社に故意または重大な過失があるときは、その損害を賠償します。当社の過失が軽いときは、通常生じる直接の損害に限って賠償します。有料でご利用のときは、損害が生じた月にお支払いいただいた料金の額を、上限とします。禁止事項にあたる書き込みや使い方によって生じた損害は、当社に故意または過失がある場合を除き、当社は責任を負いません。

12. このサービスは、予告なく内容を変えたり、止めたり、終えたりすることがあります。ご利用が集中したときは、その日の受け付けを止めることがあります。

■ そのほか
この利用条件は、日本の法律に従います。このサービスについて、当社との間で争いが生じたときは、東京地方裁判所を、第一審の専属的な合意管轄裁判所とします。
この利用条件は、変えることがあります。変えたときは、トークでお知らせし、もう一度「${CONSENT_WORD}」をお願いします。同意をいただくまで、AIは返事をしません。
同意は、いつでも取り消せます。「${STOP_WORD}」と送ると、AIの返事が止まります。もう一度使うときは、「${CONSENT_WORD}」と送って、この利用条件にもう一度同意していただきます。止めても、記録は消えません。
運営: maido&crafts strategy株式会社(東京都台東区浅草1丁目13番5号 井門浅草すしや通りビル)。お問い合わせは、ホームページのお問い合わせからお願いします。
https://www.ywc-maido-okini.com/contact/`;

/** 「同意する」として受け取る言葉(言い方のゆれを、受け止める) */
export const CONSENT_WORDS: string[] = [CONSENT_WORD, '同意します', '同意しました', '同意'];
export const isConsentWord = (text: string): boolean => CONSENT_WORDS.map(normalizeWord).includes(normalizeWord(text));

/**
 * 友だちに追加されたときに送る、2つの文(1回の返信で、続けて届く)。同意するまで、AIは答えない。
 * 2026年12月24日 見直し: 最初に届くのが長い決まりの文だけだと、何が得られるかが伝わる前に、壁になる。
 * 1つ目で「何ができるか・どう使うか」を短く伝え、2つ目で、お願いの全文を見せる(同意は、全文を見せたうえで取る)。
 */
// 2026年12月25日 見直し: 価値を感じる前に読む量を、減らす(約340字 → 約230字)。
// 残したもの: あいさつ・何をするAIか(答えを作るAIではない、を先に)・無料の範囲。使い方は、同意のあとの文と「使い方」で伝える
export const WELCOME: Outgoing = {
  text: `${MAIDO}
(大阪のあいさつ、「まいど」です)

「中身の、パーソナルジム」の、maido! AIエージェントです。
答えを代わりに作るAIではありません。仕事で困った場面を1つ送ると、考え方の型(例: 結論・理由・確認)を1つお渡しして、ご自身で書けるようになるまで、練習に付き合います。

【無料で使える範囲】
・期間: 「${CONSENT_WORD}」を押した日から、${TRIAL_DAYS}日間
・回数: AIの返事 ${FREE_LIMIT}通まで
・どちらかに達すると、自動で終了します。お金は、かかりません

使い方は、説明書にまとめています。
${LINKS.guide}

続けて、利用条件の要点をお送りします。よろしければ「${CONSENT_WORD}」を押してください。`,
};
export const TERMS: Outgoing = {
  text: `このサービスの利用条件(12項目)です。禁止事項があります。

${TERMS_ITEMS}

よろしければ「${CONSENT_WORD}」と送ってください(下のボタンでも送れます)。
やめたいときは、いつでも「${STOP_WORD}」と送ってください。`,
  quickReplies: [{ label: CONSENT_WORD, text: CONSENT_WORD }],
};
/**
 * はじめに届く、利用条件の要点(2026年12月25日)。全文は約2,100字あり、友だちに追加した直後に読む量として多い。
 * 要点と、全文へのリンク(説明書の「同意事項と免責事項」)を見せて、同意を取る。全文は、その場で開ける。トークで読みたい方は「注意」。
 * ★この形(要点 + 全文へのリンク)でよいかは、弁護士に見てもらう点に入れてある(docs/content/line-bot.md §1a-18)。
 * 全文(TERMS_ITEMS)を変えたら、要点とずれていないかを確かめる。
 */
export const TERMS_SHORT: Outgoing = {
  text: `このサービスの利用条件の要点です。

1. 返事をするのは、AIです。まちがうことがあります。判断と行動は、ご自身の責任でお願いします。
2. 個人の情報と、会社の機密は、書かないでください。名前や会社名は、「上司」「取引先のA社」のように言いかえてください。
3. 医療・法律・税務・労務の判断、命に関わるご相談、心や体の不調のご相談は、お受けできません。
4. 会話は記録し、代表が読みます(サービスを直すためです。コラムや講座など、社外に出すものには使いません)。返事を作るために、AIの提供会社(Anthropic。米国の会社)へ送ります。会話の文は、${KEEP_DAYS}日で消します。
5. AIの返事や型を、商用に使うことは、お控えください。
6. お仕事をされている、18歳以上の方が対象です。

全文(12項目。当社の責任の範囲、準拠する法律と裁判所を含みます)は、こちらです。
${LINKS.guide}#terms
トークで全文を読むときは、「利用条件」と送ってください。

「${CONSENT_WORD}」を押すと、全文に同意したことになります。
やめたいときは、いつでも「${STOP_WORD}」と送ってください。`,
  quickReplies: [
    { label: CONSENT_WORD, text: CONSENT_WORD },
    { label: '全文を読む', text: '', url: `${LINKS.guide}#terms` },
  ],
};
export const CONSENT_GUIDE: Outgoing[] = [WELCOME, TERMS_SHORT];

/** お願いの文が新しくなったとき(前の版に同意した方に、もう一度聞く) */
export const TERMS_UPDATED: Outgoing = {
  text: `利用条件を、新しくしました(決めた「明日やること」を、次の日の声かけにも使うことを、書き足しました。そのほか、記録に残るもの・消えるもの、すべて消す方法、感想の紹介をやめる方法、同意の取り消し、利用条件を変えるときの手続きを、書き足し・書き直しています)。お手数ですが、もう一度お読みください。`,
};

/** 同意がまだの方から、2回目よりあとに何か届いたとき(長い文を、くり返し送らない) */
export const CONSENT_REMIND: Outgoing = {
  text: `ありがとうございます。相談を始める前に、利用条件への同意が必要です。

よろしければ「${CONSENT_WORD}」を押してください。利用条件は、「利用条件」と送ると、もう一度届きます。`,
  quickReplies: [{ label: CONSENT_WORD, text: CONSENT_WORD }],
};

/** 同意してもらった直後。いつまで・何通まで使えるかを、日付で伝える */
export const consentThanks = (untilLabel: string, left: number): Outgoing => ({
  text: `ありがとうございます。では、始めましょう。

【無料で使える範囲】
・期間: ${untilLabel}まで
・回数: AIの返事 あと${left}通
(「残り」と送ると、いつでも確かめられます)

最近、仕事で困った場面を1つ、教えてください。まとまっていなくて大丈夫です。思いつかないときは、下のボタンから近いものを選んでください。`,
  quickReplies: STARTERS,
});

/** 「使い方」と送られたとき */
export const HOWTO: Outgoing = {
  text: `使い方です。

・仕事で困った場面を、1つ送ってください。まとまっていなくて大丈夫です
・1通ごとに、1ステップずつ進みます。4〜6通で、明日やることを1つ決めるところまで進みます
・返事の下のボタンで、次のステップを選べます
・急ぎのときは、「30分後に報告があります」のように、いつ使うかを書いてください。型と、話す順番の骨組み(3〜4行)を、1通でお渡しします
・相談を変えたいときは「新しい相談をする」、終えるときは「この相談を終える」を押してください

【無料で使える範囲】
・期間: 始めた日から${TRIAL_DAYS}日間
・回数: AIの返事 ${FREE_LIMIT}通まで(数えるのは、AIが答えた1通だけです)
・どちらかに達すると、自動で終了します

メッセージで送ると、使える言葉
「残り」 あと何通使えるかが分かります
「これまでの型を見る」 受け取った型と、決めた回数が分かります
「今日の1問」 受け取った型を使う練習を、1日に1問出します(出題は、回数に数えません)
「利用条件」 利用条件の全文を、もう一度読めます
「${ERASE_WORD}」 会話の文と感想を、すぐに消します
「${ERASE_ALL_WORD}」 型の名前と数字も含めて、記録をすべて消します
「紹介をやめる」 感想の紹介を、取り消します
「${STOP_WORD}」 AIの返事を止めます

くわしい説明書は、下の「説明書を開く」か、こちらから開けます。
${LINKS.guide}`,
  quickReplies: [{ label: '説明書を開く', text: '', url: LINKS.guide }],
};

/** 残りの通数を聞く言葉 */
export const LEFT_WORDS: string[] = ['残り', '残りは', '残り回数', 'あと何通', 'のこり', '残り通数', '残数', '残りを見る', '残りを教えて'];

/** 役に立った、と答えてくれた方に、1回だけ添える紹介の文(リンクが入っているときだけ。webhook.ts) */
export const shareNote = (url: string): Outgoing => ({
  text: `同じように、仕事で困っている方が身近にいたら、このリンクを渡してください。${TRIAL_DAYS}日間、無料で試せます。
${url}`,
});

/** 「AIを止める」と送られたとき(同意を取り消す) */
export const STOPPED: Outgoing = {
  text: `AIの返事を止めました。もう一度使うときは、「${CONSENT_WORD}」と送ってください。使った回数は、そのまま残ります。`,
};

/** 「注意」「使い方」と送られたとき(同意している方に、同じ文をもう一度見せる) */
export const NOTICE: Outgoing = {
  text: `このサービスの利用条件(12項目)です。

${TERMS_ITEMS}

やめたいときは、いつでも「${STOP_WORD}」と送ってください。`,
};

// ── 歯止めの文(回数に数えない) ───────────────────────────

/** 「記録を消す」と送られたとき */
export const ERASED: Outgoing = {
  text: `これまでの会話の文と、感想、決めた「明日やること」を、当社の記録から消しました。回数などの数字と、受け取った型の名前は残ります(これも消したいときは、「${ERASE_ALL_WORD}」と送ってください)。相談は、このまま続けられます。`,
};
/** 「すべて消す」と送られたとき。残るものと、それも消したいときの連絡先を伝える(番号は、どなたの記録かを当社が見分けるため) */
export const erasedAll = (code: string): Outgoing => ({
  text: `会話と評価の記録を、すべて消しました。受け取った型の名前、決めた回数などの数字、評価、感想も消えています(紹介してよい、と選んだ感想も含みます)。

残っているのは、LINEが利用者ごとに付ける番号、同意の記録、始めた日、使った回数です(お試しを何度も受けることを防ぐためです)。これも消したいときは、ホームページのお問い合わせから、番号「${code}」を添えてご連絡ください。
https://www.ywc-maido-okini.com/contact/

相談は、このまま続けられます。`,
});
/** 代表が、AIの返事を全員ぶん止めているとき */
export const PAUSED: Outgoing = {
  text: `ただいま、AIの返事を止めています。再開まで、しばらくお待ちください。この1通は、回数に数えていません。`,
};
/** その日の、AIが答える数の上限に届いたとき */
export const BUSY_TODAY: Outgoing = {
  text: `本日は、お受けできる数に届きました。お手数ですが、明日、もう一度送ってください。この1通は、回数に数えていません。`,
};
/** その日の、新しく始める方の数の上限に届いたとき(または、止めているあいだ) */
export const NEW_CLOSED: Outgoing = {
  text: `ただいま、新しいご利用の受け付けを止めています。お手数ですが、日をあらためて、もう一度「${CONSENT_WORD}」と送ってください。`,
};
/** 先着の人数に届いたあとに、新しく始めようとした方へ */
export const NEW_FULL: Outgoing = {
  text: `お申し込みをありがとうございます。今回のお試しは、予定の人数に届いたため、受け付けを終えています。次の機会があれば、公式LINEでお知らせします。`,
};
/** 代表が、この方の利用を止めているとき */
export const BLOCKED: Outgoing = {
  text: `このアカウントでのご利用は、代表が会話の内容を確かめたうえで、止めています。`,
};

// ── AIに渡さずに返すもの ─────────────────────────────────

/** 命に関わる言葉があったとき(persona.ts と同じ文) */
export const CRISIS: Outgoing = { text: CRISIS_TEXT };

/** スタンプ・写真・音声など、文字でないものが届いたとき */
export const NON_TEXT: Outgoing = {
  text: `いまは、文字での相談だけを受けています。

仕事で困った場面を1つ、文字で書いてください。まとまっていなくて大丈夫です。`,
  quickReplies: STARTERS,
};

/** 文が長すぎるとき */
export const TOO_LONG: Outgoing = {
  text: `くわしく書いてくださって、ありがとうございます。一度に読める長さを、超えています。

いちばん見てほしいところを、400字ほどにしぼって、もう一度送ってください。`,
};

/** AIの返事が作れなかったとき(通信の失敗、空の返事など) */
export const ERROR: Outgoing = {
  text: `すみません。いま、返事をうまく作れませんでした。

少し時間をおいて、同じ文をもう一度送ってください。`,
};

// ── 歩みに合ったボタン ───────────────────────────────────

/** ボタンを押したときに送られる文。session.ts が、この文を見て決まった返事をする */
export const COMMANDS = {
  examples: '書き出しの例を2つ見せてください。近いほうを選びます',
  /** 型の説明が分かりにくいとき、同じ型を、別の言い方で聞き直す(1回の相談につき、最初の1回は回数に数えない) */
  rephrase: 'いまの型を、別の言い方で説明してください',
  /** 受け取った型を使う、短い練習(1日に1問。出題は回数に数えない) */
  practice: '今日の1問',
  otherScene: '新しい相談をしたいです',
  decide: '明日やることを決めたいです',
  done: 'この相談を終えます',
  /** 下のメニューから送られる文 */
  howto: '使い方',
  consult: '個別相談を希望します',
  /** 個別相談の前に、このトークの相談の内容を、代表に渡す(本人が選んだときだけ) */
  handoff: '相談の内容を、代表に渡します',
  handoffOff: '引き継ぎをやめます',
  /** 相談の終わりの感想を、名前を出さずに、HPや資料で紹介してよいか(本人が選んだときだけ。2026年12月25日) */
  voiceOk: '感想を紹介してかまいません',
  voiceNo: '感想は紹介しないでください',
  voiceOff: '感想の紹介をやめます',
  nudgeOn: '明日、声をかけてください',
  /** これまでに受け取った型と、決めた回数を見る(型の手帳) */
  notebook: 'これまでの型を見る',
  did: 'やってみました',
  didNot: 'できませんでした',
  notYet: 'まだ、これからです',
  good: '役に立ちました',
  bad: 'いまひとつでした',
  skipReason: '書かずに、続けます',
  notice: '利用条件',
} as const;

/**
 * どの歩みでも出す、2つのボタン(2026年12月24日 代表の指示: 相談を終えるか、新しい相談をするかを、選びやすく)。
 * 前は、歩みによって出たり出なかったりした
 */
export const NAV_NEW: QuickReply = { label: '新しい相談をする', text: COMMANDS.otherScene };
export const NAV_END: QuickReply = { label: 'この相談を終える', text: COMMANDS.done };
/** 型の手帳を見るボタン */
export const NAV_BOOK: QuickReply = { label: 'これまでの型を見る', text: COMMANDS.notebook };

/** 今日の1問を始めるボタン */
export const NAV_PRACTICE: QuickReply = { label: '今日の1問', text: COMMANDS.practice };

/** 聞く(1歩目)のあと */
export const AFTER_ASK: QuickReply[] = [{ label: 'うまく言えない', text: 'うまく言えません' }, NAV_NEW, NAV_END];

/** 型を渡した(2歩目)のあと。書くのが重いときに、選ぶだけで進める */
export const AFTER_KATA: QuickReply[] = [
  { label: '例を2つ見て、選ぶ', text: COMMANDS.examples },
  { label: '別の言い方で聞く', text: COMMANDS.rephrase },
  NAV_NEW,
  NAV_END,
];

/** 見た(3歩目)のあと */
export const AFTER_REVIEW: QuickReply[] = [{ label: '明日やることを決める', text: COMMANDS.decide }, NAV_NEW, NAV_END];

/** 明日やることが決まった(4歩目)あと。相談は、ここで終わり。次は、新しい相談 */
export const AFTER_DECIDE = (): QuickReply[] => [
  // 終わりの場面のお願いは、評価(札で出る)。2026年12月26日: 「明日、声をかけてほしい」を、ここにも出す
  // (評価と感想のあとにしか出ないと、そこまで進まない方には届かない。翌日の一言が、続けるための要)
  ...RATE_BUTTONS,
  ...(FEATURES.nudge ? [NAV_NUDGE] : []),
  NAV_NEW,
];

/** 評価・感想のあとに出すボタン。声かけは、決めたことがあり、まだ頼んでいない方にだけ */
export const NAV_NUDGE: QuickReply = { label: '明日、声をかけてほしい', text: COMMANDS.nudgeOn };
export const afterRating = (canNudge: boolean, withBook = true): QuickReply[] => [
  ...(FEATURES.nudge && canNudge ? [NAV_NUDGE] : []),
  NAV_NEW,
  ...(withBook ? [NAV_BOOK] : []),
];

/** 「新しい相談をする」を押したとき(AIを呼ばずに返す。回数に数えない) */
export const NEW_SCENE: Outgoing = {
  text: `${MAIDO}

新しい相談ですね。仕事で困った場面を1つ、教えてください。まとまっていなくて大丈夫です。思いつかないときは、下のボタンから近いものを選んでください。`,
  quickReplies: STARTERS,
};

/** 進めている相談がないときに、「相談を終える」が押されたとき(下のメニューは、いつでも押せるので) */
export const nothingToEnd = (leftLine: string): Outgoing => ({
  text: `いまは、進めている相談がありません。${leftLine ? `\n${leftLine}` : ''}\n\n相談するときは、「新しい相談をする」を押すか、そのまま場面を書いてください。`,
  quickReplies: [NAV_NEW],
});

/** 下のメニューの「個別相談」が押されたとき。何か・いくらか・どこからかを伝え、予約ページを直接開くボタンを出す(公式LINEを通さない。2026年12月25日 代表の指示) */
export const consultGuide = (url: string): Outgoing => ({
  text: `個別相談のご案内です。

代表の玉岡が、1対1でお話をうかがいます。
・時間: 60分
・料金: 3,000円(税込)
・形式: オンライン

予約は、日時を選ぶだけです。お支払いのご案内は、予約のあとにメールで届きます。個別相談の場で、コースなどへの申し込みを、無理におすすめすることはありません。
${url}

【予約の前に】
このトークで相談した内容(場面・型・決めたこと)を、代表に渡しておけます。当日、同じ話をくり返さずに始められます。渡すのは、下の「内容を渡して、予約する」を押した方の分だけです。`,
  quickReplies: [
    { label: '内容を渡して、予約する', text: COMMANDS.handoff },
    { label: '渡さずに、予約する', text: '', url },
  ],
});

/** 引き継ぐ内容(AIが名前を外して書いた、短い書きとめだけ。会話の文そのものは入れない) */
export const handoffLines = (s: { scene?: string | null; lastScene?: string | null; kata?: string | null; pastKatas?: string[]; action?: string | null; lastAction?: string | null }): string[] => {
  const scene = s.scene || s.lastScene;
  const katas = [...new Set([...(s.pastKatas ?? []), ...(s.kata ? [s.kata] : [])])];
  const action = s.action || s.lastAction;
  return [...(scene ? [`場面: ${scene}`] : []), ...(katas.length ? [`受け取った型: ${katas.join('、')}`] : []), ...(action ? [`決めたこと: ${action}`] : [])];
};

/** 「内容を渡して、予約する」を押したとき。何を渡すかを見せて、番号を伝える(お名前と相談を結びつけるのは、この番号だけ) */
export const handoffDone = (code: string, url: string, lines: string[]): Outgoing => ({
  text: `お渡しします。代表の玉岡が、個別相談の前に読みます。

${lines.length ? `【渡す内容】\n${lines.join('\n')}\n(このあとに相談した内容も、あわせて読みます)` : '【渡す内容】\nまだ、相談の記録がありません。このあとに相談した内容を、代表が読みます。'}

【予約のときに】
下の番号を、予約のフォームのメッセージの欄に書いてください。欄がないときは、当日、はじめにお伝えください。お名前と、このトークの相談を結びつけるのに使います。
番号: ${code}

渡した内容は、ほかの会話の文と同じく、${KEEP_DAYS}日で消えます。やめたいときは、「引き継ぎをやめる」と送ってください。
${url}`,
  quickReplies: [{ label: '日時を選んで予約する', text: '', url }],
});

export const HANDOFF_OFF: Outgoing = {
  text: '引き継ぎを、やめました。代表にお渡しした内容は、消しました。',
  quickReplies: [NAV_NEW],
};

// ── 相談の終わりの評価(2026年12月24日 夜 代表の指示) ──────────────────
// 終えるたびに、ボタン1回で評価してもらう。評価も感想も、代表が1つずつ読む、と伝える。
// 感想(自由に書く欄)を書いてくださった方には、代表が内容を確かめたあと、管理画面から、お礼に通数を足す
// (同日 代表の指示: 意味のない文字を入れられても足さないように、自動では足さない)。
/** 感想のお礼に足す通数 */
export const FEEDBACK_BONUS = 3;
/** 評価のあと、次の文を「感想」として受け取る時間(分)。過ぎたら、ふつうの相談として受ける */
export const FEEDBACK_WAIT_MIN = 30;

/** 相談の終わりに添える、評価のお願い */
export const RATE_ASK = `最後に1つだけ。今回の相談は、役に立ちましたか。下のマークを1回押すだけです。
いただいた評価は、代表の玉岡が、1つずつ読みます。`;

/** 終わりの評価のボタン */
export const RATE_BUTTONS: QuickReply[] = [
  { label: '役に立った', text: COMMANDS.good },
  { label: 'いまひとつ', text: COMMANDS.bad },
];

/**
 * 終わりの評価を、絵の札で選べるようにする(2026年12月24日 夜 代表の指示)。◎=役に立った、△=いまひとつ。
 * 絵は public/linebot/rate-*.png(作るのは scripts/linebot/ratecard.py)。絵を変えたら、?v= の数字を上げる。
 * 札が出せないときは、line.ts が、下のボタン(RATE_BUTTONS)で送り直す
 */
const RATE_IMG = 'https://www.ywc-maido-okini.com/linebot';
export const RATE_CARD: NonNullable<Outgoing['card']> = {
  alt: '今回の相談は、役に立ちましたか。',
  tiles: [
    { image: `${RATE_IMG}/rate-good.png?v=1`, label: '役に立った', text: COMMANDS.good },
    { image: `${RATE_IMG}/rate-bad.png?v=1`, label: 'いまひとつ', text: COMMANDS.bad },
  ],
  hides: [COMMANDS.good, COMMANDS.bad],
};

/** 評価を押してくれたとき。「おおきに!」と返し、感想(自由に書く欄)をお願いする */
export const ratedThanks = (rating: 'good' | 'bad', canNudge = false): Outgoing => ({
  text: `おおきに!
評価を受け取りました。

よければ、感想をひとこと書いて、このまま送ってください。${rating === 'good' ? '良かったところ・もっとこうしてほしいところ' : 'どこが合わなかったか'}を、思ったままで大丈夫です。代表の玉岡が、1つずつ読みます。

書いてくださった方には、代表が内容を確かめたうえで、お礼に、使える回数を${FEEDBACK_BONUS}通分増やします(内容が読み取れない文は、対象外です)。

次に送る文を、感想として受け取ります。書かないときは、下のボタンを押してください。`,
  quickReplies: [{ label: '書かずに終える', text: COMMANDS.skipReason }, ...afterRating(canNudge, false)],
});

/**
 * 感想を書いてくれたとき。続けて、感想を外に出してよいかを聞く(2026年12月25日 代表の指示: 使った方の声を、同意をもらって集める)。
 * 同意は、感想1つごと。選ばなければ、紹介しない。お礼の通数とは、切り離す(同意を、通数で買わない)
 */
export const VOICE_WORD = '紹介をやめる';
export const FEEDBACK_WRITTEN: Outgoing = {
  text: `おおきに!
感想を受け取りました。代表の玉岡が読みます。内容を確かめたうえで、お礼に使える回数を${FEEDBACK_BONUS}通分増やしたときは、このトークでお知らせします。

もう1つ、お願いです。いまの感想を、当社のホームページや資料で紹介してもよいでしょうか。

・お名前は出しません。「maido! AIエージェントを使った方」とだけ書きます。
・個人や会社が分かる言葉は、外します。長いときは、意味を変えずに短くします。
・紹介してよい感想は、${KEEP_DAYS}日を過ぎても残します。
・あとから「${VOICE_WORD}」と送ると、取り消せます。

どちらを選んでも、お礼には関係ありません。選ばなければ、紹介しません。`,
  quickReplies: [
    { label: '紹介してよい', text: COMMANDS.voiceOk },
    { label: '紹介しない', text: COMMANDS.voiceNo },
    NAV_NEW,
  ],
};

/** 感想の紹介に、同意してくれたとき */
export const VOICE_OK: Outgoing = {
  text: `おおきに!
感想の紹介に、同意をいただきました。載せる前に、代表の玉岡が読みます。載せないこともあります。

取り消したいときは、いつでも「${VOICE_WORD}」と送ってください。`,
  quickReplies: [NAV_NEW, NAV_BOOK],
};
export const VOICE_NO: Outgoing = {
  text: '分かりました。感想は、紹介しません。代表が読むだけにします。',
  quickReplies: [NAV_NEW, NAV_BOOK],
};
/** 同意のボタンが押されたが、感想の文が残っていないとき(消したあと・日数が過ぎたあと) */
export const VOICE_NONE: Outgoing = {
  text: '紹介できる感想が、当社の記録に残っていませんでした。次に感想を書いていただいたときに、あらためてお聞きします。',
  quickReplies: [NAV_NEW],
};
export const VOICE_OFF: Outgoing = {
  text: '感想の紹介を、取り消しました。これまでに同意いただいた感想は、当社の記録から消し、これからの紹介に使いません。すでに載せているものがあれば、外します。',
  quickReplies: [NAV_NEW],
};

/** 代表が感想を読んで、お礼の通数を足したときに、送る文(管理画面から。こちらから送る1通) */
export const bonusSent = (leftLine: string): string =>
  `おおきに!\n感想を読みました。お礼に、使える回数を${FEEDBACK_BONUS}通分増やしました。${leftLine ? `\n${leftLine}` : ''}`;

/**
 * ボタンを使わず、文字で打ったときの言い方のゆれを、決まった言葉に読みかえる(2026年12月24日 夜)。
 * 読みかえないと、AIが答えて1通に数えられ、利用者が損をする。文の全体が一致したときだけ読みかえる
 */
const ALIASES: Record<string, string[]> = {
  // 前の呼び名(「注意」)でも、利用条件が届くようにする(2026年12月26日 呼び名を「利用条件」にそろえた)
  [COMMANDS.notice]: ['注意', '注意事項', '利用条件を読む', '利用規約', '規約'],
  [COMMANDS.howto]: ['つかいかた', '使いかた', 'ヘルプ', 'help', '使い方を教えて', '使い方を見る'],
  [COMMANDS.done]: ['終わり', 'おわり', '終了', '終える', '相談を終える', 'この相談を終える', '今日はここまで', '今日はここまでにします'],
  [COMMANDS.otherScene]: ['新しい相談', '新しい相談をする', '相談を始める', '別の相談', '別の相談をしたい'],
  [COMMANDS.notebook]: ['これまでの型', '型の手帳', '手帳', '記録を見る', 'これまでの記録'],
  [COMMANDS.consult]: ['個別相談', '個別相談したい', '個別相談を希望'],
  [COMMANDS.handoff]: ['相談の内容を代表に渡す', '内容を渡す', '引き継ぐ'],
  [COMMANDS.handoffOff]: ['引き継ぎをやめる', '引継ぎをやめる', '引き継ぎをやめたい'],
  [COMMANDS.voiceOk]: ['紹介してよい', '紹介してもよい', '紹介していい'],
  [COMMANDS.voiceNo]: ['紹介しない', '紹介しないで'],
  [COMMANDS.voiceOff]: ['紹介をやめる', '感想の紹介をやめる', '紹介をやめたい', '紹介を取り消す'],
  [COMMANDS.practice]: ['今日の一問', '1問', '練習', '練習する', '練習したい'],
  [COMMANDS.rephrase]: ['別の言い方で', '別の言い方で聞く', '別の言い方'],
};
export function resolveAlias(text: string): string {
  const word = normalizeWord(text);
  for (const [command, words] of Object.entries(ALIASES)) {
    if (words.some((w) => normalizeWord(w) === word)) return command;
  }
  return text;
}

/** お試しの終わりが近いとき(24時間を切ったとき)に、返事の後ろに1回だけ添える */
export const endSoonNote = (untilLabel: string): string => `\n\n(無料のお試しは、${untilLabel}ごろまでです)`;

/** 明日やることが決まった返事の後ろに、足す文(相談の終わり) */
export const closingNote = (leftLine: string): string =>
  `${OOKINI}\nこの相談は、ここまでです。やってみたら、どうだったかを一言送ってください。${leftLine ? `\n${leftLine}` : ''}\n\n${RATE_ASK}`;

/** 「この相談を終える」を押したとき。使った型と決めたことを添えて、役に立ったかを聞く */
export const endMessage = (recap: { kata?: string | null; action?: string | null }, leftLine: string): Outgoing => ({
  text: [
    OOKINI,
    '',
    'この相談は、ここまでにします。',
    ...(recap.kata ? [`使った型: ${recap.kata}`] : []),
    ...(recap.action ? [`決めたこと: ${recap.action}`] : []),
    ...(leftLine ? ['', leftLine] : []),
    '',
    RATE_ASK,
  ].join('\n'),
  quickReplies: [...RATE_BUTTONS, NAV_NEW],
  card: RATE_CARD,
});

// ── 返事ごとの評価(2026年12月24日 代表が決定: やりとりごとの満足度を取り、サービスの改善に使う) ──

/** ボタンの印(ポストバック)の形: fb:good:返事の番号 */
export const rateData = (rating: 'good' | 'bad', rid: string): string => `fb:${rating}:${rid}`;
export function parseRateData(data: string): { rating: 'good' | 'bad'; rid: string } | null {
  const m = /^fb:(good|bad):([A-Za-z0-9_-]{1,40})$/.exec(data);
  return m ? { rating: m[1] as 'good' | 'bad', rid: m[2] as string } : null;
}

/** AIの返事の下に、毎回つけるボタン。押しても、AIには渡らず、回数にも数えない */
export const rateButtons = (rid: string): QuickReply[] => [
  { label: '役に立った', text: 'この返事は、役に立ちました', data: rateData('good', rid) },
  { label: 'いまひとつ', text: 'この返事は、いまひとつでした', data: rateData('bad', rid) },
];

/** 「役に立った」を押したとき(このあとに、歩みに合ったボタンを、もう一度つける) */
export const RATED_GOOD: Outgoing = {
  text: `ありがとうございます。続きは、そのまま書いてください。`,
};

/** 「いまひとつ」を押したとき。理由を、一言だけ聞く(書かなくてもよい) */
export const RATED_BAD: Outgoing = {
  text: `教えてくださって、ありがとうございます。

どこが合わなかったかを、一言で書いてもらえますか。直すための材料にします。書かずに続けるときは、下のボタンを押してください。`,
  quickReplies: [{ label: '書かずに続ける', text: COMMANDS.skipReason }],
};

export const REASON_SKIPPED: Outgoing = {
  text: `分かりました。続きは、そのまま書いてください。`,
};

// ── 終わりと、次の日 ─────────────────────────────────────

// 相談の終わりの文は、上の endMessage(「この相談を終える」)と closingNote(明日やることが決まったとき)

export const FEEDBACK_REASON_THANKS: Outgoing = {
  text: `ありがとうございます。受け取りました。

次の相談は、下のボタンか、そのまま場面を書いてください。`,
  quickReplies: [NAV_NEW],
};

/** 「明日、声をかけてほしい」を押したとき */
export const NUDGE_ACCEPTED: Outgoing = {
  text: `分かりました。明日以降の8時から20時のあいだに、こちらから一言お送りします。この1通は、回数に数えません。お試しが終わったあとは、届きません。`,
  quickReplies: [NAV_NEW, NAV_BOOK],
};

/**
 * 次の日よりあとに「相談を始める」を押した方へ、前回決めたことを、先に1回だけ確かめる(2026年12月24日 夜)。
 * こちらから送る声かけ(nudge)と違い、利用者が来たときに返すので、LINEの月の通数に数えられない
 */
export const actionCheck = (action: string): Outgoing => ({
  text: `${MAIDO}

前回、「${action}」と決めていましたね。やってみましたか。
うまくいかなかったときも、そのまま教えてください。新しい相談に進むときは、下のボタンを押してください。`,
  quickReplies: [
    { label: 'やってみた', text: COMMANDS.did },
    { label: 'できなかった', text: COMMANDS.didNot },
    { label: 'まだ、これから', text: COMMANDS.notYet },
    NAV_NEW,
  ],
});

// ── 型の手帳(2026年12月24日 夜。続けた分が、見えるように) ─────────────────

/**
 * 5つの力の名前(2026年12月26日 代表が決定: 会話の途中では出さず、終わりに1回だけ出す)。
 * AIには書かせない。AIが残した記録の番号(power: 1〜5)から、ここで決まった文を作る。0 や範囲の外は、何も出さない。
 * 名前と問いは、サイトと同じもの(src/lib/fivePowers.ts)
 */
export const powerName = (power?: number | null): string | null => POWER_FLOW[(power ?? 0) - 1]?.name ?? null;
/** 札の1行: 「コミュニケーション力(それを、人にどう渡すか)」 */
export const powerLabel = (power?: number | null): string | null => {
  const p = POWER_FLOW[(power ?? 0) - 1];
  return p ? `${p.name}(${p.ask})` : null;
};
/** 明日やることが決まった返事に添える1文(札が送れないときの文に入る) */
export const powerNote = (power?: number | null): string | null => {
  const label = powerLabel(power);
  return label ? `今回の型は、5つの力のうち「${label}」にあたります。` : null;
};

export interface Notebook {
  /** 受け取った型(名前と、はじめて受け取った日。分かるときは、5つの力の番号)。古い順 */
  katas: { name: string; date: string; power?: number | null }[];
  /** 明日やることを、決めた回数 */
  decided: number;
  /** 「やってみた」と答えた回数 */
  did: number;
  /** いま決めていること */
  action: string | null;
}

export const notebookText = (n: Notebook): Outgoing => {
  if (n.katas.length === 0 && n.decided === 0) {
    return {
      text: `まだ、記録がありません。相談を1つ進めると、受け取った型が、ここにたまります。`,
      quickReplies: [NAV_NEW],
    };
  }
  return {
    text: '',
    card: { alt: recordAlt('これまでの記録', n), sheet: recordSheet('これまでの記録', n) },
    // 型があれば、そのまま練習に進める(押すのは1回)
    quickReplies: n.katas.length ? [NAV_PRACTICE, NAV_NEW] : [NAV_NEW],
  };
};

/** 記録を1枚にまとめる(型の手帳と、お試しのまとめで、同じ形を使う)。数字3つ・型の名前・いま決めていること、だけを置く */
const SHEET_KATA_MAX = 6;
export function recordSheet(title: string, n: Notebook, button?: { label: string; url: string }): NonNullable<NonNullable<Outgoing['card']>['sheet']> {
  const shown = n.katas.slice(-SHEET_KATA_MAX);
  const more = n.katas.length - shown.length;
  return {
    title,
    stats: [
      { value: String(n.katas.length), label: '受け取った型' },
      { value: String(n.decided), label: '決めたこと' },
      { value: String(n.did), label: 'やってみた' },
    ],
    groups: [
      { label: '受け取った型', lines: [...shown.map((k) => (powerName(k.power) ? `${k.name}(${powerName(k.power)})` : k.name)), ...(more > 0 ? [`ほか${more}つ`] : [])] },
      { label: 'いま決めていること', lines: n.action ? [n.action] : [] },
    ],
    ...(button ? { button } : {}),
    plain: [
      `${title}です。`,
      '',
      `【受け取った型】${n.katas.length}つ`,
      ...n.katas.slice(-15).map((k) => `・${k.name}(${powerName(k.power) ? `${powerName(k.power)}・` : ''}${k.date})`),
      '',
      `【明日やることを決めた回数】${n.decided}回`,
      `【やってみた、と答えた回数】${n.did}回`,
      ...(n.action ? ['', `いま決めていること: ${n.action}`] : []),
    ].join('\n'),
  };
}

/** 札が見えない画面(通知・読み上げ)に出る文。札の中身が、文だけで伝わるように書く */
const recordAlt = (title: string, n: Notebook): string =>
  `${title}。受け取った型 ${n.katas.length}つ、決めたこと ${n.decided}回、やってみた ${n.did}回。`;

/**
 * 明日やることが決まったときの札。決めた1文を、いちばん大きく置く(画面を残して、見返せるように)。
 * 中身は、AIが書いた記録の行(場面・型・明日やること)から作る。札が送れないときは、AIの文(plain)をそのまま送る
 */
export const decidedCard = (d: { action: string; scene?: string | null; kata?: string | null; power?: number | null }, plain: string): NonNullable<Outgoing['card']> => ({
  alt: `明日やること: ${d.action}`,
  sheet: {
    title: '明日やること',
    headline: d.action,
    stats: [],
    groups: [
      { label: '場面', lines: d.scene ? [d.scene] : [] },
      { label: '型', lines: d.kata ? [d.kata] : [] },
      // 型がどの力にあたるかを、終わりに1回だけ見せる(型が分かるときだけ)
      { label: '5つの力のうち', lines: d.kata && powerLabel(d.power) ? [powerLabel(d.power) as string] : [] },
    ],
    plain,
  },
});

/** お試しが終わったときに、1回だけ出す、まとめの札。下に、個別相談の予約ページを開くボタンを1つだけ置く */
export const trialRecapCard = (n: Notebook, bookUrl: string): NonNullable<Outgoing['card']> => ({
  alt: recordAlt('お試しのまとめ', n),
  sheet: recordSheet('お試しのまとめ', n, { label: '個別相談を予約する', url: bookUrl }),
});

// ── 今日の1問(2026年12月25日。相談ごとがない日にも、3分で型を使えるように) ──────

/** まだ型を受け取っていない方が、「今日の1問」を押したとき */
export const PRACTICE_NONE: Outgoing = {
  text: `今日の1問は、受け取った型を使う、3分ほどの練習です。相談を1つ進めて、型を受け取ると、ここで練習できます。`,
  quickReplies: [NAV_NEW],
};

/** その日の1問を、もう出しているとき */
export const PRACTICE_DONE: Outgoing = {
  text: `今日の1問は、もう出しています。答えは、そのまま書いて送れます。次の1問は、明日です。`,
  quickReplies: [NAV_NEW],
};

/** 回数に数えなかった返事の後ろに、添える1行 */
export const FREE_NOTE = '\n\n(この1通は、回数に数えていません)';

/** 次の日に、こちらから送る1通(押した方にだけ。1回だけ)。action は、相談者が決めた言葉のまま */
export const nudge = (action: string): Outgoing => ({
  text: `先日決めた「${action}」、やってみましたか。

うまくいかなかったときも、そのまま教えてください。`,
  quickReplies: [
    { label: 'やってみた', text: COMMANDS.did },
    { label: 'できなかった', text: COMMANDS.didNot },
    { label: 'まだ、これから', text: COMMANDS.notYet },
  ],
});

export const NOT_YET: Outgoing = {
  text: `大丈夫です。やってみたら、一言送ってください。`,
};
