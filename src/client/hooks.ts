import { useCallback, useEffect, useState } from "react";
import { apiGet, ApiError } from "./api";
import type { Page } from "../shared/types";
import { t } from "./i18n";

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(path !== null);
  useEffect(() => {
    if (path === null) return;
    let alive = true;
    setLoading(true);
    setError(null);
    apiGet<T>(path)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof ApiError ? e : new ApiError(0, t("common.network"), "network")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [path]);
  return { data, error, loading, setData };
}

/** カーソル方式の「もっと見る」 */
export function usePaged<T>(basePath: string, initial?: Page<T> | null) {
  const [items, setItems] = useState<T[]>(initial?.items ?? []);
  const [cursor, setCursor] = useState<string | null>(initial?.nextCursor ?? null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(initial ? !initial.nextCursor : false);
  const [error, setError] = useState<string | null>(null);
  /** 読み込んだページがすべて広告の条件を満たすか（読み込むまでは出さない） */
  const [adsAllowed, setAdsAllowed] = useState(initial ? initial.adsAllowed !== false : false);

  useEffect(() => {
    if (initial) {
      setItems(initial.items);
      setCursor(initial.nextCursor);
      setDone(!initial.nextCursor);
      setAdsAllowed(initial.adsAllowed !== false);
    }
  }, [initial]);

  const loadMore = useCallback(async () => {
    setLoading(true);
    try {
      const sep = basePath.includes("?") ? "&" : "?";
      const page = await apiGet<Page<T>>(cursor ? `${basePath}${sep}cursor=${encodeURIComponent(cursor)}` : basePath);
      setItems((prev) => (cursor ? [...prev, ...page.items] : page.items));
      setAdsAllowed((prev) => (cursor ? prev : true) && page.adsAllowed !== false);
      setCursor(page.nextCursor);
      setDone(!page.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [basePath, cursor]);

  return { items, loadMore, loading, done, error, adsAllowed };
}

export function useTitle(title: string | null | undefined) {
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
}
