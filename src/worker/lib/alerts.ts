// 運営者向けの自動通知：サーバーエラーと容量の残り
import type { Deps } from "../env";
import { sendWebhook } from "./notify";
import { addDays, getDaily, jstDate } from "../services/daily";
import { countRateLimit, listHoles } from "../services/relay";
import { POST_TAGS } from "../../shared/constants";

/** エラー通知は10分に1回まで（続けて起きたぶんは件数だけ次の通知に載せる） */
export const ERROR_NOTIFY_WINDOW_SEC = 600;

/** サーバーエラー（500）を知らせる。通知の失敗やDBの不調でさらにエラーを出さない */
export async function notifyError(deps: Deps, where: string, err: unknown) {
  const url = deps.config.notifyWebhookUrl;
  if (!url) return;
  let count = 1;
  try {
    count = await countRateLimit(deps, "notify:error", ERROR_NOTIFY_WINDOW_SEC);
  } catch {
    // DB が落ちているときも通知は送る（このときは間引けない）
  }
  if (count !== 1) return;
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  await sendWebhook(
    url,
    `❗ サーバーエラーが発生しました\n${where}\n${msg.slice(0, 500)}\n（このあと10分間の同じ通知は送りません。くわしくは Cloudflare の Workers のログを見てください）`,
  );
}

/** 容量がこの割合を超えたら知らせる */
export const STORAGE_WARN_RATE = 0.8;

/** 毎日の定期実行で、画像の保存容量（D1）が上限に近づいていないか確かめる */
export async function checkStorage(deps: Deps) {
  const url = deps.config.notifyWebhookUrl;
  if (!url) return null;
  const usage = await deps.storage.usage();
  if (!usage) return null; // R2 だけのときは数えない
  const limit = deps.config.dbLimitMb * 1024 * 1024;
  const rate = usage.bytes / limit;
  if (rate < STORAGE_WARN_RATE) return rate;
  const mb = (n: number) => Math.round(n / 1024 / 1024);
  await sendWebhook(
    url,
    `💾 データベースの画像が上限に近づいています：${mb(usage.bytes)}MB / ${mb(limit)}MB（${Math.round(rate * 100)}%）\n` +
      (deps.storage.kind === "d1"
        ? "画像を R2 に移すと上限を気にしなくてよくなります（docs/DEPLOY.md の「容量」）"
        : "管理画面の「R2 へ移す」で、D1 に残っている画像を移してください"),
  );
  return rate;
}

/** 節目（いちばん長いバトンが何匹ごとに知らせるか） */
export const MILESTONE_STEP = 50;

/** X の投稿画面を、文が入った状態で開くリンク */
export function xIntentUrl(text: string) {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}

/** X に投稿する文。Discord では1つずつ別のメッセージで送る（長押しでそのままコピーできるように） */
interface PostText {
  title: string;
  note?: string;
  text: string;
}

/** 案内のメッセージに並べる、文が入った投稿画面へのリンク（Discord は <URL> と書くとプレビューを出さない） */
function postLink(p: PostText) {
  return `\n👉 **${p.title}**${p.note ? `（${p.note}）` : ""}：<${xIntentUrl(p.text)}>`;
}

/**
 * 毎日の定期実行で、前の日のまとめを知らせる。投稿がなかった日は送らない。
 * 案内のあとに、X にそのまま貼れる文を1つずつ別のメッセージで送る（案内には文が入った投稿画面のリンクも並べる。
 * 画像はまとめのページで保存して添える）。
 * 穴があれば募集の文、いちばん長いバトンが節目（50匹ごと）をこえたらお祝いの文も付ける
 */
export async function notifyDaily(deps: Deps) {
  const url = deps.config.notifyWebhookUrl;
  if (!url) return null;
  const date = addDays(jstDate(deps.now()), -1);
  const d = await getDaily(deps, date);
  if (d.count === 0) return null;
  const origin = deps.config.siteOrigin;
  const [, m, day] = date.split("-").map(Number);
  const tag = POST_TAGS;
  const page = origin ? `${origin}/daily/${date}` : null;

  let msg =
    `📅 ${m}月${day}日のまとめ：${d.count}枚・${d.people}人` +
    (d.holes > 0 ? `・代わりを募集中の穴 ${d.holes}か所` : "") +
    `\n🖼 紹介画像（開いて「保存する」）：${page ?? `/daily/${date}`}` +
    "\n　載せたくない絵は、ページの「画像に入れる絵を選ぶ」で外せます（そのページの「X に投稿」の文は、いちばん人気の絵も入れ替わります）";
  if (!origin) msg += "\n※ 変数 SITE_ORIGIN にサイトのURLを入れると、リンクと投稿文にURLが入ります";

  const posts: PostText[] = [];
  posts.push({
    title: "Xに投稿する文",
    note: "紹介画像を添えて",
    text: [
      `${m}月${day}日は${d.count}枚の絵がつながりました🎨`,
      "今日も続きを待ってます👇",
      page,
      tag,
    ]
      .filter(Boolean)
      .join("\n"),
  });

  // 穴の募集（いちばん新しい穴）
  if (d.holes > 0) {
    const [hole] = await listHoles(deps, 1);
    if (hole) {
      posts.push({
        title: "穴の募集の文",
        text: [
          `バトンの${hole.depth}匹目「${hole.pokemon.name}」が抜けています🕳`,
          "代わりに描いてくれる人を探しています。描くとまたつながります👇",
          origin ? `${origin}/s/${hole.id}/fill` : null,
          tag,
        ]
          .filter(Boolean)
          .join("\n"),
      });
    }
  }

  // 節目：いちばん長いバトンが 50, 100, 150… 匹をこえたら1回だけ
  if (d.longest) {
    const reached = Math.floor(d.longest.length / MILESTONE_STEP) * MILESTONE_STEP;
    const done = Number((await deps.db.first<{ value: string }>(`SELECT value FROM app_settings WHERE name = 'milestone_longest'`))?.value ?? 0);
    if (reached > done) {
      await deps.db.run(
        `INSERT INTO app_settings (name, value) VALUES ('milestone_longest', ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value`,
        [String(reached)],
      );
      posts.push({
        title: `🎉 いちばん長いバトンが${reached}匹をこえました`,
        note: "バトンのページの📸で一本道の画像を作って添えて",
        text: [
          `いちばん長いバトンが${d.longest.length}匹になりました！`,
          `1025匹まで、あと${Math.max(0, 1025 - d.longest.length)}匹👇`,
          origin ? `${origin}/` : null,
          tag,
        ]
          .filter(Boolean)
          .join("\n"),
      });
    }
  }

  msg += "\n\n📋 このあとに、Xにそのまま貼れる文を1つずつ送ります（長押しでコピー）";
  for (const p of posts) msg += postLink(p);
  // 案内 → 文の順に届くよう、1つずつ待って送る
  const messages = [msg, ...posts.map((p) => p.text)];
  await sendWebhook(url, msg, { noPreview: true });
  for (const p of posts) await sendWebhook(url, p.text, { noPreview: true });
  return messages;
}
