-- 一度きりのデータ更新：オールスターズ1025の「呼ばれる瞬間」の記録を、すべてさらに0.5秒遅くする
UPDATE song_marks SET seconds = seconds + 0.5 WHERE theme = 'allstars';
