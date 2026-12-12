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
  /** いちばん上に出たときに、いちばん上を選んだ割合 −(1/選択肢の数)。大きいと「上にあるから選ばれた」 */
  topBias: number | null;
  /** 3点を選んだ人と、選ばなかった人の、合計点の差。小さい(または負)と、その問いは力を見分けていない */
  gap: number | null;
  /** 選び直した人の割合(%) */
  changed: number | null;
  flag: string;
}

export function itemStats(results: ResultRow[]): ItemStat[] {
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
      if (top !== null && top - 1 / 3 > 0.12) flags.push('上にあると選ばれやすい');
    }
    out.push({
      id,
      skill: question?.skill ?? id.replace(/[-\d]+$/, ''),
      text: question?.text ?? '',
      n,
      share,
      medianSec: sorted.length ? Math.round(sorted[Math.floor(sorted.length / 2)]! / 100) / 10 : null,
      topBias: top === null ? null : top - 1 / 3,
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
