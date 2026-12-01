import { useState } from "react";
import { REPORT_REASONS, type ReportReason } from "../../shared/constants";
import { apiPost } from "../api";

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
      setMessage(e instanceof Error ? e.message : "送信に失敗しました");
    }
  };

  if (!open) {
    return (
      <button type="button" className="link-button report-link" onClick={() => setOpen(true)}>
        🚩 この投稿を通報する
      </button>
    );
  }
  return (
    <div className="report-box" role="dialog" aria-label="通報">
      {state === "done" ? (
        <p>通報を受け付けました。ご協力ありがとうございます。</p>
      ) : (
        <>
          <p className="report-title">通報の理由を選んでください</p>
          {(Object.keys(REPORT_REASONS) as ReportReason[]).map((k) => (
            <label key={k} className="radio">
              <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k)} />
              {REPORT_REASONS[k]}
            </label>
          ))}
          {state === "error" && <p className="error">{message}</p>}
          <div className="row">
            <button type="button" className="btn btn-small btn-danger" disabled={!reason || state === "sending"} onClick={send}>
              通報する
            </button>
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>
              やめる
            </button>
          </div>
        </>
      )}
    </div>
  );
}
