import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// フロントだけHMRで開発するときは、別ターミナルで `npx wrangler dev`（:8787）を立ててAPIをプロキシする
export default defineConfig({
  plugins: [react()],
  build: { outDir: "dist/client", emptyOutDir: true },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8787",
      "/img": "http://127.0.0.1:8787",
    },
  },
});
