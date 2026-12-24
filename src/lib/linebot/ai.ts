/**
 * LINEのAIチャットの、AIを呼ぶところ。2026年12月24日
 * - AIの種類は Claude Opus 5.6(2026年12月24日 代表が決定。はじめは 5.5 で、同じ日に 5.6 に変えた。単価は同じ)
 * - 「考え方の資料」は毎回同じ文なので、使い回し(prompt caching)の印を付ける
 * - 1通ごとに、使った量と原価(ドル)を返す。プランの回数と料金は、この実測で決める
 */
import Anthropic from '@anthropic-ai/sdk';
import { KNOWLEDGE } from './knowledge';
import { PERSONA } from './persona';


/**
 * AIの種類と単価(100万トークンあたり・ドル)。使い回しの書き込みは、5分なら入力の1.25倍、1時間なら2倍。
 * 既定は Claude Opus 5.6(2026年12月24日 代表が決定)。比べるときだけ、Render の LINE_BOT_MODEL に別の名前を入れる
 * (原価と満足度を、管理画面の「設定ごとの比べ」で見比べる。替えるかどうかは、代表が決める)。
 */
const MODELS = {
  'claude-opus-5-6': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
} as const;
type ModelId = keyof typeof MODELS;
export const DEFAULT_MODEL: ModelId = 'claude-opus-5-6';
export function botModel(): ModelId {
  const raw = process.env.LINE_BOT_MODEL?.trim() ?? '';
  return raw in MODELS ? (raw as ModelId) : DEFAULT_MODEL;
}

/**
 * 資料を覚えておく時間。既定は5分。LINE_BOT_CACHE_TTL に 1h を入れると、1時間。
 * 1時間は、書き込みの1回が高い(入力の2倍)かわりに、5分〜1時間あいた1通で、読み込み直しが起きない。
 * 管理画面の「資料の使い回しが効いた通数」が6割を切るようなら、1時間のほうが安くなる見込み。
 */
export function cacheTtl(): '5m' | '1h' {
  return process.env.LINE_BOT_CACHE_TTL?.trim() === '1h' ? '1h' : '5m';
}

/** AIに毎回渡す文(役と決まり + コラム・講座・HPの要点)。毎回同じ文なので、使い回しが効く */
export const SYSTEM_TEXT = `${PERSONA}\n${KNOWLEDGE}`;


export interface AiReply {
  ok: boolean;
  text: string;
  model: string;
  inTok: number;
  cacheReadTok: number;
  cacheWriteTok: number;
  outTok: number;
  costUsd: number;
  ms: number;
}

type Effort = 'low' | 'medium' | 'high';
export function effort(): Effort {
  const raw = process.env.LINE_BOT_EFFORT?.trim();
  return raw === 'low' || raw === 'high' ? raw : 'medium';
}

/** どの設定で答えたか(記録に残して、設定ごとに原価と満足度を比べる)。例: claude-opus-5-6|medium|5m */
export const settingLabel = (): string => `${botModel()}|${effort()}|${cacheTtl()}`;

/** AIに渡す1通(role と、文) */
export interface Turn {
  role: 'user' | 'assistant';
  body: string;
}

/** 同じ人の文が続いたときは1つにまとめ、利用者の文から始まる並びにする(AIの決まり) */
export function toMessages(turns: Turn[]): { role: 'user' | 'assistant'; content: string }[] {
  const out: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const turn of turns) {
    const last = out[out.length - 1];
    if (last && last.role === turn.role) last.content += `\n\n${turn.body}`;
    else out.push({ role: turn.role, content: turn.body });
  }
  while (out[0] && out[0].role !== 'user') out.shift();
  return out;
}

export async function askAi(history: Turn[], userText: string): Promise<AiReply> {
  const started = Date.now();
  const model = botModel();
  const price = MODELS[model];
  const ttl = cacheTtl();
  const empty: AiReply = { ok: false, text: '', model, inTok: 0, cacheReadTok: 0, cacheWriteTok: 0, outTok: 0, costUsd: 0, ms: 0 };
  try {
    const client = new Anthropic({ timeout: 50000, maxRetries: 1 });
    const response = await client.beta.messages.create({
      model,
      max_tokens: 4000,
      // 万一、AIが答えを断ったときに、別の種類で続ける(安全側の備え)
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: effort() },
      system: [{ type: 'text', text: SYSTEM_TEXT, cache_control: ttl === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' } }],
      messages: toMessages([...history, { role: 'user', body: userText }]),
    });
    const usage = response.usage;
    const inTok = usage.input_tokens ?? 0;
    const cacheReadTok = usage.cache_read_input_tokens ?? 0;
    const cacheWriteTok = usage.cache_creation_input_tokens ?? 0;
    const outTok = usage.output_tokens ?? 0;
    // 書き込みの単価は、覚えておく時間で違う(5分=入力の1.25倍、1時間=2倍)。内訳が返らないときは、頼んだ時間の単価で数える
    const write1h = usage.cache_creation?.ephemeral_1h_input_tokens ?? (ttl === '1h' ? cacheWriteTok : 0);
    const write5m = Math.max(0, cacheWriteTok - write1h);
    const costUsd =
      (inTok * price.input + cacheReadTok * price.cacheRead + write5m * price.input * 1.25 + write1h * price.input * 2 + outTok * price.output) / 1_000_000;
    const text = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim();
    return {
      ok: response.stop_reason !== 'refusal' && text.length > 0,
      text,
      model: response.model,
      inTok,
      cacheReadTok,
      cacheWriteTok,
      outTok,
      costUsd: Math.round(costUsd * 100000) / 100000,
      ms: Date.now() - started,
    };
  } catch {
    return { ...empty, ms: Date.now() - started };
  }
}
