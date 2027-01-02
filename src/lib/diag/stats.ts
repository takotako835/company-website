/**
 * 診断のデータの集計(管理画面で使う)。2026年12月12日
 * 数が少ないうちは、あてにならない。画面では、件数を必ず一緒に見せる(docs/09_diag-data.md)
 */
import { ITEM_POOL } from '../lp/diagItems';
import { SKILL_KEYS, type SkillKey } from '../lp/diagAttrs';
import type { RatingRow, ResultRow, SessionRow } from './server';

/** この件数に届くまでは「参考」と表示する */
export const ENOUGH = 30;

const mean = (list: number[]): number | null => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
export const round1 = (value: number | null): string => (value === null ? '—' : (Math.round(value * 10) / 10).toFixed(1));
const scoreOf = (row: ResultRow, key: SkillKey): number => row[`s_${key}` as 's_goal'];

export interface ItemStat {
  id: string;
  skill: string;
  text: string;
  n: number;
  /** 3点・2点・1点が選ばれた割合(%) */
  share: [number, number, number];
  /** 答えるまでの時間の中央値(秒) */
  medianSec: number | null;
  /** 先頭(いちばん上・いちばん左)に出た選択肢を選んだ割合 −(1/選択肢の数)。大きいと「先頭にあるから選ばれた」 */
  topBias: number | null;
  /** 3点を選んだ人と、選ばなかった人の、合計点の差。小さい(または負)と、その問いは力を見分けていない */
  gap: number | null;
  /** 選び直した人の割合(%) */
  changed: number | null;
  flag: string;
}

/**
 * choices は、1問の選択肢の数。偶然に先頭が選ばれる割合(1/choices)を引くのに使う。
 * 広告LPの診断は、版3(2026年12月23日)から2択。受講する方の20問と、法人向けは3択
 */
