/**
 * 1回のやりとりの流れ(v0.3・新しく足したファイル)。LINEやAIの呼び出しは、ここには書いていない。
 * 文を受け取って「何を送るか」を決めるところだけを、テストできる形で置いた。
 *
 * 使い方(LINEから文が届いたとき):
 *   const state = (保存してある SessionState) ?? newState();
 *   const plan = planTurn(state, { type: 'text', text: 届いた文 });
 *   if (plan.kind === 'fixed') {
 *     // AIを呼ばない。plan.messages を、そのまま送る。
 *     保存(plan.state);
 *   } else {
 *     // AIを呼ぶ。決まりの文は PERSONA + KNOWLEDGE(毎回同じ)。
 *     // いちばん新しい利用者の文として、plan.userContent(つづきのメモ + 届いた文)を渡す。
 *     // 履歴に残すのは、メモを除いた、届いた文だけにする。
 *     const result = finishTurn(plan.state, AIの返事);
 *     // result.message を送る。result.state を保存する。result.log を記録に残す。
 *   }
 *
 * ── あわせて、やっておきたいこと(ここには入れていない)──
 *  1. 待っている間の表示: AIの返事には数秒かかる。LINEの「読み込み中」の表示を出すと、
 *     届いたかどうかの不安が減る。
 *  2. 長さ: AIの返事の上限(max_tokens)は、400字と記録の行が入る大きさにする。途中で切れた返事は、
 *     記録の行がないので、log.issues に 'no_meta' が出る。続くようなら、上限を上げる。
 *  3. 履歴: AIに渡す履歴は、直近のやりとりだけでよい。前のことは、つづきのメモが覚えている。
 *  4. 記録を見る: log を週に一度見る。見るところは3つ。
 *       - どの力(power)の相談が多いか → コラムと講座の、次の題材。
 *       - どの歩み(step)で止まって帰るか → 2で止まる方が多ければ、「書いてみて」が重い。
 *       - 「いまひとつ」の理由 → 決まりの直しどころ。
 *  5. 次の日の声かけ(FEATURES.nudge): 決まった時刻に送る仕組みができたら、true にする。
 *     nudgeOptIn が true で、action がある方にだけ、lineMessages.ts の nudge(action) を1回送り、
 *     nudgeOptIn を false に戻す。押していない方には、送らない。
 */
import { COLUMNS, columnUrl } from './knowledge';
import {
  AFTER_ASK,
  AFTER_DECIDE,
  AFTER_KATA,
  AFTER_REVIEW,
  COMMANDS,
  CRISIS,
  ERROR,
  FEATURES,
  FEEDBACK_REASON_THANKS,
  NON_TEXT,
  NOTICE,
  NOT_YET,
  NUDGE_ACCEPTED,
  REASON_SKIPPED,
  STARTERS,
  TOO_LONG,
  type Outgoing,
  type QuickReply,
  STARTER_ASKS,
  HOWTO,
  MAIDO,
  NEW_SCENE,
  closingNote,
  endMessage,
  consultGuide,
  HANDOFF_OFF,
  VOICE_OK,
  VOICE_NO,
  VOICE_OFF,
  nothingToEnd,
  FEEDBACK_WAIT_MIN,
  FEEDBACK_WRITTEN,
  ratedThanks,
  actionCheck,
  afterRating,
  RATE_CARD,
  PRACTICE_NONE,
  PRACTICE_DONE,
  decidedCard,
  powerNote,
} from './lineMessages';
import { jstDayStart } from './limits';
import { CONSULT_TEXT, DIAGNOSIS_TEXT, LINKS } from './persona';
import { guardReply, type ReplyIssue, type ReplyMeta, type Step } from './replyGuard';

