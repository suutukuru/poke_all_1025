import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiPost } from "../api";
import { forgetMySubmission, isMySubmission } from "../storage";

/** 自分（このブラウザ）が投稿した絵だけに出す削除ボタン */
export function DeleteOwnButton({ submissionId }: { submissionId: string }) {
  const navigate = useNavigate();
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [message, setMessage] = useState("");
  if (!isMySubmission(submissionId)) return null;

  const remove = async () => {
    if (!confirm("この絵を削除しますか？\n削除すると、この絵は誰からも見えなくなります（リレーのつながりでは「非表示」と表示されます）。")) return;
    setState("sending");
    try {
      await apiPost(`/submissions/${submissionId}/delete`, {});
      forgetMySubmission(submissionId);
      alert("削除しました");
      navigate("/", { replace: true });
    } catch (e) {
      setState("error");
      setMessage(e instanceof Error ? e.message : "削除できませんでした");
    }
  };

  return (
    <div className="delete-own">
      <button type="button" className="link-button report-link" disabled={state === "sending"} onClick={remove}>
        🗑 自分の絵を削除する
      </button>
      {state === "error" && <p className="error small">{message}</p>}
    </div>
  );
}
