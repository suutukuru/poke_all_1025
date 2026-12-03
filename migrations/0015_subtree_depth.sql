-- 一本道を速く出すため、各投稿の「後ろに続く絵のうち一番深いもの」の深さを覚えておく
-- （一本道は、この値が大きい枝を上からたどるだけで見つかる。これまでは枝全体を毎回たどっていた）
ALTER TABLE submissions ADD COLUMN subtree_depth INTEGER NOT NULL DEFAULT 0;

-- 既存の投稿：自分と子孫の深さの最大値を入れる
CREATE TABLE IF NOT EXISTS _subtree_depth AS
  WITH RECURSIVE anc(d, a) AS (
    SELECT depth, id FROM submissions
    UNION ALL
    SELECT anc.d, s.parent_id FROM anc JOIN submissions s ON s.id = anc.a WHERE s.parent_id IS NOT NULL
  )
  SELECT a AS id, MAX(d) AS d FROM anc GROUP BY a;
UPDATE submissions SET subtree_depth = COALESCE((SELECT d FROM _subtree_depth t WHERE t.id = submissions.id), depth);
DROP TABLE _subtree_depth;
