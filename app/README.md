# app/ — 本実装

Politica（ポリティカ）のアプリ本体を置く。

| フォルダ・ファイル | 中身 |
|---|---|
| `src/` | ソースコード（React） |
| `public/` | そのまま公開するファイル（画像・データの JSON など） |
| `index.html` | 入口のページ |
| `amplify.jsonc` | AWS Amplify の設定（アプリ名・ビルドの方法） |
| `design-drafts/` | 設計書 |
| [`planning/`](planning/README.md) | プロダクトバックログ・バーンダウン |
| `ui-import/` | デザインのモック |

## 技術構成

| 項目 | 使うもの |
|---|---|
| 画面 | React 19 ＋ TypeScript |
| ビルド・開発サーバー | Vite |
| リント | oxlint |
| ホスティング | AWS Amplify Gen 3（東京リージョン、Amplify のアプリ名 `cocatrix`。チーム名から） |

静的サイトとして公開する。データは事前に作った JSON を `public/` に置いて読む（API・DB なし）。

## 環境構築（最初に1回）

1. **Node.js 24（LTS）を入れる**。22 以上なら動くが、Amplify のビルドは 24 で動くので揃える。
   ```
   node --version
   ```
2. **依存パッケージを入れる**。`app/` で実行する。
   ```
   cd app
   npm ci
   ```
   `npm ci` は `package-lock.json` のとおりに入れる。パッケージを足すときだけ `npm install <名前>` を使い、変わった `package-lock.json` もコミットする。

## ローカルで動かす

すべて `app/` で実行する。

| やりたいこと | コマンド | メモ |
|---|---|---|
| 開発サーバーを起動 | `npm run dev` | http://localhost:5173 を開く。保存すると画面がすぐ変わる。止めるのは Ctrl+C |
| 開発サーバーを起動（Amplify 経由） | `aws amplifygen3 local run` | 今は中で `npm run dev` を呼ぶだけで、結果は上と同じ。バックエンド（DB・ログイン）を足したら、こちらでないとバックエンドにつながらない |
| 本番用にビルド | `npm run build` | 型チェックのあと `dist/` に出力する。デプロイの前に通るか確かめる |
| ビルド結果を確認 | `npm run preview` | `dist/` を http://localhost:4173 で配信する（Amplify の preview 環境とは別物） |
| リント | `npm run lint` | |

## デプロイ（AWS Amplify）

### 環境

| 環境 | 用途 | URL |
|---|---|---|
| `preview` | 確認用（何も付けずにデプロイするとここ） | https://preview-syxv--cocatrix.amplify.app |
| `production` | 公開用 | 初回の production デプロイで決まる（出力の `Visit:` の行） |

### デプロイの準備（デプロイする人だけ、最初に1回）

1. **AWS CLI v2 を最新にする**。`aws amplifygen3` は新しい版にしか入っていない。
   - Windows：`winget upgrade --id Amazon.AWSCLI`（初めてなら `winget install --id Amazon.AWSCLI`）
   - Mac・Linux：[AWS CLI のインストール手順](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
   - 確かめる：`aws amplifygen3 help` で `create` と `deploy` が出ればよい
2. **AWS にサインインする**。アカウントは kentakodama99 に発行してもらう。他の人のアクセスキーは使い回さない。
   ```
   aws login
   aws sts get-caller-identity
   ```
   2つ目でアカウント ID が出れば OK。
3. **リージョンを東京にする**。違うと「アプリが見つからない」と言われる。
   ```
   aws configure set region ap-northeast-1
   ```
4. **権限**：IAM ユーザーに Amplify Gen 3 の権限（`AmplifyGen3ServiceAccess`、`iam:PassRole` を含む）が要る。無ければ kentakodama99 に頼む。参考：[identity-based policy examples](https://docs.aws.amazon.com/amplify/latest/userguide/security_iam_id-based-policy-examples.html)

### デプロイする

`app/` で実行する。手元のソースをアップロードし、Amplify 側で `npm ci` → `npm run build` をして `dist/` を公開する。

```
# preview（確認用）
aws amplifygen3 deploy

# production（公開用）。preview で確かめてから、チームに一声かけて実行する
aws amplifygen3 deploy --env production
```

終わると URL が `Visit:` の行に出る。preview のデプロイを production に「昇格」はできないので、production にはこのコマンドでビルドし直して出す。

### 注意

- **`aws amplifygen3 create` は実行しない**。Amplify のアプリ `cocatrix` は作成済み。名前を変えて実行すると、別のアプリがもう1つできてしまう。
- `amplify.jsonc` はコミットする。環境変数・秘密の値はこのファイルに書かず、`aws amplifygen3 var set` で入れる。
- `node_modules/` と `dist/` はコミットしない（`.gitignore` 済み）。

### よく使うコマンド

| やりたいこと | コマンド |
|---|---|
| アプリの状態を見る | `aws amplifygen3 app get --app cocatrix` |
| デプロイの履歴 | `aws amplifygen3 deployment list --env preview` |
| ひとつ前のデプロイに戻す | `aws amplifygen3 rollback --env preview` |
| ログを見る | `aws amplifygen3 logs get` |

コンソール：https://ap-northeast-1.console.aws.amazon.com/amplifygen3/apps/cocatrix

## 評価者の方へ：起動手順

（作品本応募までに書く。審査に ID・ライセンスが要るときは、ここと応募資料に書く）
