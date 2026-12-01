import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { anonToken } from "./storage";
import "./styles.css";

anonToken(); // 初回訪問時に匿名トークンを作っておく

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
