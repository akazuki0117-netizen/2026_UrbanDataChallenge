import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 静的ファイルとして置く（docs/システム構成.md：Cloudflare Workers Static Assets）。dist/ をそのまま配信する
export default defineConfig({
  plugins: [react()],
  base: "./",
  // データ（全国の学校・市区町村の形）を JS に入れているので大きい
  build: { chunkSizeWarningLimit: 2000 }
});
