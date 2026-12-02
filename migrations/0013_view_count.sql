-- 閲覧数（詳細ページを開いた回数）。通報の割合（通報数 ÷ 閲覧数）で自動非表示・広告の可否を決めるために使う
ALTER TABLE submissions ADD COLUMN view_count INTEGER NOT NULL DEFAULT 0;
