import { useEffect } from "react";
import { usePaged, useTitle } from "../hooks";
import { LoadMore, SubmissionGrid } from "../components/SubmissionGrid";
import { AdSlot } from "../components/AdSlot";
import { Loading } from "../components/Status";
import { config } from "../config";
import type { HoleSummary, SubmissionSummary } from "../../shared/types";
import { useApi } from "../hooks";
import { HoleList } from "../components/HoleCard";
import { t, type MessageKey } from "../i18n";

const PAGES = {
  batons: {
    path: "/batons",
    title: "nav.batons",
    lead: "listPage.batonsLead",
    empty: "homePage.batonsEmpty",
  },
  recent: { path: "/recent", title: "homePage.recent", lead: null, empty: "listPage.recentEmpty" },
} as const satisfies Record<string, { path: string; title: MessageKey; lead: MessageKey | null; empty: MessageKey }>;

export function ListPage({ kind }: { kind: keyof typeof PAGES }) {
  const p = PAGES[kind];
  const paged = usePaged<SubmissionSummary>(p.path);
  useTitle(`${t(p.title)} — ${config.siteName}`);
  const holes = useApi<{ items: HoleSummary[] }>(kind === "batons" ? "/holes" : null);
  useEffect(() => {
    void paged.loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);
  return (
    <div>
      <h1 className="title">{t(p.title)}</h1>
      {holes.data && holes.data.items.length > 0 && (
        <section>
          <h2 className="section-title">{t("homePage.holes")}</h2>
          <p className="muted small">{t("listPage.holesNote")}</p>
          <HoleList items={holes.data.items} />
        </section>
      )}
      {p.lead && <p className="muted">{t(p.lead)}</p>}
      {paged.items.length === 0 && paged.loading ? <Loading /> : <SubmissionGrid items={paged.items} empty={t(p.empty)} />}
      {paged.error && <p className="error">{paged.error}</p>}
      {paged.items.length > 0 && <LoadMore onClick={paged.loadMore} loading={paged.loading} done={paged.done} />}
      <AdSlot placement="list" show={paged.adsAllowed} name="最近の投稿・迷子のバトン一覧：一番下" />
    </div>
  );
}
