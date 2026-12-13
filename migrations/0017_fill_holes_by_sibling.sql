-- 穴の前の絵から、ふつうの続きとして同じポケモンが描かれていたら、その絵で穴を埋めたことにする
-- （これまでは穴埋めのページから描いたときだけ埋まり、古い共有リンクなどから描くと穴が残っていた）。
-- 描くポケモンを選べる「なんでもOK」は、別の枝のつもりかもしれないので対象にしない
CREATE TABLE IF NOT EXISTS _fill_pairs AS
  SELECT s.id AS hole,
    (SELECT f.id FROM submissions f
      WHERE f.parent_id = s.parent_id AND f.pokemon_id = s.pokemon_id AND f.id != s.id
        AND f.status = 'visible' AND f.fills_id IS NULL
      ORDER BY f.created_at ASC, f.id ASC LIMIT 1) AS filler
  FROM submissions s
  WHERE s.status = 'deleted' AND s.replaced_by IS NULL AND s.subtree_depth > 0 AND s.theme != 'free'
    AND EXISTS (SELECT 1 FROM submissions pa WHERE pa.id = s.parent_id AND pa.status = 'visible');
DELETE FROM _fill_pairs WHERE filler IS NULL;
DELETE FROM _fill_pairs WHERE rowid NOT IN (SELECT MIN(rowid) FROM _fill_pairs GROUP BY filler);

-- 穴の後ろの続きを、埋めた絵の後ろにつなぎ直す
UPDATE submissions SET parent_id = (SELECT filler FROM _fill_pairs WHERE hole = submissions.parent_id)
  WHERE parent_id IN (SELECT hole FROM _fill_pairs);
UPDATE submissions SET replaced_by = (SELECT filler FROM _fill_pairs WHERE hole = submissions.id), child_count = 0
  WHERE id IN (SELECT hole FROM _fill_pairs);
UPDATE submissions SET fills_id = (SELECT hole FROM _fill_pairs WHERE filler = submissions.id),
    child_count = (SELECT COUNT(*) FROM submissions c WHERE c.parent_id = submissions.id AND c.status = 'visible')
  WHERE id IN (SELECT filler FROM _fill_pairs);
DROP TABLE _fill_pairs;

-- 公開中の子孫の一番深い深さを計算し直す（0016 と同じ）
CREATE TABLE IF NOT EXISTS _vis_depth AS
  WITH RECURSIVE anc(d, a) AS (
    SELECT depth, id FROM submissions WHERE status = 'visible'
    UNION ALL
    SELECT anc.d, s.parent_id FROM anc JOIN submissions s ON s.id = anc.a WHERE s.parent_id IS NOT NULL
  )
  SELECT a AS id, MAX(d) AS d FROM anc GROUP BY a;
UPDATE submissions SET subtree_depth = COALESCE((SELECT d FROM _vis_depth t WHERE t.id = submissions.id), 0);
DROP TABLE _vis_depth;
