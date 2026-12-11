import { Link, NavLink, Outlet } from "react-router-dom";
import { config } from "../config";
import { DISCLAIMER, X_URL } from "../../shared/constants";
import { UpdatesBanner } from "./UpdatesBanner";
import { t } from "../i18n";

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
            {t("nav.home")}
          </NavLink>
          <NavLink to="/dex">{t("nav.dex")}</NavLink>
          <NavLink to="/batons">{t("nav.batons")}</NavLink>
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
        <Link to="/about">{t("footer.about")}</Link>
        <Link to="/me">{t("footer.me")}</Link>
        <Link to="/faq">{t("footer.faq")}</Link>
        <Link to="/terms">{t("footer.terms")}</Link>
        <Link to="/privacy">{t("footer.privacy")}</Link>
        <Link to="/terms#contact">{t("footer.contact")}</Link>
        <a href={X_URL} target="_blank" rel="noopener noreferrer">
          {t("footer.x")}
        </a>
      </p>
      <p className="footer-note">{t("footer.note")}</p>
    </footer>
  );
}
