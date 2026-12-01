import { Link } from "react-router-dom";

export function Loading() {
  return <p className="loading" aria-live="polite">読み込み中…</p>;
}

export function ErrorView({ message, status }: { message: string; status?: number }) {
  return (
    <div className="error-view">
      <p className="error-emoji" aria-hidden>
        {status === 404 ? "🔍" : "😵"}
      </p>
      <p>{message}</p>
      <p>
        <Link to="/" className="btn btn-ghost">
          ホームへ
        </Link>
      </p>
    </div>
  );
}
