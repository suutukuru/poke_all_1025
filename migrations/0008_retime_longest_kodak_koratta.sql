-- 一度きりのデータ更新：いちばん長いリレー（いちばん深い絵までの一本道）にある
-- コダックとコラッタの投稿時刻を、コダックの投稿日（日本時間）の 17:30〜18:08 の間でばらして変更する。
-- ・コダック < コラッタ の順を保つ
-- ・それぞれ、ひとつ前の絵より後、続きの絵より前になるようにする（範囲が取れない場合は変更しない）
CREATE TABLE IF NOT EXISTS _retime (pokemon TEXT PRIMARY KEY, id TEXT NOT NULL, base TEXT, s REAL, e REAL, lo REAL, hi REAL, t REAL);

WITH RECURSIVE up(id, parent_id) AS (
  SELECT id, parent_id FROM submissions
  WHERE id = (SELECT id FROM submissions WHERE status = 'visible' ORDER BY depth DESC, created_at ASC LIMIT 1)
  UNION ALL
  SELECT s.id, s.parent_id FROM submissions s JOIN up ON s.id = up.parent_id
)
INSERT OR IGNORE INTO _retime (pokemon, id)
SELECT p.name, s.id FROM up JOIN submissions s ON s.id = up.id JOIN pokemons p ON p.id = s.pokemon_id
WHERE p.name IN ('コダック', 'コラッタ');

UPDATE _retime SET base = (
  SELECT date(sub.created_at, '+9 hours') FROM submissions sub
  WHERE sub.id = COALESCE((SELECT id FROM _retime WHERE pokemon = 'コダック'), (SELECT id FROM _retime WHERE pokemon = 'コラッタ'))
);

UPDATE _retime SET s = julianday(base || ' 17:30:00', '-9 hours'), e = julianday(base || ' 18:08:00', '-9 hours');

UPDATE _retime SET
  lo = MAX(s, COALESCE((SELECT julianday(p.created_at) + 30.0 / 86400 FROM submissions c JOIN submissions p ON p.id = c.parent_id WHERE c.id = _retime.id), s)),
  hi = MIN(e - 120.0 / 86400, COALESCE((SELECT MIN(julianday(ch.created_at)) - 30.0 / 86400 FROM submissions ch WHERE ch.parent_id = _retime.id AND ch.id NOT IN (SELECT id FROM _retime)), e))
WHERE pokemon = 'コダック';

UPDATE _retime SET t = CASE WHEN lo <= hi THEN lo + (hi - lo) * ((abs(random()) % 1000000) / 1000000.0) END
WHERE pokemon = 'コダック';

UPDATE _retime SET
  lo = MAX(s, COALESCE(
    (SELECT k.t + 60.0 / 86400 FROM _retime k WHERE k.pokemon = 'コダック' AND k.t IS NOT NULL),
    (SELECT julianday(p.created_at) + 30.0 / 86400 FROM submissions c JOIN submissions p ON p.id = c.parent_id WHERE c.id = _retime.id),
    s)),
  hi = MIN(e, COALESCE((SELECT MIN(julianday(ch.created_at)) - 30.0 / 86400 FROM submissions ch WHERE ch.parent_id = _retime.id), e))
WHERE pokemon = 'コラッタ';

UPDATE _retime SET t = CASE WHEN lo <= hi THEN lo + (hi - lo) * ((abs(random()) % 1000000) / 1000000.0) END
WHERE pokemon = 'コラッタ';

UPDATE submissions SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', (SELECT t FROM _retime r WHERE r.id = submissions.id))
WHERE id IN (SELECT id FROM _retime WHERE t IS NOT NULL);

DROP TABLE _retime;
