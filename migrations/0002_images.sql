-- 画像をD1に保存する（R2を使わない構成。R2はカード登録が必要なため）
-- is_private = 1 は通報・管理で非表示にした画像（公開の画像配信からは見えない）
CREATE TABLE IF NOT EXISTS images (
  key TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data BLOB NOT NULL,
  is_private INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
