import { useState } from "react";
import { REPORT_REASONS, reportReasonLabel, type ReportReason } from "../../shared/constants";
import { apiPost } from "../api";
import { t } from "../i18n";

export function ReportButton({ submissionId }: { submissionId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const send = async () => {
    if (!reason) return;
    setState("sending");
    try {
      await apiPost(`/submissions/${submissionId}/report`, { reason });
      setState("done");
    } catch (e) {
      setState("error");
      setMessage(e instanceof Error ? e.message : t("report.failed"));
    }
  };

  if (!open) {
    return (
      <button type="button" className="link-button report-link" onClick={() => setOpen(true)}>
        {t("report.open")}
      </button>
    );
  }
  return (
    <div className="report-box" role="dialog" aria-label={t("report.dialog")}>
      {state === "done" ? (
        <p>{t("report.done")}</p>
      ) : (
        <>
          <p className="report-title">{t("report.title")}</p>
          {(Object.keys(REPORT_REASONS) as ReportReason[]).map((k) => (
            <label key={k} className="radio">
              <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k)} />
              {reportReasonLabel(k)}
            </label>
          ))}
          {state === "error" && <p className="error">{message}</p>}
          <div className="row">
            <button type="button" className="btn btn-small btn-danger" disabled={!reason || state === "sending"} onClick={send}>
              {t("report.send")}
            </button>
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>
              {t("report.cancel")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
