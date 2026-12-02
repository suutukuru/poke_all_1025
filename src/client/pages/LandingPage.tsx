import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApi } from "../hooks";
import { ErrorView, Loading } from "../components/Status";
import type { LandingData } from "../../shared/types";

/** 共有リンク（/r/{token}）：その絵の詳細ページを開く（SNSのカード表示はサーバー側でこのURLに付けている） */
export function LandingPage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const { data, error } = useApi<LandingData>(`/r/${encodeURIComponent(token)}`);
  useEffect(() => {
    if (data) navigate(`/s/${data.parent.id}`, { replace: true });
  }, [data, navigate]);
  if (error) return <ErrorView message={error.message} status={error.status} />;
  return <Loading />;
}
