-- subtree_depth の意味を「自分と子孫のうち、公開中の絵の一番深い深さ（なければ 0）」に変える。
-- 先端の絵が消されたとき、一本道がその消された枝へ迷い込まず、公開中の絵がある枝をたどるようにするため。
-- あわせて、穴埋めのあとに復元した元の絵は、ふつうの枝として扱う（埋めた印を外す）
UPDATE submissions SET replaced_by = NULL WHERE status = 'visible' AND replaced_by IS NOT NULL;

CREATE TABLE IF NOT EXISTS _vis_depth AS
  WITH RECURSIVE anc(d, a) AS (
    SELECT depth, id FROM submissions WHERE status = 'visible'
    UNION ALL
    SELECT anc.d, s.parent_id FROM anc JOIN submissions s ON s.id = anc.a WHERE s.parent_id IS NOT NULL
  )
  SELECT a AS id, MAX(d) AS d FROM anc GROUP BY a;
UPDATE submissions SET subtree_depth = COALESCE((SELECT d FROM _vis_depth t WHERE t.id = submissions.id), 0);
DROP TABLE _vis_depth;
