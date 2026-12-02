-- 一度きりのデータ更新：オールスターズ1025の「呼ばれる瞬間」の記録を、すべて1秒遅くする
UPDATE song_marks SET seconds = seconds + 1 WHERE theme = 'allstars';
