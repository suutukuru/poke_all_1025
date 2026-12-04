import { Link, NavLink, Outlet } from "react-router-dom";
import { config } from "../config";
import { DISCLAIMER } from "../../shared/constants";
import { UpdatesBanner } from "./UpdatesBanner";

export function Layout() {
  return (
    <div className="app">
      <header className="header">
        <Link to="/" className="logo">
          <span className="logo-mark" aria-hidden>
            〜
          </span>
          {config.siteName}
        </Link>
        <nav className="nav">
          <NavLink to="/" end>
            ホーム
          </NavLink>
          <NavLink to="/dex">ずかん</NavLink>
          <NavLink to="/batons">迷子のリレー</NavLink>
        </nav>
      </header>
      <main className="main">
        <UpdatesBanner />
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <p className="disclaimer">{DISCLAIMER}</p>
      <p className="footer-links">
        <Link to="/about">遊び方・運営者</Link>
        <Link to="/faq">よくある質問</Link>
        <Link to="/terms">利用規約</Link>
        <Link to="/privacy">プライバシーポリシー</Link>
        <Link to="/terms#contact">お問い合わせ・削除依頼</Link>
      </p>
      <p className="footer-note">サイト上の絵はすべて参加者の手描きです。公式の画像・ロゴは使用していません。</p>
    </footer>
  );
}
