import { anonToken } from "./storage";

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
    throw new ApiError(res.status, data?.error ?? `通信エラー（${res.status}）`, data?.code ?? "error", data ?? {});
  }
  return data as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  return handle<T>(await fetch(`/api${path}`, { headers: { Accept: "application/json" } }));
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

export async function adminFetch<T>(path: string, init: { method?: string; body?: object | string } = {}): Promise<T> {
  const pw = adminPassword();
  const isText = typeof init.body === "string";
  const res = await fetch(`/api/admin${path}`, {
    method: init.method ?? "GET",
    body: init.body ? (isText ? (init.body as string) : JSON.stringify(init.body)) : undefined,
    headers: {
      "Content-Type": isText ? "text/csv; charset=utf-8" : "application/json",
      "X-Admin-Request": "1",
      ...(pw ? { Authorization: `Bearer ${pw}` } : {}),
    },
    credentials: "same-origin",
  });
  return handle<T>(res);
}
