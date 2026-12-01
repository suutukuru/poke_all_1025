-- うろ覚えリレー 初期スキーマ
-- お題の固定データ。"order" は楽曲の歌詞に登場する順（運営者が用意するCSVだけを正とする）
CREATE TABLE IF NOT EXISTS pokemons (
  id INTEGER PRIMARY KEY,              -- 全国図鑑番号
  "order" INTEGER NOT NULL UNIQUE,     -- お題の順番（1〜）
  name TEXT NOT NULL,                  -- 日本語名
  generation INTEGER NOT NULL,         -- 世代
  is_active INTEGER NOT NULL DEFAULT 1 -- お題に含めるか
);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,                 -- ULID
  pokemon_id INTEGER NOT NULL REFERENCES pokemons(id),
  parent_id TEXT REFERENCES submissions(id),
  root_id TEXT NOT NULL,
  depth INTEGER NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  image_key TEXT NOT NULL,
  author_token_hash TEXT NOT NULL,
  nickname TEXT,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden', 'deleted')),
  report_count INTEGER NOT NULL DEFAULT 0,
  child_count INTEGER NOT NULL DEFAULT 0, -- visible な子投稿の数
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_submissions_pokemon ON submissions(pokemon_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_submissions_parent ON submissions(parent_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_submissions_root ON submissions(root_id, depth);
CREATE INDEX IF NOT EXISTS idx_submissions_status_created ON submissions(status, created_at);
-- 迷子のバトン（子のいない古い投稿）と系譜ランキング用
CREATE INDEX IF NOT EXISTS idx_submissions_baton ON submissions(status, child_count, created_at);
CREATE INDEX IF NOT EXISTS idx_submissions_depth ON submissions(status, depth);
CREATE INDEX IF NOT EXISTS idx_submissions_author ON submissions(author_token_hash, created_at);

CREATE TABLE IF NOT EXISTS reactions (
  submission_id TEXT NOT NULL REFERENCES submissions(id),
  kind TEXT NOT NULL CHECK (kind IN ('like', 'genius', 'who')),
  author_token_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (submission_id, kind, author_token_hash)
);

CREATE TABLE IF NOT EXISTS reports (
  submission_id TEXT NOT NULL REFERENCES submissions(id),
  reason TEXT NOT NULL,
  reporter_token_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (submission_id, reporter_token_hash) -- 同じ人からの通報は1回だけ数える
);
CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at);

-- ポケモンごとの visible 投稿数（進捗・一覧・空きお題の判定をD1の読み取り少なめで行うための集計）
CREATE TABLE IF NOT EXISTS pokemon_stats (
  pokemon_id INTEGER PRIMARY KEY REFERENCES pokemons(id),
  visible_count INTEGER NOT NULL DEFAULT 0
);

-- 固定ウィンドウ方式のレート制限
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

-- ニックネーム用NGワード（管理画面で追加・削除）
CREATE TABLE IF NOT EXISTS ng_words (
  word TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
INSERT OR IGNORE INTO ng_words (word, created_at) VALUES
  ('死ね', '2026-12-01T00:00:00.000Z'),
  ('殺す', '2026-12-01T00:00:00.000Z');
