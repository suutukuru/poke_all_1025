import { useEffect } from "react";
import { usePaged, useTitle } from "../hooks";
import { LoadMore, SubmissionGrid } from "../components/SubmissionGrid";
import { AdSlot } from "../components/AdSlot";
import { Loading } from "../components/Status";
import { config } from "../config";
import type { SubmissionSummary } from "../../shared/types";

const PAGES = {
  batons: {
    path: "/batons",
    title: "迷子のリレー",
    lead: "しばらく続きが描かれていないリレーです。絵を開いて、画面の下のボタンから続きを描けます。",
    empty: "迷子のリレーはありません",
  },
  recent: { path: "/recent", title: "最近の投稿", lead: "", empty: "まだ投稿がありません" },
} as const;

export function ListPage({ kind }: { kind: keyof typeof PAGES }) {
  const p = PAGES[kind];
  const paged = usePaged<SubmissionSummary>(p.path);
  useTitle(`${p.title} — ${config.siteName}`);
  useEffect(() => {
    void paged.loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);
  return (
    <div>
      <h1 className="title">{p.title}</h1>
      {p.lead && <p className="muted">{p.lead}</p>}
      {paged.items.length === 0 && paged.loading ? <Loading /> : <SubmissionGrid items={paged.items} empty={p.empty} />}
      {paged.error && <p className="error">{paged.error}</p>}
      {paged.items.length > 0 && <LoadMore onClick={paged.loadMore} loading={paged.loading} done={paged.done} />}
      <AdSlot name="最近の投稿・迷子のリレー一覧：一番下" />
    </div>
  );
}
