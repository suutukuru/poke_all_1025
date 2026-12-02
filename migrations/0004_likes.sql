-- いいねの数（一覧で毎回数えなくて済むように投稿に持たせる）。いいね自体は reactions（kind = 'like'）に1人1回で記録する
ALTER TABLE submissions ADD COLUMN like_count INTEGER NOT NULL DEFAULT 0;
