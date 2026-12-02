-- 穴埋め：非表示・削除になった絵（穴）を別の人が描き直して埋める
-- replaced_by：穴を埋めた絵のID（穴の側）。fills_id：埋めた穴のID（埋めた絵の側。「代打」の印）
ALTER TABLE submissions ADD COLUMN replaced_by TEXT;
ALTER TABLE submissions ADD COLUMN fills_id TEXT;
