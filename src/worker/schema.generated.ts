// 自動生成：npm run gen:schema（migrations/*.sql から）。手で編集しない
export const MIGRATIONS: { name: string; sql: string }[] = [
  {
    "name": "0001_init.sql",
    "sql": "-- うろ覚えリレー 初期スキーマ\n-- お題の固定データ。\"order\" は楽曲の歌詞に登場する順（運営者が用意するCSVだけを正とする）\nCREATE TABLE IF NOT EXISTS pokemons (\n  id INTEGER PRIMARY KEY,              -- 全国図鑑番号\n  \"order\" INTEGER NOT NULL UNIQUE,     -- お題の順番（1〜）\n  name TEXT NOT NULL,                  -- 日本語名\n  generation INTEGER NOT NULL,         -- 世代\n  is_active INTEGER NOT NULL DEFAULT 1 -- お題に含めるか\n);\n\nCREATE TABLE IF NOT EXISTS submissions (\n  id TEXT PRIMARY KEY,                 -- ULID\n  pokemon_id INTEGER NOT NULL REFERENCES pokemons(id),\n  parent_id TEXT REFERENCES submissions(id),\n  root_id TEXT NOT NULL,\n  depth INTEGER NOT NULL,\n  share_token TEXT NOT NULL UNIQUE,\n  image_key TEXT NOT NULL,\n  author_token_hash TEXT NOT NULL,\n  nickname TEXT,\n  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden', 'deleted')),\n  report_count INTEGER NOT NULL DEFAULT 0,\n  child_count INTEGER NOT NULL DEFAULT 0, -- visible な子投稿の数\n  created_at TEXT NOT NULL\n);\nCREATE INDEX IF NOT EXISTS idx_submissions_pokemon ON submissions(pokemon_id, status, created_at);\nCREATE INDEX IF NOT EXISTS idx_submissions_parent ON submissions(parent_id, status, created_at);\nCREATE INDEX IF NOT EXISTS idx_submissions_root ON submissions(root_id, depth);\nCREATE INDEX IF NOT EXISTS idx_submissions_status_created ON submissions(status, created_at);\n-- 迷子のバトン（子のいない古い投稿）と系譜ランキング用\nCREATE INDEX IF NOT EXISTS idx_submissions_baton ON submissions(status, child_count, created_at);\nCREATE INDEX IF NOT EXISTS idx_submissions_depth ON submissions(status, depth);\nCREATE INDEX IF NOT EXISTS idx_submissions_author ON submissions(author_token_hash, created_at);\n\nCREATE TABLE IF NOT EXISTS reactions (\n  submission_id TEXT NOT NULL REFERENCES submissions(id),\n  kind TEXT NOT NULL CHECK (kind IN ('like', 'genius', 'who')),\n  author_token_hash TEXT NOT NULL,\n  created_at TEXT NOT NULL,\n  UNIQUE (submission_id, kind, author_token_hash)\n);\n\nCREATE TABLE IF NOT EXISTS reports (\n  submission_id TEXT NOT NULL REFERENCES submissions(id),\n  reason TEXT NOT NULL,\n  reporter_token_hash TEXT NOT NULL,\n  created_at TEXT NOT NULL,\n  UNIQUE (submission_id, reporter_token_hash) -- 同じ人からの通報は1回だけ数える\n);\nCREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at);\n\n-- ポケモンごとの visible 投稿数（進捗・一覧・空きお題の判定をD1の読み取り少なめで行うための集計）\nCREATE TABLE IF NOT EXISTS pokemon_stats (\n  pokemon_id INTEGER PRIMARY KEY REFERENCES pokemons(id),\n  visible_count INTEGER NOT NULL DEFAULT 0\n);\n\n-- 固定ウィンドウ方式のレート制限\nCREATE TABLE IF NOT EXISTS rate_limits (\n  key TEXT PRIMARY KEY,\n  window_start INTEGER NOT NULL,\n  count INTEGER NOT NULL\n);\n\n-- ニックネーム用NGワード（管理画面で追加・削除）\nCREATE TABLE IF NOT EXISTS ng_words (\n  word TEXT PRIMARY KEY,\n  created_at TEXT NOT NULL\n);\nINSERT OR IGNORE INTO ng_words (word, created_at) VALUES\n  ('死ね', '2026-12-01T00:00:00.000Z'),\n  ('殺す', '2026-12-01T00:00:00.000Z');\n"
  },
  {
    "name": "0002_images.sql",
    "sql": "-- 画像をD1に保存する（R2を使わない構成。R2はカード登録が必要なため）\n-- is_private = 1 は通報・管理で非表示にした画像（公開の画像配信からは見えない）\nCREATE TABLE IF NOT EXISTS images (\n  key TEXT PRIMARY KEY,\n  content_type TEXT NOT NULL,\n  data BLOB NOT NULL,\n  is_private INTEGER NOT NULL DEFAULT 0,\n  created_at TEXT NOT NULL\n);\n"
  },
  {
    "name": "0003_settings.sql",
    "sql": "-- アプリ内部の設定値（例：匿名トークンのハッシュ用ペッパーを自動生成して保存する）\nCREATE TABLE IF NOT EXISTS app_settings (\n  name TEXT PRIMARY KEY,\n  value TEXT NOT NULL\n);\n"
  },
  {
    "name": "0004_likes.sql",
    "sql": "-- いいねの数（一覧で毎回数えなくて済むように投稿に持たせる）。いいね自体は reactions（kind = 'like'）に1人1回で記録する\nALTER TABLE submissions ADD COLUMN like_count INTEGER NOT NULL DEFAULT 0;\n"
  },
  {
    "name": "0005_themes.sql",
    "sql": "-- テーマ（モード）：リレーごとにどのテーマか。既存の投稿はすべてオールスターズ1025\nALTER TABLE submissions ADD COLUMN theme TEXT NOT NULL DEFAULT 'allstars';\nCREATE INDEX IF NOT EXISTS idx_submissions_theme ON submissions(theme, status, created_at);\n\n-- CSVで順番を入れるテーマ（ポケモンいえるかな？など）の順番\nCREATE TABLE IF NOT EXISTS theme_orders (\n  theme TEXT NOT NULL,\n  \"order\" INTEGER NOT NULL,\n  pokemon_id INTEGER NOT NULL REFERENCES pokemons(id),\n  PRIMARY KEY (theme, \"order\"),\n  UNIQUE (theme, pokemon_id)\n);\n"
  },
  {
    "name": "0006_from_memory.sql",
    "sql": "-- うろ覚えモードで描いた絵（お手本を見ずに描いた）かどうか。カードや詳細に「うろ覚え」タグを出す\nALTER TABLE submissions ADD COLUMN from_memory INTEGER NOT NULL DEFAULT 0;\n"
  },
  {
    "name": "0007_mark_existing_from_memory.sql",
    "sql": "-- 一度きりのデータ更新：この変更を公開した時点で存在するリレー（投稿）をすべて「うろ覚え」にする。\n-- マイグレーションは一度しか実行されないので、これ以降に始まったリレーには影響しない。\nUPDATE submissions SET from_memory = 1 WHERE from_memory = 0;\n"
  }
];