/** 利用者ごとに保存するもの。名前や会社名は入れない(場面と決めたことは、AIが名前を外して書く) */
export interface SessionState {
  step: Step;
  power: ReplyMeta['power'];
  scene: string | null;
  kata: string | null;
  action: string | null;
  consultShown: boolean;
  diagnosisShown: boolean;
  nameNoticeShown: boolean;
  /** 案内したコラムの id */
  columnsShown: string[];
  nudgeOptIn: boolean;
  feedbackAsked: boolean;
  /** 「いまひとつ」のあと、理由を待っている */
  awaitingReason: boolean;
  /** 紹介の文を、もう出したか(1回だけ) */
  shareShown?: boolean;
  /** この相談で、もう「maido!」と言ったか(新しい相談の最初に、1回だけ言う) */
  maidoSaid?: boolean;
  /** いちばん新しく決めた「明日やること」と、決めた時刻。新しい相談を始めても、消さない(次の日の確かめ・声かけに使う) */
  lastAction?: string | null;
  actionAt?: string | null;
  /** 決めたことを、やったかどうか、まだ確かめていない(次の日よりあとに「相談を始める」を押したとき、1回だけ聞く) */
  checkPending?: boolean;
  /** お試しの終わりが近い、と、もう伝えたか */
  endSoonShown?: boolean;
  /** 相談の終わりの評価のあと、感想を待っている(次の文を、感想として受け取る) */
  awaitingComment?: boolean;
  /** 感想をお願いした時刻。FEEDBACK_WAIT_MIN 分を過ぎたら、ふつうの相談として受ける */
  commentAskedAt?: string | null;
  /** いちばん新しく受け取った型。新しい相談を始めても、消さない(今日の1問に使う) */
  lastKata?: string | null;
  /** この相談で、聞き直し(別の言い方・例を2つ)を、もう使ったか。最初の1回は、回数に数えない */
  redoUsed?: boolean;
  /** 今日の1問を出した日(日本時間の、その日の始まり)。1日に1問 */
  practiceDay?: string | null;
  /** お試しのまとめの札を、もう出したか(1回だけ) */
  recapShown?: boolean;
  /**
   * 前の相談を覚えておくための記録(2026年12月25日)。新しい相談を始めても、消さない。
   * 会話の文ではなく、AIが名前を外して書いた短い書きとめだけ。「記録を消す」と、14日さわらなかったときに、消える。
   */
  /** いちばん新しく決めた相談の、場面 */
  lastScene?: string | null;
  /** これまでに受け取った型(古い順。同じ型は1回だけ。PAST_KATA_MAX まで) */
  pastKatas?: string[];
  /** いちばん新しく決めたことを、やってみたか(「やってみました」「まだです」のボタンの答え) */
  lastDid?: 'did' | 'didNot' | null;
}

/** 覚えておく型の数。多すぎると、AIが、古い型を無理に使おうとする */
export const PAST_KATA_MAX = 6;

export const newState = (): SessionState => ({
  step: 0,
  power: 0,
  scene: null,
  kata: null,
  action: null,
  consultShown: false,
  diagnosisShown: false,
  nameNoticeShown: false,
  columnsShown: [],
  nudgeOptIn: false,
  feedbackAsked: false,
  awaitingReason: false,
});

export type Incoming = { type: 'text'; text: string } | { type: 'other' };

/** 記録に残すもの。利用者の文そのものは、入れていない */
export interface TurnLog {
  route: 'ai' | 'starter' | 'end' | 'new_scene' | 'check' | 'consult' | 'handoff' | 'handoff_off' | 'voice_ok' | 'voice_off' | 'crisis' | 'non_text' | 'too_long' | 'command' | 'feedback_good' | 'feedback_bad' | 'feedback_reason' | 'error';
  step?: Step;
  power?: ReplyMeta['power'];
  kata?: string | null;
  issues?: ReplyIssue[];
  /** 「いまひとつ」の理由(利用者が書いた一言) */
  reason?: string;
  /** 相談の終わりの感想か(返事ごとの「いまひとつ」の理由と分ける) */
  comment?: boolean;
}

export type Plan =
  | { kind: 'fixed'; messages: Outgoing[]; state: SessionState; log: TurnLog }
  | { kind: 'ai'; userContent: string; state: SessionState; /** 回数に数えない返事か(聞き直しの最初の1回・今日の1問の出題) */ free?: boolean };

/** 一度に受け取る文の長さ。これより長いと、しぼって送り直してもらう */
export const MAX_INPUT_CHARS = 2000;

