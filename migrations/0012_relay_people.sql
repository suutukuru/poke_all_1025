-- リレーごとの参加人数（異なる匿名トークンの数）。ホームの「いちばん多くの人が関わっているリレー」に使う
CREATE TABLE IF NOT EXISTS relay_people (
  root_id TEXT NOT NULL,
  author_token_hash TEXT NOT NULL,
  PRIMARY KEY (root_id, author_token_hash)
);
CREATE TABLE IF NOT EXISTS relay_stats (
  root_id TEXT PRIMARY KEY,
  people INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_relay_stats_people ON relay_stats(people);

-- すでにある投稿から数えておく
INSERT OR IGNORE INTO relay_people (root_id, author_token_hash) SELECT DISTINCT root_id, author_token_hash FROM submissions;
INSERT OR REPLACE INTO relay_stats (root_id, people) SELECT root_id, COUNT(*) FROM relay_people GROUP BY root_id;
