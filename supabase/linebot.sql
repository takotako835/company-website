-- ============================================================
--  LINEのAIチャット(テスト中)。2026年12月24日 追加
--  Supabase の SQL Editor に、このファイル全体を貼り付けて実行する(何度実行してもよい)
--  考え方: docs/content/line-bot.md
-- ============================================================

-- 利用者(LINEの利用者IDごとに1行)。名前は持たない
create table if not exists line_bot_users (
  line_user_id text primary key,
  created_at timestamptz not null default now(),
  consent_at timestamptz,             -- 記録と利用に同意した日時。空のあいだは、AIは答えない
  plan text not null default 'free',  -- free(お試し) / paid(有料)
  free_used int not null default 0,   -- お試しで使った通数(1回きり)
  period_key text,                    -- (使っていない。はじめは暦の月で区切っていた)
  period_used int not null default 0, -- 有料の期間に使った通数
  note text
);

-- 2026年12月24日 追加: お試しは「始めてから3日間」、有料は「払ってから1か月」で区切る
alter table line_bot_users add column if not exists trial_started_at timestamptz; -- お試しを始めた日時(最初に同意したとき)
alter table line_bot_users add column if not exists paid_until timestamptz;       -- 有料の期間の終わり

-- 会話の記録(利用者の文と、返した文。1通で1行)
create table if not exists line_bot_messages (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  line_user_id text not null,
  role text not null,                 -- user / assistant
  kind text not null default 'ai',    -- ai(AIの会話) / system(案内の文)
  body text not null,
  model text,                         -- 答えたAIの種類
  in_tok int,                         -- 使い回しでない入力
  cache_read_tok int,                 -- 使い回せた入力
  cache_write_tok int,                -- 使い回しのために書いた入力
  out_tok int,
  cost_usd numeric(10, 5),            -- この1通の原価(ドル)
  ms int                              -- 返事までの時間
);
create index if not exists line_bot_messages_user_idx on line_bot_messages (line_user_id, ts);
create index if not exists line_bot_messages_ts_idx on line_bot_messages (ts);

-- 同じ知らせが2回届いたときに、2回答えないための控え
create table if not exists line_bot_events (
  event_id text primary key,
  ts timestamptz not null default now()
);

-- 2026年12月24日 追加(2回目): 同意した文の版・会話の続きの記録・返事ごとの記録・評価
alter table line_bot_users add column if not exists consent_ver text;      -- 同意した文の版。版が変わったら、もう一度同意を聞く
alter table line_bot_users add column if not exists state jsonb;           -- 会話の続きの記録(前回の場面・渡した型・決めたこと・案内ずみ)。14日さわっていなければ消す
alter table line_bot_users add column if not exists state_at timestamptz;
alter table line_bot_messages add column if not exists rid text;           -- 返事の番号(評価のボタンと、評価の記録をつなぐ)
alter table line_bot_messages add column if not exists route text;         -- どの流れで返したか(ai / crisis / command / feedback_* など)
alter table line_bot_messages add column if not exists step int;           -- 会話の歩み(0=あいさつ・案内 1=聞く 2=型を渡す 3=見る 4=決まった 9=お受けできない相談)
alter table line_bot_messages add column if not exists power int;          -- 5つの力のどれか(1〜5。分からなければ 0)
alter table line_bot_messages add column if not exists kata text;          -- 渡した型の名前
alter table line_bot_messages add column if not exists issues text;        -- 送る前の点検で見つかったこと
alter table line_bot_messages add column if not exists meta text;          -- AIが書いた記録の行。会話の文と同じく、14日で消す
create index if not exists line_bot_messages_rid_idx on line_bot_messages (rid);

-- 評価(返事ごと・やりとりの終わり)。数字は残し、理由の文は14日で消す
create table if not exists line_bot_feedback (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  line_user_id text not null,
  scope text not null default 'reply', -- reply(返事ごと) / session(やりとりの終わり)
  rid text,                            -- どの返事への評価か(line_bot_messages.rid)
  rating text not null,                -- good(役に立った) / bad(いまひとつ)
  step int,
  power int,
  kata text,
  reason text                          -- 「いまひとつ」の理由(利用者が書いた一言)
);
create index if not exists line_bot_feedback_ts_idx on line_bot_feedback (ts);
create index if not exists line_bot_feedback_user_idx on line_bot_feedback (line_user_id, ts);

-- 2026年12月24日 追加(3回目): 歯止め(利用を止める・AIを全員ぶん止める)
alter table line_bot_users add column if not exists blocked_at timestamptz; -- 代表が、この方の利用を止めた日時
create table if not exists line_bot_settings (
  key text primary key,               -- paused(1 のあいだ、AIは答えない)
  value text not null,
  updated_at timestamptz not null default now()
);

alter table line_bot_settings enable row level security;
alter table line_bot_users enable row level security;
alter table line_bot_messages enable row level security;
alter table line_bot_events enable row level security;
alter table line_bot_feedback enable row level security;
