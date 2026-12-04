import { Link } from "react-router-dom";
import { t } from "../i18n";

export function Loading() {
  return <p className="loading" aria-live="polite">{t("common.loading")}</p>;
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
          {t("common.home")}
        </Link>
      </p>
    </div>
  );
}
