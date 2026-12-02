-- テーマ（モード）：リレーごとにどのテーマか。既存の投稿はすべてオールスターズ1025
ALTER TABLE submissions ADD COLUMN theme TEXT NOT NULL DEFAULT 'allstars';
CREATE INDEX IF NOT EXISTS idx_submissions_theme ON submissions(theme, status, created_at);

-- CSVで順番を入れるテーマ（ポケモンいえるかな？など）の順番
CREATE TABLE IF NOT EXISTS theme_orders (
  theme TEXT NOT NULL,
  "order" INTEGER NOT NULL,
  pokemon_id INTEGER NOT NULL REFERENCES pokemons(id),
  PRIMARY KEY (theme, "order"),
  UNIQUE (theme, pokemon_id)
);
