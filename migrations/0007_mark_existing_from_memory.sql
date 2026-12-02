-- 一度きりのデータ更新：この変更を公開した時点で存在するリレー（投稿）をすべて「うろ覚え」にする。
-- マイグレーションは一度しか実行されないので、これ以降に始まったリレーには影響しない。
UPDATE submissions SET from_memory = 1 WHERE from_memory = 0;
