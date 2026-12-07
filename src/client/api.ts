import { anonToken } from "./storage";
import { t } from "./i18n";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
    /** エラーの JSON に入っていたそのほかの情報（replacedBy など） */
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

async function handle<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as ({ error?: string; code?: string } & Record<string, unknown>) | null;
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? t("common.httpError", { status: res.status }), data?.code ?? "error", data ?? {});
  }
  return data as T;
}

/**
 * 一覧などはエッジに30秒キャッシュされるので、自分で投稿・削除・通報した直後は古い表示が出てしまう。
 * 変更してから少しのあいだは URL に目印を付けてキャッシュを通らずに読む（ほかの人の表示は30秒以内に追いつく）
 */
const FRESH_KEY = "uroboe.fresh";
const FRESH_MS = 60_000;

export function markChanged() {
  try {
    sessionStorage.setItem(FRESH_KEY, String(Date.now()));
  } catch {
    /* noop */
  }
}

/** 変更から1分以内なら、変更した時刻をキャッシュよけの目印として返す */
export function freshMark(now = Date.now()) {
  try {
    const t = Number(sessionStorage.getItem(FRESH_KEY));
    return t && now - t < FRESH_MS ? String(t) : null;
  } catch {
    return null;
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const mark = freshMark();
  const url = mark ? `/api${path}${path.includes("?") ? "&" : "?"}_v=${mark}` : `/api${path}`;
  return handle<T>(await fetch(url, { headers: { Accept: "application/json" } }));
}

export async function apiPost<T>(path: string, body: FormData | object, extraHeaders: Record<string, string> = {}): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method: "POST",
    body: isForm ? body : JSON.stringify(body),
    headers: {
      "X-Anon-Token": anonToken(),
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...extraHeaders,
    },
  });
  // 閲覧数・いいね以外の変更（投稿・削除・通報）は、直後の表示をキャッシュから読まない
  if (res.ok && !/\/(view|like)$/.test(path)) markChanged();
  return handle<T>(res);
}

/** 閲覧数を数える（同じ絵は1セッション1回だけ送る。失敗しても画面には影響させない） */
export function recordView(id: string) {
  const key = `uroboe.viewed.${id}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    /* sessionStorage が使えなくても送る */
  }
  apiPost(`/submissions/${id}/view`, {}).catch(() => undefined);
}

const ADMIN_PW_KEY = "uroboe.adminpw";
export function setAdminPassword(pw: string | null) {
  try {
    if (pw) sessionStorage.setItem(ADMIN_PW_KEY, pw);
    else sessionStorage.removeItem(ADMIN_PW_KEY);
  } catch {
    /* noop */
  }
}
function adminPassword() {
  try {
    return sessionStorage.getItem(ADMIN_PW_KEY);
  } catch {
    return null;
  }
}

export async function adminFetch<T>(path: string, init: { method?: string; body?: object | string | Blob } = {}): Promise<T> {
  const pw = adminPassword();
  const isText = typeof init.body === "string";
  const isBlob = init.body instanceof Blob;
  const res = await fetch(`/api/admin${path}`, {
    method: init.method ?? "GET",
    body: init.body ? (isText || isBlob ? (init.body as string | Blob) : JSON.stringify(init.body)) : undefined,
    headers: {
      "Content-Type": isBlob ? (init.body as Blob).type || "application/octet-stream" : isText ? "text/csv; charset=utf-8" : "application/json",
      "X-Admin-Request": "1",
      ...(pw ? { Authorization: `Bearer ${pw}` } : {}),
    },
    credentials: "same-origin",
  });
  if (res.ok && init.method && init.method !== "GET") markChanged();
  return handle<T>(res);
}
