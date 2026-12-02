-- うろ覚えモードで描いた絵（お手本を見ずに描いた）かどうか。カードや詳細に「うろ覚え」タグを出す
ALTER TABLE submissions ADD COLUMN from_memory INTEGER NOT NULL DEFAULT 0;
