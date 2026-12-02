-- 曲の中で各ポケモンの名前が呼ばれる時刻（秒）。管理画面の記録ツールで入れる
CREATE TABLE IF NOT EXISTS song_marks (
  theme TEXT NOT NULL,
  pokemon_id INTEGER NOT NULL REFERENCES pokemons(id),
  seconds REAL NOT NULL,
  PRIMARY KEY (theme, pokemon_id)
);
