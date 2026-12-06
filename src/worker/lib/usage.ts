// Cloudflare の使用量（Worker のリクエスト数・D1 の読み書き行数）を見張り、上限に近づいたら知らせる。
// 無料プランは1日の上限（UTC 0時＝日本時間9時に戻る）を超えるとサイトが止まり、Worker が動かないので通知も出せない。
// そこで定期実行で GraphQL Analytics API から数を取り、止まる前に知らせる。
// 上限はアカウント全体（ほかの Worker も合算）なので、Worker 名では絞らない。
import type { Deps } from "../env";
import { sendWebhook } from "./notify";

export interface Usage {
  requests: number;
  rowsRead: number;
  rowsWritten: number;
}

export type UsageKey = keyof Usage;

/** 1日あたりの上限（目安）。無料プランは超えると止まる。Workers Paid は月の込み分を30で割った目安（超えると従量課金） */
export const PLAN_LIMITS: Record<"free" | "paid", Usage> = {
  free: { requests: 100_000, rowsRead: 5_000_000, rowsWritten: 100_000 },
  paid: { requests: Math.round(10_000_000 / 30), rowsRead: Math.round(25_000_000_000 / 30), rowsWritten: Math.round(50_000_000 / 30) },
};

const LABELS: Record<UsageKey, string> = {
  requests: "Worker のリクエスト",
  rowsRead: "データベースの読み取り（行）",
  rowsWritten: "データベースの書き込み（行）",
};

/** この割合を超えたら知らせる（1日に各段階1回まで） */
export const USAGE_WARN_LEVELS = [0.5, 0.8];

/** "2026-12-06"（UTC の日付。Cloudflare の1日の上限は UTC 0時に戻る） */
export function utcDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

const QUERY = `query($a: string!, $d: Date!) { viewer { accounts(filter: {accountTag: $a}) {
  w: workersInvocationsAdaptive(limit: 1000, filter: {date: $d}) { sum { requests } }
  d: d1AnalyticsAdaptiveGroups(limit: 1000, filter: {date: $d}) { sum { rowsRead rowsWritten } }
} } }`;

/** 指定した日（UTC）のアカウント全体の使用量。設定がない・取れないときは null */
export async function fetchUsage(deps: Deps, date: string): Promise<Usage | null> {
  const { cfAccountId, cfAnalyticsToken } = deps.config;
  if (!cfAccountId || !cfAnalyticsToken) return null;
  const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfAnalyticsToken}` },
    body: JSON.stringify({ query: QUERY, variables: { a: cfAccountId, d: date } }),
  });
  type Sum = { sum: Partial<Usage> };
  const body = (await res.json().catch(() => null)) as {
    data?: { viewer?: { accounts?: { w?: Sum[]; d?: Sum[] }[] } };
    errors?: { message: string }[] | null;
  } | null;
  const acc = body?.data?.viewer?.accounts?.[0];
  if (!res.ok || !acc) {
    throw new Error(`使用量を取得できませんでした（${res.status}）：${body?.errors?.map((e) => e.message).join(" / ") ?? "応答なし"}`);
  }
  const total = (rows: Sum[] | undefined, k: UsageKey) => (rows ?? []).reduce((n, r) => n + (Number(r.sum[k]) || 0), 0);
  return {
    requests: total(acc.w, "requests"),
    rowsRead: total(acc.d, "rowsRead"),
    rowsWritten: total(acc.d, "rowsWritten"),
  };
}

const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (r: number) => `${Math.round(r * 100)}%`;

function lines(u: Usage, limits: Usage) {
  return (Object.keys(LABELS) as UsageKey[]).map((k) => `・${LABELS[k]}：${fmt(u[k])} / ${fmt(limits[k])}（${pct(u[k] / limits[k])}）`).join("\n");
}

function maxRate(u: Usage, limits: Usage) {
  return Math.max(...(Object.keys(LABELS) as UsageKey[]).map((k) => u[k] / limits[k]));
}

/**
 * 1時間ごとの定期実行で、今日（UTC）の使用量が上限の50%・80%を超えていないか確かめる。
 * 超えた段階ごとに1日1回だけ知らせる。返り値は上限に対するいちばん高い割合（確かめなかったら null）
 */
export async function checkUsage(deps: Deps) {
  const url = deps.config.notifyWebhookUrl;
  if (!url) return null;
  const date = utcDate(deps.now());
  const u = await fetchUsage(deps, date);
  if (!u) return null;
  const limits = PLAN_LIMITS[deps.config.workersPlan];
  const rate = maxRate(u, limits);
  const level = [...USAGE_WARN_LEVELS].reverse().find((l) => rate >= l);
  if (level === undefined) return rate;

  // 同じ日の同じ段階は1回だけ
  const prev = (await deps.db.first<{ value: string }>(`SELECT value FROM app_settings WHERE name = 'usage_warned'`))?.value ?? "";
  const [prevDate, prevLevel] = prev.split(":");
  if (prevDate === date && Number(prevLevel) >= level) return rate;
  await deps.db.run(
    `INSERT INTO app_settings (name, value) VALUES ('usage_warned', ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value`,
    [`${date}:${level}`],
  );

  const free = deps.config.workersPlan === "free";
  await sendWebhook(
    url,
    `${level >= 0.8 ? "🚨" : "⚠️"} 今日の使用量が上限の${pct(level)}を超えました（日本時間9時に0に戻ります）\n${lines(u, limits)}\n` +
      (free
        ? "無料プランは100%でサイトが止まります（Cloudflare のエラー画面になり、この通知も届きません）。\n" +
          "続けて伸びそうなら Workers Paid（月5ドル）に変えて、変数 WORKERS_PLAN = paid を追加してください（docs/DEPLOY.md「容量・アクセス数が足りなくなったら」）"
        : "Workers Paid の月の込み分を1日あたりに割った目安です。超えたぶんは従量課金になります（支出上限の設定を確認してください）"),
  );
  return rate;
}

/** 毎日の定期実行で、前の日（UTC）の使用量を知らせる */
export async function reportUsage(deps: Deps) {
  const url = deps.config.notifyWebhookUrl;
  if (!url) return null;
  const now = deps.now();
  const date = utcDate(new Date(now.getTime() - 24 * 3600 * 1000));
  const u = await fetchUsage(deps, date);
  if (!u) return null;
  const limits = PLAN_LIMITS[deps.config.workersPlan];
  const [, m, d] = date.split("-").map(Number);
  const msg =
    `📊 ${m}月${d}日（日本時間9時〜翌9時）の使用量（アカウント全体）\n${lines(u, limits)}` +
    (deps.config.workersPlan === "free" ? "\n無料プランは100%でサイトが止まります" : "");
  await sendWebhook(url, msg);
  return msg;
}