/**
 * 命に関わる言葉。あったら、AIに渡さず、決まった文を返す(命に関わる相談は、受け付けない)。
 * 「死ぬほど忙しい」のような言い回しは、拾わない。迷う言葉は、拾うほうに倒した
 * (まちがって拾っても、出るのは注意の文で、害が小さい)。足す言葉は、代表が決める。
 */
const CRISIS_RE =
  /死にたい|死にたく|死のう|死んでしまいたい|死んだほうが|死んだ方が|死ねたら|消えたい|消えてしまいたい|消えてなくなりたい|いなくなりたい|自殺|自死|命を絶|生きていたくない|生きていても仕方|生きるのに疲れ|生きることに疲れ|首を吊|飛び降り/;

export function detectCrisis(text: string): boolean {
  return CRISIS_RE.test(text.replace(/[\s ]/g, ''));
}

/** つづきのメモ。利用者の文の前に添える。決まりの文(PERSONA・KNOWLEDGE)には足さない */
export function buildMemo(s: SessionState): string {
  const lines: string[] = [];
  if (s.scene) lines.push(`前回の場面: ${s.scene}`);
  if (s.kata) lines.push(`渡した型: ${s.kata}`);
  if (s.action) lines.push(`決めたこと: ${s.action}`);

  // 新しい相談の始まり(いまの場面・型・決めたことが、まだない)には、終わった相談の書きとめを添える。
  // 前に受け取った型が今回も使えるなら、AIは新しい型を足さずに、その型をもう一度使う(persona.ts「これまでの相談」)
  if (!s.scene && !s.kata && !s.action) {
    const katas = (s.pastKatas?.length ? s.pastKatas : s.lastKata ? [s.lastKata] : []).slice(-PAST_KATA_MAX);
    const past: string[] = [];
    if (katas.length) past.push(`前に受け取った型: ${katas.join('、')}`);
    if (s.lastAction) {
      if (s.lastScene) past.push(`前の相談の場面: ${s.lastScene}`);
      const did = s.lastDid === 'did' ? 'やってみた、と答えた' : s.lastDid === 'didNot' ? 'まだ、と答えた' : 'やったかどうかは、聞いていない';
      past.push(`前の相談で決めたこと: ${s.lastAction}(${did})`);
    }
    if (past.length) lines.push('これまでの相談(終わった相談の記録)', ...past);
  }

  const shown: string[] = [];
  if (s.consultShown) shown.push('個別相談');
  if (s.diagnosisShown) shown.push('診断');
  if (s.nameNoticeShown) shown.push('名前の注意');
  const titles = COLUMNS.filter((c) => s.columnsShown.includes(c.id)).map((c) => `コラム「${c.title}」`);
  shown.push(...titles);
  if (shown.length) lines.push(`案内ずみ: ${shown.join('、')}`);

  if (!lines.length) return '';
  return `【つづきのメモ(プログラムからの記録です。相談者の文ではありません)】\n${lines.join('\n')}\n【メモここまで】\n\n`;
}

