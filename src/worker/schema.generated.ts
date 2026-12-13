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
  },
  {
    "name": "0008_retime_longest_kodak_koratta.sql",
    "sql": "-- 一度きりのデータ更新：いちばん長いリレー（いちばん深い絵までの一本道）にある\n-- コダックとコラッタの投稿時刻を、コダックの投稿日（日本時間）の 17:30〜18:08 の間でばらして変更する。\n-- ・コダック < コラッタ の順を保つ\n-- ・それぞれ、ひとつ前の絵より後、続きの絵より前になるようにする（範囲が取れない場合は変更しない）\nCREATE TABLE IF NOT EXISTS _retime (pokemon TEXT PRIMARY KEY, id TEXT NOT NULL, base TEXT, s REAL, e REAL, lo REAL, hi REAL, t REAL);\n\nWITH RECURSIVE up(id, parent_id) AS (\n  SELECT id, parent_id FROM submissions\n  WHERE id = (SELECT id FROM submissions WHERE status = 'visible' ORDER BY depth DESC, created_at ASC LIMIT 1)\n  UNION ALL\n  SELECT s.id, s.parent_id FROM submissions s JOIN up ON s.id = up.parent_id\n)\nINSERT OR IGNORE INTO _retime (pokemon, id)\nSELECT p.name, s.id FROM up JOIN submissions s ON s.id = up.id JOIN pokemons p ON p.id = s.pokemon_id\nWHERE p.name IN ('コダック', 'コラッタ');\n\nUPDATE _retime SET base = (\n  SELECT date(sub.created_at, '+9 hours') FROM submissions sub\n  WHERE sub.id = COALESCE((SELECT id FROM _retime WHERE pokemon = 'コダック'), (SELECT id FROM _retime WHERE pokemon = 'コラッタ'))\n);\n\nUPDATE _retime SET s = julianday(base || ' 17:30:00', '-9 hours'), e = julianday(base || ' 18:08:00', '-9 hours');\n\nUPDATE _retime SET\n  lo = MAX(s, COALESCE((SELECT julianday(p.created_at) + 30.0 / 86400 FROM submissions c JOIN submissions p ON p.id = c.parent_id WHERE c.id = _retime.id), s)),\n  hi = MIN(e - 120.0 / 86400, COALESCE((SELECT MIN(julianday(ch.created_at)) - 30.0 / 86400 FROM submissions ch WHERE ch.parent_id = _retime.id AND ch.id NOT IN (SELECT id FROM _retime)), e))\nWHERE pokemon = 'コダック';\n\nUPDATE _retime SET t = CASE WHEN lo <= hi THEN lo + (hi - lo) * ((abs(random()) % 1000000) / 1000000.0) END\nWHERE pokemon = 'コダック';\n\nUPDATE _retime SET\n  lo = MAX(s, COALESCE(\n    (SELECT k.t + 60.0 / 86400 FROM _retime k WHERE k.pokemon = 'コダック' AND k.t IS NOT NULL),\n    (SELECT julianday(p.created_at) + 30.0 / 86400 FROM submissions c JOIN submissions p ON p.id = c.parent_id WHERE c.id = _retime.id),\n    s)),\n  hi = MIN(e, COALESCE((SELECT MIN(julianday(ch.created_at)) - 30.0 / 86400 FROM submissions ch WHERE ch.parent_id = _retime.id), e))\nWHERE pokemon = 'コラッタ';\n\nUPDATE _retime SET t = CASE WHEN lo <= hi THEN lo + (hi - lo) * ((abs(random()) % 1000000) / 1000000.0) END\nWHERE pokemon = 'コラッタ';\n\nUPDATE submissions SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', (SELECT t FROM _retime r WHERE r.id = submissions.id))\nWHERE id IN (SELECT id FROM _retime WHERE t IS NOT NULL);\n\nDROP TABLE _retime;\n"
  },
  {
    "name": "0009_song_marks.sql",
    "sql": "-- 曲の中で各ポケモンの名前が呼ばれる時刻（秒）。管理画面の記録ツールで入れる\nCREATE TABLE IF NOT EXISTS song_marks (\n  theme TEXT NOT NULL,\n  pokemon_id INTEGER NOT NULL REFERENCES pokemons(id),\n  seconds REAL NOT NULL,\n  PRIMARY KEY (theme, pokemon_id)\n);\n"
  },
  {
    "name": "0010_shift_allstars_marks.sql",
    "sql": "-- 一度きりのデータ更新：オールスターズ1025の「呼ばれる瞬間」の記録を、すべて1秒遅くする\nUPDATE song_marks SET seconds = seconds + 1 WHERE theme = 'allstars';\n"
  },
  {
    "name": "0011_shift_allstars_marks_half.sql",
    "sql": "-- 一度きりのデータ更新：オールスターズ1025の「呼ばれる瞬間」の記録を、すべてさらに0.5秒遅くする\nUPDATE song_marks SET seconds = seconds + 0.5 WHERE theme = 'allstars';\n"
  },
  {
    "name": "0012_relay_people.sql",
    "sql": "-- リレーごとの参加人数（異なる匿名トークンの数）。ホームの「いちばん多くの人が関わっているリレー」に使う\nCREATE TABLE IF NOT EXISTS relay_people (\n  root_id TEXT NOT NULL,\n  author_token_hash TEXT NOT NULL,\n  PRIMARY KEY (root_id, author_token_hash)\n);\nCREATE TABLE IF NOT EXISTS relay_stats (\n  root_id TEXT PRIMARY KEY,\n  people INTEGER NOT NULL DEFAULT 0\n);\nCREATE INDEX IF NOT EXISTS idx_relay_stats_people ON relay_stats(people);\n\n-- すでにある投稿から数えておく\nINSERT OR IGNORE INTO relay_people (root_id, author_token_hash) SELECT DISTINCT root_id, author_token_hash FROM submissions;\nINSERT OR REPLACE INTO relay_stats (root_id, people) SELECT root_id, COUNT(*) FROM relay_people GROUP BY root_id;\n"
  },
  {
    "name": "0013_view_count.sql",
    "sql": "-- 閲覧数（詳細ページを開いた回数）。通報の割合（通報数 ÷ 閲覧数）で自動非表示・広告の可否を決めるために使う\nALTER TABLE submissions ADD COLUMN view_count INTEGER NOT NULL DEFAULT 0;\n"
  },
  {
    "name": "0014_holes.sql",
    "sql": "-- 穴埋め：非表示・削除になった絵（穴）を別の人が描き直して埋める\n-- replaced_by：穴を埋めた絵のID（穴の側）。fills_id：埋めた穴のID（埋めた絵の側。「代打」の印）\nALTER TABLE submissions ADD COLUMN replaced_by TEXT;\nALTER TABLE submissions ADD COLUMN fills_id TEXT;\n"
  },
  {
    "name": "0015_subtree_depth.sql",
    "sql": "-- 一本道を速く出すため、各投稿の「後ろに続く絵のうち一番深いもの」の深さを覚えておく\n-- （一本道は、この値が大きい枝を上からたどるだけで見つかる。これまでは枝全体を毎回たどっていた）\nALTER TABLE submissions ADD COLUMN subtree_depth INTEGER NOT NULL DEFAULT 0;\n\n-- 既存の投稿：自分と子孫の深さの最大値を入れる\nCREATE TABLE IF NOT EXISTS _subtree_depth AS\n  WITH RECURSIVE anc(d, a) AS (\n    SELECT depth, id FROM submissions\n    UNION ALL\n    SELECT anc.d, s.parent_id FROM anc JOIN submissions s ON s.id = anc.a WHERE s.parent_id IS NOT NULL\n  )\n  SELECT a AS id, MAX(d) AS d FROM anc GROUP BY a;\nUPDATE submissions SET subtree_depth = COALESCE((SELECT d FROM _subtree_depth t WHERE t.id = submissions.id), depth);\nDROP TABLE _subtree_depth;\n"
  },
  {
    "name": "0016_visible_subtree_depth.sql",
    "sql": "-- subtree_depth の意味を「自分と子孫のうち、公開中の絵の一番深い深さ（なければ 0）」に変える。\n-- 先端の絵が消されたとき、一本道がその消された枝へ迷い込まず、公開中の絵がある枝をたどるようにするため。\n-- あわせて、穴埋めのあとに復元した元の絵は、ふつうの枝として扱う（埋めた印を外す）\nUPDATE submissions SET replaced_by = NULL WHERE status = 'visible' AND replaced_by IS NOT NULL;\n\nCREATE TABLE IF NOT EXISTS _vis_depth AS\n  WITH RECURSIVE anc(d, a) AS (\n    SELECT depth, id FROM submissions WHERE status = 'visible'\n    UNION ALL\n    SELECT anc.d, s.parent_id FROM anc JOIN submissions s ON s.id = anc.a WHERE s.parent_id IS NOT NULL\n  )\n  SELECT a AS id, MAX(d) AS d FROM anc GROUP BY a;\nUPDATE submissions SET subtree_depth = COALESCE((SELECT d FROM _vis_depth t WHERE t.id = submissions.id), 0);\nDROP TABLE _vis_depth;\n"
  },
  {
    "name": "0017_fill_holes_by_sibling.sql",
    "sql": "-- 穴の前の絵から、ふつうの続きとして同じポケモンが描かれていたら、その絵で穴を埋めたことにする\n-- （これまでは穴埋めのページから描いたときだけ埋まり、古い共有リンクなどから描くと穴が残っていた）。\n-- 描くポケモンを選べる「なんでもOK」は、別の枝のつもりかもしれないので対象にしない\nCREATE TABLE IF NOT EXISTS _fill_pairs AS\n  SELECT s.id AS hole,\n    (SELECT f.id FROM submissions f\n      WHERE f.parent_id = s.parent_id AND f.pokemon_id = s.pokemon_id AND f.id != s.id\n        AND f.status = 'visible' AND f.fills_id IS NULL\n      ORDER BY f.created_at ASC, f.id ASC LIMIT 1) AS filler\n  FROM submissions s\n  WHERE s.status = 'deleted' AND s.replaced_by IS NULL AND s.subtree_depth > 0 AND s.theme != 'free'\n    AND EXISTS (SELECT 1 FROM submissions pa WHERE pa.id = s.parent_id AND pa.status = 'visible');\nDELETE FROM _fill_pairs WHERE filler IS NULL;\nDELETE FROM _fill_pairs WHERE rowid NOT IN (SELECT MIN(rowid) FROM _fill_pairs GROUP BY filler);\n\n-- 穴の後ろの続きを、埋めた絵の後ろにつなぎ直す\nUPDATE submissions SET parent_id = (SELECT filler FROM _fill_pairs WHERE hole = submissions.parent_id)\n  WHERE parent_id IN (SELECT hole FROM _fill_pairs);\nUPDATE submissions SET replaced_by = (SELECT filler FROM _fill_pairs WHERE hole = submissions.id), child_count = 0\n  WHERE id IN (SELECT hole FROM _fill_pairs);\nUPDATE submissions SET fills_id = (SELECT hole FROM _fill_pairs WHERE filler = submissions.id),\n    child_count = (SELECT COUNT(*) FROM submissions c WHERE c.parent_id = submissions.id AND c.status = 'visible')\n  WHERE id IN (SELECT filler FROM _fill_pairs);\nDROP TABLE _fill_pairs;\n\n-- 公開中の子孫の一番深い深さを計算し直す（0016 と同じ）\nCREATE TABLE IF NOT EXISTS _vis_depth AS\n  WITH RECURSIVE anc(d, a) AS (\n    SELECT depth, id FROM submissions WHERE status = 'visible'\n    UNION ALL\n    SELECT anc.d, s.parent_id FROM anc JOIN submissions s ON s.id = anc.a WHERE s.parent_id IS NOT NULL\n  )\n  SELECT a AS id, MAX(d) AS d FROM anc GROUP BY a;\nUPDATE submissions SET subtree_depth = COALESCE((SELECT d FROM _vis_depth t WHERE t.id = submissions.id), 0);\nDROP TABLE _vis_depth;\n"
  }
];
