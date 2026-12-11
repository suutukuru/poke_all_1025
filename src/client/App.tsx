import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout";
import { HomePage } from "./pages/HomePage";
import { LandingPage } from "./pages/LandingPage";
import { DrawPage } from "./pages/DrawPage";
import { DonePage } from "./pages/DonePage";
import { DetailPage } from "./pages/DetailPage";
import { ChainPage } from "./pages/ChainPage";
import { PokemonPage } from "./pages/PokemonPage";
import { DexPage } from "./pages/DexPage";
import { ListPage } from "./pages/ListPage";
import { DailyPage } from "./pages/DailyPage";
import { NotFoundPage, PrivacyPage, TermsPage } from "./pages/LegalPages";
import { AboutPage, FaqPage } from "./pages/GuidePages";
import { MyPage } from "./pages/MyPage";
import { AdminPage } from "./pages/AdminPage";
import { SongMarksPage } from "./pages/SongMarksPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="r/:token" element={<LandingPage />} />
          <Route path="r/:token/draw" element={<DrawPage mode="relay" />} />
          <Route path="p/:dex/draw" element={<DrawPage mode="start" />} />
          <Route path="free/draw" element={<DrawPage mode="free" />} />
          <Route path="s/:id" element={<DetailPage />} />
          <Route path="s/:id/done" element={<DonePage />} />
          <Route path="s/:id/chain" element={<ChainPage />} />
          <Route path="s/:id/fill" element={<DrawPage mode="fill" />} />
          <Route path="p/:dex" element={<PokemonPage />} />
          <Route path="dex" element={<DexPage />} />
          <Route path="batons" element={<ListPage kind="batons" />} />
          <Route path="recent" element={<ListPage kind="recent" />} />
          <Route path="daily" element={<DailyPage />} />
          <Route path="daily/:date" element={<DailyPage />} />
          <Route path="me" element={<MyPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="faq" element={<FaqPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="admin" element={<AdminPage />} />
          <Route path="admin/marks" element={<SongMarksPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
