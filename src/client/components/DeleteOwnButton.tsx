import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiPost } from "../api";
import { forgetMySubmission, isMySubmission } from "../storage";
import { t } from "../i18n";

/** 自分（このブラウザ）が投稿した絵だけに出す削除ボタン */
export function DeleteOwnButton({ submissionId }: { submissionId: string }) {
  const navigate = useNavigate();
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [message, setMessage] = useState("");
  if (!isMySubmission(submissionId)) return null;

  const remove = async () => {
    if (!confirm(t("deleteOwn.confirm"))) return;
    setState("sending");
    try {
      await apiPost(`/submissions/${submissionId}/delete`, {});
      forgetMySubmission(submissionId);
      alert(t("deleteOwn.done"));
      navigate("/", { replace: true });
    } catch (e) {
      setState("error");
      setMessage(e instanceof Error ? e.message : t("deleteOwn.failed"));
    }
  };

  return (
    <div className="delete-own">
      <button type="button" className="link-button report-link" disabled={state === "sending"} onClick={remove}>
        {t("deleteOwn.button")}
      </button>
      {state === "error" && <p className="error small">{message}</p>}
    </div>
  );
}
