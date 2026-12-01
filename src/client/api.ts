import { anonToken } from "./storage";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
  ) {
    super(message);
  }
}

async function handle<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as { error?: string; code?: string } | null;
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? `通信エラー（${res.status}）`, data?.code ?? "error");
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

export async function adminFetch<T>(path: string, init: { method?: string; body?: object } = {}): Promise<T> {
  const res = await fetch(`/api/admin${path}`, {
    method: init.method ?? "GET",
    body: init.body ? JSON.stringify(init.body) : undefined,
    headers: { "Content-Type": "application/json", "X-Admin-Request": "1" },
    credentials: "same-origin",
  });
  return handle<T>(res);
}
