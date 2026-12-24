/* Amplify Gen 3 の Data API につなぐクライアント。
 * URL と公開キーは vite.config.ts の define がビルドのときに入れる。公開キーはブラウザに出てよい値で、
 * できることはテーブルの権限（migrations/）で決まる。バックエンドなしで起動したとき（npm run dev）は null */
import { createClient } from "@aws-amplifygen3/backend-client-js";

const url = import.meta.env.AMPLIFY_BACKEND_URL;
const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;

export const backend = url && key ? createClient(url, key) : null;