/** 文が届いたとき。AIを呼ぶか、決まった文を返すかを決める */
export function planTurn(state: SessionState, incoming: Incoming, info: { leftLine?: string } = {}): Plan {
  const fixed = (messages: Outgoing[], log: TurnLog, patch: Partial<SessionState> = {}): Plan => ({
    kind: 'fixed',
    messages,
    state: { ...state, ...patch },
    log,
  });

  if (incoming.type !== 'text') return fixed([NON_TEXT], { route: 'non_text' });
  const text = incoming.text.trim();

  // 1. 安全が、いちばん先
  if (detectCrisis(text)) return fixed([CRISIS], { route: 'crisis', step: 9 }, { step: 9, awaitingReason: false });

  // 2. 「いまひとつ」の理由を待っているとき(ボタンの文が来たら、理由としては受け取らず、そのボタンとして扱う)
  const isCommand = (Object.values(COMMANDS) as string[]).includes(text);
  // 「明日、声をかけてほしい」を出せるか(決めたことがあり、まだ確かめておらず、まだ頼まれていない)
  const canNudge = Boolean(state.lastAction && state.checkPending && !state.nudgeOptIn);
  // 2a. 相談の終わりの評価のあと、感想を待っているとき(時間がたっていたら、ふつうの相談として受ける)
  if (state.awaitingComment) {
    const asked = state.commentAskedAt ? new Date(state.commentAskedAt).getTime() : 0;
    const fresh = Date.now() - asked < FEEDBACK_WAIT_MIN * 60000;
    const cleared = { awaitingComment: false, commentAskedAt: null };
    if (text === COMMANDS.skipReason) return fixed([{ text: '分かりました。次の相談は、下のボタンか、そのまま場面を書いてください。', quickReplies: afterRating(canNudge) }], { route: 'command' }, cleared);
    if (fresh && !isCommand) {
      // お礼の通数は、ここでは足さない。代表が内容を確かめたあと、管理画面から足す
      return fixed([{ ...FEEDBACK_WRITTEN, quickReplies: [...(FEEDBACK_WRITTEN.quickReplies ?? []).slice(0, 2), ...afterRating(canNudge, false)] }], { route: 'feedback_reason', reason: [...text].slice(0, 400).join(''), comment: true }, cleared);
    }
    state = { ...state, ...cleared };
  }
  // 2b. 返事ごとの「いまひとつ」の理由を待っているとき(ボタンの文が来たら、理由としては受け取らず、そのボタンとして扱う)
  if (state.awaitingReason) {
    if (text === COMMANDS.skipReason) return fixed([REASON_SKIPPED], { route: 'command' }, { awaitingReason: false });
    if (!isCommand) {
      return fixed([FEEDBACK_REASON_THANKS], { route: 'feedback_reason', reason: [...text].slice(0, 200).join('') }, { awaitingReason: false });
    }
    state = { ...state, awaitingReason: false };
  }
  if (text === COMMANDS.skipReason) return fixed([REASON_SKIPPED], { route: 'command' });

  // 3. ボタンの文
  switch (text) {
    case COMMANDS.done:
      // 進めている相談がない(始める前・終えたあと)ときは、終わりのあいさつを重ねない
      if (state.step === 0) return fixed([nothingToEnd(info.leftLine ?? '')], { route: 'command' });
      // 相談を終える: 「maido! おおきに!」と、使った型・決めたこと・残りを返し、役に立ったかを聞く。次は、新しい相談として始まる
      return fixed(
        [endMessage({ kata: state.kata, action: state.action }, info.leftLine ?? '')],
        { route: 'end', step: state.step, power: state.power, kata: state.kata },
        { step: 0, maidoSaid: false, feedbackAsked: true, redoUsed: false },
      );
    case COMMANDS.good:
    case COMMANDS.bad: {
      // 相談の終わりの評価: 「おおきに!」と返し、感想(自由に書く欄)をお願いする
      const rating = text === COMMANDS.good ? 'good' : 'bad';
      return fixed(
        [ratedThanks(rating, canNudge)],
        { route: rating === 'good' ? 'feedback_good' : 'feedback_bad', step: state.step, power: state.power, kata: state.kata },
        { awaitingComment: true, commentAskedAt: new Date().toISOString(), awaitingReason: false },
      );
    }
    case COMMANDS.nudgeOn:
      if (FEATURES.nudge && (state.lastAction || state.action)) return fixed([NUDGE_ACCEPTED], { route: 'command' }, { nudgeOptIn: true });
      break;
    case COMMANDS.notYet:
      return fixed([NOT_YET], { route: 'command' }, { checkPending: false });
    case COMMANDS.did:
    case COMMANDS.didNot:
      // 答えは、AIが受けて、次の1歩につなげる。確かめは済んだことにする
      state = { ...state, checkPending: false, lastDid: text === COMMANDS.did ? 'did' : 'didNot' };
      break;
    case COMMANDS.notice:
      return fixed([NOTICE], { route: 'command' });
    case COMMANDS.howto:
      return fixed([HOWTO], { route: 'command' });
    case COMMANDS.consult:
      // 下のメニューの「個別相談」。案内ずみの印をつける(AIが、同じ案内をくり返さないように)
      return fixed([consultGuide(LINKS.consultBook)], { route: 'consult' }, { consultShown: true });
    case COMMANDS.handoff:
      // 文は、受け口(webhook.ts)が作る(番号が要るため)。ここでは、何をするかだけを決める
      return fixed([], { route: 'handoff' }, { consultShown: true });
    case COMMANDS.handoffOff:
      return fixed([HANDOFF_OFF], { route: 'handoff_off' });
    case COMMANDS.voiceOk:
      // 感想の文は、受け口(webhook.ts)が記録から引く。残っていなければ、受け口が別の文を返す
      return fixed([VOICE_OK], { route: 'voice_ok' });
    case COMMANDS.voiceNo:
      return fixed([VOICE_NO], { route: 'command' });
    case COMMANDS.voiceOff:
      return fixed([VOICE_OFF], { route: 'voice_off' });
    case COMMANDS.otherScene:
      // 前回決めたことがあり、日が変わっているときは、先に1回だけ「やってみましたか」と聞く
      if (state.checkPending && state.lastAction && state.actionAt && state.actionAt < jstDayStart()) {
        return fixed([actionCheck(state.lastAction)], { route: 'check' }, { checkPending: false, nudgeOptIn: false, maidoSaid: true });
      }
      // 新しい相談: 前の場面・型・決めたことを、メモから外す。「maido!」と、場面を聞く文を、決まった文で返す(AIを呼ばない)
      return fixed([NEW_SCENE], { route: 'new_scene' }, { step: 0, power: 0, scene: null, kata: null, action: null, maidoSaid: true, feedbackAsked: false, redoUsed: false });
    case COMMANDS.rephrase:
    case COMMANDS.examples:
      // 聞き直し: 型を渡したあとの、最初の1回は、回数に数えない(分かりにくかったのは、こちらの説明なので)
      if (state.kata && state.step !== 0 && !state.redoUsed) {
        return { kind: 'ai', userContent: buildMemo(state) + text, state: { ...state, redoUsed: true }, free: true };
      }
      break;
    case COMMANDS.practice: {
      // 今日の1問: 受け取った型を使う練習を、AIが1問出す。1日に1問。出題は、回数に数えない(答えへの返事は、数える)
      const kata = state.lastKata ?? state.kata;
      if (!kata) return fixed([PRACTICE_NONE], { route: 'command' });
      const today = jstDayStart();
      if (state.practiceDay === today) return fixed([PRACTICE_DONE], { route: 'command' });
      const next: SessionState = { ...state, step: 0, power: 0, scene: null, kata, action: null, maidoSaid: false, feedbackAsked: false, redoUsed: false, practiceDay: today };
      const ask = `【練習の頼み(プログラムからの記録です。相談者の文ではありません)】\n型「${kata}」を使う練習を、1問だけ出してください。\n【頼みここまで】\n\n`;
      return { kind: 'ai', userContent: buildMemo(next) + ask + text, state: next, free: true };
    }
  }

  // 4. 長すぎる文
  if ([...text].length > MAX_INPUT_CHARS) return fixed([TOO_LONG], { route: 'too_long' });

  // 5. はじめのボタンで始まった相談(まだ場面を聞いていないとき)は、最初の聞き返しを、決まった文で返す。
  //    AIを呼ぶのは、場面を書いてもらってから。この往復は、会話の記録に残して、次の回にAIへ見せる(webhook.ts)
  const starter = state.step === 0 ? STARTERS.findIndex((b) => b.text === text) : -1;
  if (starter >= 0 && STARTER_ASKS[starter]) {
    const ask = state.maidoSaid ? STARTER_ASKS[starter] : `${MAIDO}\n\n${STARTER_ASKS[starter]}`;
    return fixed([{ text: ask }], { route: 'starter', step: 1 }, { step: 1, maidoSaid: true });
  }

  // 6. AIに渡す
  return { kind: 'ai', userContent: buildMemo(state) + text, state };
}

