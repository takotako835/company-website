-- ============================================================
--  診断のデータ(消えない置き場所)。2026年12月12日 追加
--  Supabase の SQL Editor に、このファイル全体を貼り付けて実行する(何度実行してもよい)
--  考え方と項目の説明: docs/09_diag-data.md
--  ※ events(アクセスの明細)は90日で消える。診断の回答は、こちらに残す
-- ============================================================

-- 受講する方(番号で、測定・セッション・採点をつなぐ)。label は、管理画面で見分けるための呼び名
create table if not exists diag_members (
  id bigint generated always as identity primary key,
  code text not null unique,          -- 測定用の番号(例: K7MP-2XQ9)
  label text not null,
  course text,
  job text,
  years text,
  team_code text,
  started_on date,
  ended_on date,
  note text,
  created_at timestamptz not null default now()
);

-- 会社・部署(法人向け。まとめて見るための番号)
create table if not exists diag_teams (
  code text primary key,
  label text not null,
  min_n int not null default 5,       -- この人数に届くまで、まとめを見せない
  created_at timestamptz not null default now()
);

-- 診断の結果(1回の測定で1行)
create table if not exists diag_results (
  id bigint generated always as identity primary key,
  rid text not null unique,           -- 端末で作る、1回の測定の番号(あとから属性を足すときに使う)
  ts timestamptz not null default now(),
  source text not null,               -- yoyuu / suhada / houjin / member
  form text not null,                 -- short(10問) / long(20問)
  ver text not null,                  -- 設問の版。版をまたいで足し合わせない
  member_id bigint references diag_members(id) on delete set null,
  phase text,                         -- start / mid / end(受講する方だけ)
  who text,                           -- self / other / me(法人向け)
  ind text,                           -- 業種(法人向け)
  job text,                           -- 職種(任意)
  years text,                         -- 経験年数(任意)
  team_code text,
  total int not null,
  s_goal int not null,
  s_analysis int not null,
  s_strategy int not null,
  s_solve int not null,
  s_comm int not null,
  items jsonb not null default '[]',  -- [{id, pick, pos, ms, chg}] 問いごとの答え・画面での位置・かかった時間・選び直した回数
  duration_ms int,
  retest boolean not null default false,
  zure jsonb,                         -- ふたりで測ったときの差(法人向け)
  src text,                           -- 広告の経路タグ
  device text,
  grow_pick text                      -- 同じ点で並んだ力の中から、ご本人が選んだ力(goal など)。選ばずに進んだら skip。選ぶ画面が出なかった回は空
);
-- 2027年1月3日: すでに表があるところへ、列だけ足す(何度流しても、同じ結果になる)
alter table diag_results add column if not exists grow_pick text;
create index if not exists diag_results_ts_idx on diag_results (ts);
create index if not exists diag_results_member_idx on diag_results (member_id);
create index if not exists diag_results_team_idx on diag_results (team_code);

-- セッションの記録(何を扱ったか)
create table if not exists diag_sessions (
  id bigint generated always as identity primary key,
  member_id bigint not null references diag_members(id) on delete cascade,
  held_on date not null,
  skills text not null default '',    -- 扱った力(goal,comm のように、カンマ区切り)
  kata text,                          -- 扱った型
  task text,                          -- 出した課題
  feel int,                           -- 手応え 1〜3
  note text,
  created_at timestamptz not null default now()
);
create index if not exists diag_sessions_member_idx on diag_sessions (member_id);

-- 代表の採点(実際の仕事を、5つの力で見る。採点しない力は空)
create table if not exists diag_ratings (
  id bigint generated always as identity primary key,
  member_id bigint not null references diag_members(id) on delete cascade,
  rated_on date not null,
  work_kind text,                     -- 資料 / 報告の文章 / 口頭 / その他
  work_title text,
  s_goal int,
  s_analysis int,
  s_strategy int,
  s_solve int,
  s_comm int,
  reason text,                        -- そう採点した理由・直したところ
  created_at timestamptz not null default now()
);
create index if not exists diag_ratings_member_idx on diag_ratings (member_id);

-- 修了後の変化(ご本人の答え)
create table if not exists diag_followups (
  id bigint generated always as identity primary key,
  member_id bigint not null references diag_members(id) on delete cascade,
  ts timestamptz not null default now(),
  months int,
  answers jsonb not null default '{}',
  comment text
);
create index if not exists diag_followups_member_idx on diag_followups (member_id);

-- サーバー(service_role キー)以外からは、触れない
alter table diag_members enable row level security;
alter table diag_teams enable row level security;
alter table diag_results enable row level security;
alter table diag_sessions enable row level security;
alter table diag_ratings enable row level security;
alter table diag_followups enable row level security;
