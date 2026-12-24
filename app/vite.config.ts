import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 静的サイトとして dist/ をそのまま配る。画面の移動は #/… のアドレスなので、どの階層に置いても動くよう相対パスにする
  base: './',
  // バックエンドの URL と公開キー。local run とデプロイが環境変数で渡す。どちらもブラウザに出てよい値
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
  },
  // データ（全国の学校・市区町村の形）を JS に入れているので大きい
  build: { chunkSizeWarningLimit: 2000 },
})