/** 歩みに合ったボタン */
export const quickFor = (step: Step): QuickReply[] => QUICK_BY_STEP[step]();

const QUICK_BY_STEP: Record<Step, () => QuickReply[]> = {
  0: () => STARTERS,
  1: () => AFTER_ASK,
  2: () => AFTER_KATA,
  3: () => AFTER_REVIEW,
  4: () => AFTER_DECIDE(),
  9: () => [],
};

/** AIの返事が届いたとき。点検して、送るものと、次の状態を決める */
export function finishTurn(
  state: SessionState,
  rawReply: string,
  info: { leftLine?: string } = {},
): { message: Outgoing; state: SessionState; log: TurnLog; /** あるときは、message の代わりに、この順で送る(札 → 締めの文) */ parts?: Outgoing[] } {
  const guarded = guardReply(rawReply);
  const { meta, issues } = guarded;
  let text = guarded.text;
  if (!text) return { message: ERROR, state, log: { route: 'error', issues } };

  const next: SessionState = { ...state };

  // 記録の行から
  if (meta) {
    next.step = meta.step;
    if (meta.power) next.power = meta.power;
    if (meta.scene) next.scene = meta.scene;
    if (meta.kata) {
      next.kata = meta.kata;
      next.lastKata = meta.kata;
      // 受け取った型を、覚えておく(同じ型は、いちばん新しい位置へ)
      next.pastKatas = [...(next.pastKatas ?? []).filter((k) => k !== meta.kata), meta.kata].slice(-PAST_KATA_MAX);
    }
    if (meta.action) next.action = meta.action;
  }

  // 返事の本文から(AIの言うことではなく、実際に送る文を見る)
  if (text.includes(CONSULT_TEXT)) next.consultShown = true;
  if (text.includes(DIAGNOSIS_TEXT)) next.diagnosisShown = true;
  if (text.includes('書かなくて大丈夫です') || text.includes('書かないでください')) next.nameNoticeShown = true;
  for (const c of COLUMNS) {
    if (text.includes(columnUrl(c)) && !next.columnsShown.includes(c.id)) next.columnsShown = [...next.columnsShown, c.id];
  }

  // 記録の行が読めないときは、ボタンを出さない(まちがった歩みのボタンを出すより、ないほうがよい)
  const quickReplies = meta ? QUICK_BY_STEP[meta.step]() : [];

  // あいさつ(AIには書かせず、ここで足す)
  // 新しい相談の、最初の返事: 「maido!」で始める(お受けできない相談の返事には、つけない)
  if (meta && meta.step !== 9 && state.step === 0 && !state.maidoSaid) {
    text = `${MAIDO}\n\n${text}`;
    next.maidoSaid = true;
  }
  // 明日やることが決まった: 相談は、ここで終わり。「maido! おおきに!」と残りを添え、次は新しい相談として始める
  let parts: Outgoing[] | undefined;
  if (meta?.step === 4) {
    // 決めたことを、1枚の札にする(決めた1文が、いちばん大きい)。そのあとに、締めの文と、評価の札
    // 型がどの力にあたるかを、1文で添える(AIには書かせない。型と力が分かるときだけ)
    const note = next.kata ? powerNote(next.power) : null;
    if (meta.action) {
      parts = [
        { text: '', card: decidedCard({ action: meta.action, scene: next.scene, kata: next.kata, power: next.power }, note ? `${text}\n\n${note}` : text) },
        { text: closingNote(info.leftLine ?? ''), quickReplies, card: RATE_CARD },
      ];
    }
    text = `${text}${note ? `\n\n${note}` : ''}\n\n${closingNote(info.leftLine ?? '')}`;
    next.step = 0;
    next.maidoSaid = false;
    next.feedbackAsked = false;
    next.redoUsed = false;
    next.lastAction = next.action;
    next.lastScene = next.scene;
    next.lastDid = null;
    next.actionAt = new Date().toISOString();
    next.checkPending = true;
  }

  return {
    message: { text, ...(quickReplies.length ? { quickReplies } : {}), ...(meta?.step === 4 ? { card: RATE_CARD } : {}) },
    state: next,
    log: { route: 'ai', step: meta?.step, power: meta?.power, kata: meta?.kata ?? null, issues },
    ...(parts ? { parts } : {}),
  };
}
