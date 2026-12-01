import { Link } from "react-router-dom";
import { config } from "../config";
import { useTitle } from "../hooks";
import { DISCLAIMER } from "../../shared/constants";

function Contact() {
  return config.contactEmail ? (
    <p>
      メール：<a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a>
    </p>
  ) : (
    <p className="muted">（連絡先は準備中です）</p>
  );
}

export function TermsPage() {
  useTitle(`利用規約 — ${config.siteName}`);
  return (
    <article className="panel prose">
      <h1>利用規約</h1>
      <p>この規約は「{config.siteName}」（以下「本サイト」）の利用条件を定めるものです。投稿した時点で、この規約に同意したものとみなします。</p>

      <h2>1. 本サイトについて</h2>
      <p>{DISCLAIMER}</p>
      <p>本サイトは、ポケモンの名前だけを見て描いたイラストをリレー形式でつなぐ、非営利のファン活動の場です。公式の画像・ロゴ・フォントは使用していません。</p>

      <h2>2. 投稿した絵の権利</h2>
      <ul>
        <li>投稿した絵の著作権は投稿者に残ります。</li>
        <li>投稿者は運営者に対し、投稿した絵を本サイト上で表示すること、およびSNS共有用の画像（OGP画像）に利用することを、無償で許諾するものとします。</li>
        <li>いったん投稿された絵は、ほかの人の絵とリレーでつながるため、本人による削除はできません。削除を希望する場合は下記の窓口へご連絡ください。</li>
      </ul>

      <h2>3. 禁止事項</h2>
      <ul>
        <li>性的な表現、暴力的・グロテスクな表現</li>
        <li>公式画像・他人の絵の写し、トレース、貼り付け</li>
        <li>個人情報（本名、住所、学校名、連絡先など）の掲載</li>
        <li>広告・宣伝・スパム、URLの書き込み</li>
        <li>他人を傷つける表現、差別的な表現</li>
        <li>機械的な大量投稿など、本サイトの運営を妨げる行為</li>
      </ul>
      <p>禁止事項にあたる投稿は、予告なく非表示・削除することがあります。気になる投稿は各投稿の「通報する」から知らせてください。</p>

      <h2>4. 小中学生のみなさんへ</h2>
      <p>名前や学校など、自分のことがわかる情報は書かないでください。困ったことがあったら、おうちの人に相談してください。</p>

      <h2>5. 免責</h2>
      <p>本サイトは予告なく内容の変更・停止・終了をすることがあります。本サイトの利用によって生じた損害について、運営者は責任を負いません。</p>

      <h2>6. 広告</h2>
      <p>本サイトには広告が表示されることがあります。課金・有料機能・参加費はありません。</p>

      <h2 id="contact">7. お問い合わせ・削除依頼・権利者の方へ</h2>
      <p>投稿の削除依頼、権利者の方からのご連絡は下記までお願いします。権利者の方からのご連絡には速やかに対応し、必要に応じてサイトを停止します。</p>
      <Contact />

      <p className="muted small">
        <Link to="/privacy">プライバシーポリシー</Link>
      </p>
    </article>
  );
}

export function PrivacyPage() {
  useTitle(`プライバシーポリシー — ${config.siteName}`);
  return (
    <article className="panel prose">
      <h1>プライバシーポリシー</h1>

      <h2>1. 取得する情報</h2>
      <ul>
        <li>
          <strong>匿名トークン</strong>：初めて訪れたときにブラウザ内（localStorage）でランダムな文字列を作ります。サーバーにはこれを変換したハッシュ値だけを保存し、連続投稿の制限・通報の重複防止・将来の「自分の絵のその後」表示に使います。名前やメールアドレスとは結びつきません。
        </li>
        <li>
          <strong>投稿内容</strong>：描いた絵、任意のニックネーム、投稿日時。
        </li>
        <li>
          <strong>IPアドレス</strong>：連続投稿の制限のため、ハッシュ値に変換したうえで一時的に利用します（約1日で削除）。
        </li>
      </ul>

      <h2>2. ボット対策</h2>
      <p>投稿時に Cloudflare Turnstile を使ってボットかどうかを判定します。判定のために Cloudflare がブラウザの情報を取得することがあります。</p>

      <h2>3. 広告とCookie</h2>
      <p>
        本サイトでは第三者配信の広告サービス（Google AdSense）を利用することがあります。広告配信事業者は、ユーザーの興味に応じた広告を表示するために Cookie を使用することがあります。Cookie を無効にする方法や、パーソナライズ広告を無効にする方法は、
        <a href="https://policies.google.com/technologies/ads?hl=ja" target="_blank" rel="noopener noreferrer">
          Google のポリシーと規約
        </a>
        をご覧ください。
      </p>

      <h2>4. 第三者への提供</h2>
      <p>法令に基づく場合を除き、取得した情報を第三者に提供することはありません。</p>

      <h2>5. お問い合わせ</h2>
      <Contact />

      <p className="muted small">
        <Link to="/terms">利用規約</Link>
      </p>
    </article>
  );
}

export function NotFoundPage() {
  useTitle(`ページが見つかりません — ${config.siteName}`);
  return (
    <div className="error-view">
      <p className="error-emoji">🔍</p>
      <p>ページが見つかりません。</p>
      <Link to="/" className="btn btn-ghost">
        ホームへ
      </Link>
    </div>
  );
}
