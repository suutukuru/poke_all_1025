// 1日のまとめ：その日（日本時間）に描かれた絵の数・人数と、紹介画像に並べる絵
import type { Deps } from "../env";
import type { DailyData } from "../../shared/types";
import { themeOf } from "../../shared/themes";
import { listLongest, OPEN_HOLE_WHERE, SUB_SELECT, toSummary, type SubmissionRow } from "./relay";

const JST = 9 * 3600_000;
/** まとめを見られるのは、この日数前まで */
export const DAILY_DAYS = 90;
export const DAILY_PICKS = 9;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 日本時間の日付（YYYY-MM-DD） */
export function jstDate(d: Date) {
  return new Date(d.getTime() + JST).toISOString().slice(0, 10);
}

/** 日付を days 日ずらす */
export function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400_000).toISOString().slice(0, 10);
}

/** 日本時間のその日の0時〜翌日0時（UTC の ISO 文字列） */
function dayRange(date: string) {
  const start = Date.parse(`${date}T00:00:00Z`) - JST;
  return [new Date(start).toISOString(), new Date(start + 86400_000).toISOString()] as const;
}

/** 見られる日付か（今日から DAILY_DAYS 日前まで）。date がなければ前の日 */
export function resolveDailyDate(deps: Deps, date: string | null | undefined): string | null {
  const today = jstDate(deps.now());
  const d = date ?? addDays(today, -1);
  if (!DATE_RE.test(d) || Number.isNaN(Date.parse(d)) || addDays(d, 0) !== d) return null;
  if (d > today || d < addDays(today, -DAILY_DAYS)) return null;
  return d;
}

export async function getDaily(deps: Deps, date: string): Promise<DailyData> {
  const today = jstDate(deps.now());
  const [from, to] = dayRange(date);
  const [counts, picks, longest, progress, holes] = await Promise.all([
    deps.db.first<{ count: number; people: number }>(
      `SELECT COUNT(*) AS count, COUNT(DISTINCT author_token_hash) AS people FROM submissions
       WHERE status = 'visible' AND created_at >= ? AND created_at < ?`,
      [from, to],
    ),
    // 紹介に出すので、通報が1件でもついた絵は選ばない
    deps.db.all<SubmissionRow>(
      `${SUB_SELECT} WHERE s.status = 'visible' AND s.report_count = 0 AND s.created_at >= ? AND s.created_at < ?
       ORDER BY s.like_count DESC, s.view_count DESC, s.created_at ASC LIMIT ?`,
      [from, to, DAILY_PICKS],
    ),
    listLongest(deps, 1),
    deps.db.first<{ posted: number; total: number }>(
      `SELECT COALESCE(SUM(CASE WHEN st.visible_count > 0 THEN 1 ELSE 0 END), 0) AS posted, COUNT(*) AS total
       FROM pokemons p LEFT JOIN pokemon_stats st ON st.pokemon_id = p.id WHERE p.is_active = 1`,
    ),
    deps.db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM submissions s WHERE ${OPEN_HOLE_WHERE}`),
  ]);
  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const top = longest[0];
  return {
    date,
    prev: prev >= addDays(today, -DAILY_DAYS) ? prev : null,
    next: next <= today ? next : null,
    count: counts?.count ?? 0,
    people: counts?.people ?? 0,
    items: picks.map((r) => toSummary(deps.config, r)),
    longest: top ? { length: top.depth, themeName: themeOf(top.theme.slug).name } : null,
    progress: { posted: progress?.posted ?? 0, total: progress?.total ?? 0 },
    holes: holes?.n ?? 0,
  };
}