export function itemStats(results: ResultRow[], choices = 3): ItemStat[] {
  const chance = 1 / choices;
  const byId = new Map<string, { picks: number[]; ms: number[]; top: number[]; totalsHi: number[]; totalsLo: number[]; chg: number[] }>();
  for (const row of results) {
    for (const item of row.items ?? []) {
      let bucket = byId.get(item.id);
      if (!bucket) byId.set(item.id, (bucket = { picks: [], ms: [], top: [], totalsHi: [], totalsLo: [], chg: [] }));
      bucket.picks.push(item.pick);
      if (typeof item.ms === 'number' && item.ms > 0) bucket.ms.push(item.ms);
      if (typeof item.pos === 'number') bucket.top.push(item.pos === 0 ? 1 : 0);
      if (typeof item.chg === 'number') bucket.chg.push(item.chg > 0 ? 1 : 0);
      (item.pick === 3 ? bucket.totalsHi : bucket.totalsLo).push(row.total);
    }
  }
  const out: ItemStat[] = [];
  for (const [id, bucket] of byId) {
    const question = ITEM_POOL.find((item) => item.id === id);
    const n = bucket.picks.length;
    const share = [3, 2, 1].map((point) => Math.round((bucket.picks.filter((pick) => pick === point).length / n) * 100)) as [number, number, number];
    const sorted = [...bucket.ms].sort((a, b) => a - b);
    const hi = mean(bucket.totalsHi);
    const lo = mean(bucket.totalsLo);
    const gap = hi !== null && lo !== null ? hi - lo : null;
    const top = mean(bucket.top);
    const flags: string[] = [];
    if (n >= ENOUGH) {
      if (Math.max(...share) >= 80) flags.push('答えが1つに集まっている');
      if (gap !== null && gap < 10) flags.push('力を見分けていない');
      if (top !== null && top - chance > 0.12) flags.push('先頭にあると選ばれやすい');
    }
    out.push({
      id,
      skill: question?.skill ?? id.replace(/[-\d]+$/, ''),
      text: question?.text ?? '',
      n,
      share,
      medianSec: sorted.length ? Math.round(sorted[Math.floor(sorted.length / 2)]! / 100) / 10 : null,
      topBias: top === null ? null : top - chance,
      gap,
      changed: bucket.chg.length ? Math.round((mean(bucket.chg) ?? 0) * 100) : null,
      flag: n < ENOUGH ? '' : flags.join('・'),
    });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

export interface GroupMean {
  key: string;
  n: number;
  total: number | null;
  scores: (number | null)[];
}

/** 職種・年数・業種ごとの平均(値が入っている記録だけ) */
export function groupMeans(results: ResultRow[], field: 'job' | 'years' | 'ind' | 'source'): GroupMean[] {
  const groups = new Map<string, ResultRow[]>();
  for (const row of results) {
    const key = row[field];
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.entries()]
    .map(([key, list]) => ({
      key,
      n: list.length,
      total: mean(list.map((row) => row.total)),
      scores: SKILL_KEYS.map((skill) => mean(list.map((row) => scoreOf(row, skill)))),
    }))
    .sort((a, b) => b.n - a.n);
}

export interface SkillEffect {
  skill: SkillKey;
  focusedN: number;
  focused: number | null;
  otherN: number;
  other: number | null;
}

/**
 * 「扱った力は、次の測定で動いたか」。同じ方の、続けて測った2回のあいだにあったセッションを見て、
 * その力を扱った区間と、扱わなかった区間の、点の動きをくらべる
 */
export function skillEffects(results: ResultRow[], sessions: SessionRow[]): SkillEffect[] {
  const focused: Record<string, number[]> = {};
  const other: Record<string, number[]> = {};
  for (const key of SKILL_KEYS) {
    focused[key] = [];
    other[key] = [];
  }
  const byMember = new Map<number, ResultRow[]>();
  for (const row of results) {
    if (row.member_id === null || row.form !== 'long') continue;
    byMember.set(row.member_id, [...(byMember.get(row.member_id) ?? []), row]);
  }
  for (const [memberId, list] of byMember) {
    list.sort((a, b) => a.ts.localeCompare(b.ts));
    const own = sessions.filter((session) => session.member_id === memberId);
    for (let i = 1; i < list.length; i++) {
      const from = list[i - 1]!.ts.slice(0, 10);
      const to = list[i]!.ts.slice(0, 10);
      const between = own.filter((session) => session.held_on >= from && session.held_on <= to);
      if (!between.length) continue;
      const touched = new Set(between.flatMap((session) => session.skills.split(',').filter(Boolean)));
      for (const key of SKILL_KEYS) {
        const delta = scoreOf(list[i]!, key) - scoreOf(list[i - 1]!, key);
        (touched.has(key) ? focused : other)[key]!.push(delta);
      }
    }
  }
  return SKILL_KEYS.map((skill) => ({
    skill,
    focusedN: focused[skill]!.length,
    focused: mean(focused[skill]!),
    otherN: other[skill]!.length,
    other: mean(other[skill]!),
  }));
}

export interface SelfGap {
  skill: SkillKey;
  n: number;
  /** ご本人の点 − 代表の採点(正なら、ご本人のほうが高く見ている) */
  gap: number | null;
}

/** 代表の採点と、その前後45日でいちばん近い、ご本人の測定をくらべる */
export function selfVsTrainer(results: ResultRow[], ratings: RatingRow[]): SelfGap[] {
  const gaps: Record<string, number[]> = {};
  for (const key of SKILL_KEYS) gaps[key] = [];
  for (const rating of ratings) {
    const at = new Date(`${rating.rated_on}T00:00:00Z`).getTime();
    const near = results
      .filter((row) => row.member_id === rating.member_id && row.form === 'long')
      .map((row) => ({ row, distance: Math.abs(new Date(row.ts).getTime() - at) }))
      .filter(({ distance }) => distance <= 45 * 86400000)
      .sort((a, b) => a.distance - b.distance)[0]?.row;
    if (!near) continue;
    for (const key of SKILL_KEYS) {
      const rated = rating[`s_${key}` as 's_goal'];
      if (typeof rated === 'number') gaps[key]!.push(scoreOf(near, key) - rated);
    }
  }
  return SKILL_KEYS.map((skill) => ({ skill, n: gaps[skill]!.length, gap: mean(gaps[skill]!) }));
}

export interface TeamReport {
  n: number;
  enough: boolean;
  total: number | null;
  scores: (number | null)[];
  /** いちばん低い力が、どれだったかの数 */
  weakest: number[];
  byWho: { who: string; n: number; scores: (number | null)[] }[];
  /** ふたりで測った組の数と、いちばんズレた力の数 */
  pairs: number;
  zureTop: Record<string, number>;
}

/** 会社・部署のまとめ。人数が minN に届くまでは、中身を出さない(誰の答えか、分かってしまうため) */
export function teamReport(results: ResultRow[], minN: number): TeamReport {
  const n = results.length;
  const enough = n >= minN;
  const empty: TeamReport = { n, enough, total: null, scores: SKILL_KEYS.map(() => null), weakest: SKILL_KEYS.map(() => 0), byWho: [], pairs: 0, zureTop: {} };
  if (!enough) return empty;
  const weakest = SKILL_KEYS.map(() => 0);
  for (const row of results) {
    const scores = SKILL_KEYS.map((key) => scoreOf(row, key));
    if (scores.every((value) => value === scores[0])) continue;
    weakest[scores.indexOf(Math.min(...scores))]!++;
  }
  const whos = [...new Set(results.map((row) => row.who ?? ''))].filter(Boolean);
  const zureRows = results.filter((row) => row.zure && typeof row.zure === 'object');
  const zureTop: Record<string, number> = {};
  for (const row of zureRows) {
    const top = String((row.zure as Record<string, unknown>).top ?? '');
    if (top) zureTop[top] = (zureTop[top] ?? 0) + 1;
  }
  return {
    n,
    enough,
    total: mean(results.map((row) => row.total)),
    scores: SKILL_KEYS.map((key) => mean(results.map((row) => scoreOf(row, key)))),
    weakest,
    byWho: whos
      .map((who) => {
        const list = results.filter((row) => row.who === who);
        // 立場ごとの内訳も、人数が届いたものだけ
        return { who, n: list.length, scores: list.length >= minN ? SKILL_KEYS.map((key) => mean(list.map((row) => scoreOf(row, key)))) : SKILL_KEYS.map(() => null) };
      })
      .sort((a, b) => b.n - a.n),
    pairs: zureRows.length >= minN ? zureRows.length : 0,
    zureTop: zureRows.length >= minN ? zureTop : {},
  };
}

/** 修了後の変化の答えを、問いごとに数える */
export function tally(list: Record<string, string>[], key: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const answers of list) {
    const value = answers[key];
    if (value) out[value] = (out[value] ?? 0) + 1;
  }
  return out;
}

// ----- 結果レポート(期間を決めて、印刷・CSV で出す)。2026年12月22日 -----

/** 記録の日時(UTC)を、日本時間の日付(YYYY-MM-DD)に直す */
export const jstDate = (ts: string): string => {
  const at = new Date(ts).getTime();
  return Number.isFinite(at) ? new Date(at + 9 * 3600000).toISOString().slice(0, 10) : '';
};
/** 日本時間の日時(YYYY-MM-DD HH:MM) */
export const jstDateTime = (ts: string): string => {
  const at = new Date(ts).getTime();
  return Number.isFinite(at) ? new Date(at + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ') : '';
};

/** 期間(日本時間の日付。両端を含む)で絞る。空のほうは、絞らない */
export function inPeriod(results: ResultRow[], from: string | null, to: string | null): ResultRow[] {
  return results.filter((row) => {
    const day = jstDate(row.ts);
    return (!from || day >= from) && (!to || day <= to);
  });
}

/**
 * いちばん低い力(5つが同じ点のときは、なし)。
 * 同じ点で並んだときは、先に出る力=仕事が進む順で手前の力(2026年12月24日。結果の画面の決め方を変えたのに合わせた)。
 * 前の決め方: あとに出る力(2026年12月23日 修正。診断の結果の画面で「次に鍛える1か所」として出る力と、同じにする。
 * 決め方は src/lib/lp/yoyuuDiag.ts の resultFromPowers。前は先に出る力を数えていて、画面に出た力と食い違っていた)
 * 2027年1月3日: 広告LPの診断では、同じ点で並んだときに、ご本人が場面で選ぶ。選んだ記録(grow_pick)があれば、その力を返す
 */
export function weakestOf(row: ResultRow): SkillKey | null {
  const scores = SKILL_KEYS.map((key) => scoreOf(row, key));
  if (scores.every((value) => value === scores[0])) return null;
  const low = Math.min(...scores);
  const picked = pickedOf(row);
  if (picked && scoreOf(row, picked) === low) return picked;
  return SKILL_KEYS[scores.indexOf(low)] ?? null;
}

/** 同じ点で並んだ力の中から、ご本人が選んだ力(選んでいなければ、なし) */
export function pickedOf(row: ResultRow): SkillKey | null {
  const pick = row.grow_pick ?? '';
  return (SKILL_KEYS as readonly string[]).includes(pick) ? (pick as SkillKey) : null;
}

/**
 * テストらしい回答か(2027年1月3日)。消さずに残し、まとめの数字からだけ、のぞく。
 * - 20秒未満で終えている(10問は、読むだけでも20秒では終わらない。動作確認や、自動のアクセスとみる)
 * - 経路タグが test で始まる(動作確認のときに付けるタグ)
 * 受講する方の測定は、番号を入れて測るので、ここでは見ない
 */
export const TEST_FAST_MS = 20000;
export function testReason(row: ResultRow): string {
  if (row.source === 'member' || row.member_id) return '';
  if (/^test/i.test(row.src ?? '')) return '経路が test';
  if (row.duration_ms !== null && row.duration_ms !== undefined && row.duration_ms < TEST_FAST_MS) return '20秒未満';
  return '';
}
export const isTestLike = (row: ResultRow): boolean => testReason(row) !== '';

/** いちばん低い点の力が、2つ以上あるか(「次に鍛える1か所」が、同点の中から選ばれたもの) */
export function weakestTied(row: ResultRow): boolean {
  const scores = SKILL_KEYS.map((key) => scoreOf(row, key));
  const low = Math.min(...scores);
  return scores.filter((value) => value === low).length > 1 && !scores.every((value) => value === scores[0]);
}

/** 合計点(200〜500)の区切り */
export const TOTAL_BANDS: [number, number][] = [
  [200, 249],
  [250, 299],
  [300, 349],
  [350, 399],
  [400, 449],
  [450, 500],
];

export interface PeriodReport {
  n: number;
  total: number | null;
  scores: (number | null)[];
  /** いちばん低い力が、どれだったかの数(SKILL_KEYS の順) */
  weakest: number[];
  /** いちばん低い点だった数(同点の力を、すべて数える。1回の測定で、2つ以上の力に入ることがある。SKILL_KEYS の順)。5つが同じ点の回は、数えない */
  lowestAny: number[];
  /** 合計点の区切りごとの数(TOTAL_BANDS の順) */
  bands: number[];
  /** 測り直しの数 */
  retest: number;
  /** いちばん低い力が、同点の中から選ばれた数 */
  tied: number;
  /** そのうち、ご本人が場面で選んだ数(2027年1月3日から) */
  picked: number;
  /** そのうち、選ぶ画面で、選ばずに進んだ数 */
  pickSkipped: number;
}

/** 設問が同じもの同士のまとめ(設問の違うものを、足し合わせない。呼ぶ側で分けてから渡す) */
export function periodReport(results: ResultRow[]): PeriodReport {
  const weakest = SKILL_KEYS.map(() => 0);
  const lowestAny = SKILL_KEYS.map(() => 0);
  const bands = TOTAL_BANDS.map(() => 0);
  for (const row of results) {
    const key = weakestOf(row);
    if (key) {
      weakest[SKILL_KEYS.indexOf(key)]!++;
      const scores = SKILL_KEYS.map((skill) => scoreOf(row, skill));
      const low = Math.min(...scores);
      scores.forEach((value, index) => {
        if (value === low) lowestAny[index]!++;
      });
    }
    const index = TOTAL_BANDS.findIndex(([low, high]) => row.total >= low && row.total <= high);
    if (index >= 0) bands[index]!++;
  }
  return {
    n: results.length,
    total: mean(results.map((row) => row.total)),
    scores: SKILL_KEYS.map((key) => mean(results.map((row) => scoreOf(row, key)))),
    weakest,
    lowestAny,
    bands,
    retest: results.filter((row) => row.retest).length,
    tied: results.filter((row) => weakestTied(row)).length,
    picked: results.filter((row) => pickedOf(row) !== null).length,
    pickSkipped: results.filter((row) => row.grow_pick === 'skip').length,
  };
}

/** 週ごとの件数(月曜始まり・日本時間)。記録のない週も、0件で出す */
export function weeklyCounts(results: ResultRow[]): { week: string; n: number }[] {
  const mondayOf = (day: string): string => {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
  };
  const counts = new Map<string, number>();
  for (const row of results) {
    const day = jstDate(row.ts);
    if (!day) continue;
    const week = mondayOf(day);
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }
  const weeks = [...counts.keys()].sort();
  if (!weeks.length) return [];
  const out: { week: string; n: number }[] = [];
  const cursor = new Date(`${weeks[0]}T00:00:00Z`);
  const end = new Date(`${weeks[weeks.length - 1]}T00:00:00Z`);
  for (let guard = 0; cursor <= end && guard < 520; guard++) {
    const week = cursor.toISOString().slice(0, 10);
    out.push({ week, n: counts.get(week) ?? 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return out;
}
