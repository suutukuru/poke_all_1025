-- アプリ内部の設定値（例：匿名トークンのハッシュ用ペッパーを自動生成して保存する）
CREATE TABLE IF NOT EXISTS app_settings (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
