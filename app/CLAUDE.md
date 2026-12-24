# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

この CLAUDE.md は `app/` の運用方法と、AWS Amplify Gen 3 でデプロイするときのルールを書く。

アプリの名前は **Politica（ポリティカ）**。`cocatrix` はチーム名で、Amplify のアプリ名にも使っている（Amplify のアプリ名は改名できないので、このまま使う）。

## 環境構築（何も入っていない PC から、1人1回）

Windows（PowerShell）の手順。macOS は各手順の括弧内。入れたあとは**ターミナルを開き直してから**確認のコマンドを打つ（PATH が反映されないため）。

1. **Git**

   ```powershell
   winget install --id Git.Git -e            # macOS: xcode-select --install
   git --version
   ```

2. **Node.js（22 以上。LTS を入れる）**：アプリのビルド・`npm` に使う

   ```powershell
   winget install --id OpenJS.NodeJS.LTS -e  # macOS: brew install node
   node -v; npm -v
   ```

3. **AWS CLI v2（最新版）**：デプロイ（`aws amplifygen3`）に使う

   ```powershell
   winget install --id Amazon.AWSCLI -e      # macOS: 公式の pkg（https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html）
   aws --version                             # aws-cli/2.x
   aws amplifygen3 help                      # invalid choice なら CLI が古い。入れ直して最新にする
   ```

4. **IAM ユーザーのプロファイルを作る**：アクセスキー（Access Key ID と Secret）は管理者から受け取る。受け渡しの注意は「セキュリティ：アクセスキーを流出させない」を読む

   ```powershell
   aws configure --profile politica          # Access Key ID / Secret / リージョン ap-northeast-1 / 出力 json
   aws sts get-caller-identity --profile politica   # 自分の IAM ユーザーの ARN が出れば OK
   ```

   作業するターミナルでは毎回プロファイルを指定する（またはユーザー環境変数に入れておく）

   ```powershell
   $env:AWS_PROFILE = "politica"             # macOS: export AWS_PROFILE=politica
   aws amplifygen3 app get --app cocatrix    # 認証が通り、アプリ cocatrix が見えれば OK
   ```

5. **リポジトリを取得して、push 前の公開チェックを有効にする**

   ```powershell
   git clone <リポジトリの URL>
   cd 2026_UrbanDataChallenge
   git config core.hooksPath .githooks       # pre-push で公開チェックが動く
   ```

6. **アプリを手元で動かす**

   ```powershell
   cd app
   npm ci
   npm run dev                               # http://localhost:5173
   ```

## セキュリティ：アクセスキーを流出させない

IAM ユーザーのアクセスキーは、漏れると AWS アカウントを他人に使われ、高額の請求や改ざんにつながる。リポジトリは public なので、一度 push したら消しても残る前提で扱う。

- **キーを置いてよいのは `~/.aws/credentials` だけ**（`aws configure` が書く場所）。リポジトリ内のファイル・`.env*`・`amplify.jsonc`・ソースコード・メモに書かない
- **チャット・Slack・メール・Issue・PR・Claude Code との会話に貼らない**。受け渡しは管理者と口頭や一時的な共有手段で行い、受け取ったら元のメッセージを消す
- **画面共有・スクリーンショット・ログに映さない**。`aws configure` の入力中や `~/.aws/credentials` を開いた画面を見せない。`aws configure list` はキーの末尾だけを表示するのでこちらを使う
- **Claude Code へ**：`~/.aws/credentials` を読まない・表示しない・コピーしない。キーの値をファイルやコマンドの引数に書かない（`aws configure set aws_secret_access_key ...` を代わりに打たない）。キーの設定はユーザー本人に `aws configure` を打ってもらう
- **1人1つの IAM ユーザー**を使い、キーを人と共有しない。権限は必要な範囲だけにする
- **漏れた・漏れたかもしれないときは、すぐ管理者に伝えてキーを無効化（削除）し、新しいキーを発行する**。git の履歴から消すだけでは足りない
- commit の前に `git diff --staged` で、キーらしい文字列（`AKIA` で始まる20文字など）が入っていないか確かめる

## デプロイ：AWS Amplify Gen 3（IAM ユーザー ＋ AWS CLI）

Amplify **Gen 3** は AWS CLI v2 のサブコマンド `aws amplifygen3` で操作する。Gen 2（`npx ampx`、`amplify/backend.ts`）や Gen 1（`amplify push`）のコマンドは使わない・混ぜない。

### アプリについて

- **Politica は Amplify のアプリ `cocatrix`（リージョン `ap-northeast-1`）に載せる。作成済み**。`aws amplifygen3 create` は実行しない
- アプリ名は URL の `<app>.amplify.app` になり、後から改名できない。`amplify.jsonc` の `name` は必ず `cocatrix`
- **デプロイ（`aws amplifygen3 deploy`）は、ユーザーに頼まれたときだけ実行する**。コードを直したついでや、確認のためにデプロイしない
- **デプロイ先は基本 `preview`**。`production`（本番）に出すのは、ユーザーが「本番に」と**はっきり書いたときだけ**。「デプロイして」だけなら `preview` に出す

### 認証のルール

- 認証は **IAM ユーザーのアクセスキー** を名前付きプロファイル `politica`（環境構築の手順4）に入れて使う。`aws login` は使わない
- `aws amplifygen3` が `invalid choice` になるのは AWS CLI が古いだけなので、更新する。ビルドはサーバー側の Node.js 24 で動く
- **アプリは作ったリージョンにしか見えない**。`App with name 'cocatrix' not found` のときは、まず `--region` / プロファイルのリージョンを疑う
- `AccessDenied` が出たら、別の方法で回り込まず、ユーザーに「管理者に頼む作業」として伝える

### 設定ファイル：`amplify.jsonc`（app/ 直下、コミットする）

Vite の SPA なので adapter は不要。React Router を使うなら `spa_fallback` を必ず入れる（無いと `/school/123` の直アクセス・再読み込みが `Not Found` になる）。`"/*"` の rewrite で代用しない（JS・CSS まで index.html を返してしまう）。

```jsonc
{
  "name": "cocatrix",
  "deploy": {
    "install": "npm ci",
    "build": "npm run build",
    "output_directory": "dist"
  },
  "spa_fallback": "/index.html"
}
```

- **環境変数・シークレットは `amplify.jsonc` に書かない**（設定は `aws amplifygen3 var set` で、管理者が行う）。`VITE_*` はブラウザに出るので秘密を入れない
- `deploy.exclude_files` は読まれない。アップロードから外すのは `.gitignore` / `.amplifyignore`
- `amplify.local.json`（ローカルの dev サーバーの pid などを持つ）はコミットしない

### バックエンド（DB・Data API）

- テーブルとデータは `migrations/` の SQL だけで変える。**一度適用した SQL は直さない・消さない**。変更は `aws amplifygen3 local migration create --description "..."` で新しいファイルを足す
- 新しいテーブルには、同じ SQL の中で権限（`grant`）・RLS・ポリシーを書く。公開データは `select` だけを許可し、書き込みは付けない
- 手元の確認は `aws amplifygen3 local run`（Docker が要る）。`.secrets/` はコミットしない
- `deploy` は `migrations/` もその環境の DB に適用する。**最初のデプロイで、クラウドに DB が作られる**（費用を管理者に確かめてから）
- `local reset`・`local destroy`・`deploy --allow-destroy` はデータを消すので、ユーザーに確かめてから

### いつもの流れ（デプロイを頼まれたとき）

```bash
cd app                                   # amplify.jsonc のある場所で実行する（親は探さない。他の場所からは --app cocatrix）
npm run build                            # 任意。ビルドの失敗を先に見つける
aws amplifygen3 deploy                   # preview 環境へ（既定）。完了まで待ち、Visit:（URL）と Monitor: を出す
```

本番は、ユーザーが「本番に」と明記したときだけ：

```bash
aws amplifygen3 deploy -e production     # 本番。実行前に「本番に出します」とユーザーに伝えてから
```

- `deploy` は**手元の作業ツリーをそのまま**アップロードし（`node_modules`・`.git`・ignore 済みは除く）、サーバー側で `deploy.install` と `deploy.build` を実行する。コミットしていない変更や ignore していない `.env*` も載るので、前に `git status` を見る
- `-e` を付けなければ `preview`。`-e production` は、ユーザーが本番と明記したときにだけ付ける
- URL は自分で組み立てず、CLI の出力（`Visit:`）から取る
- `deploy` 自身の出力が成否の確認。`Deployment timed out` などで待ちが切れたときは、再デプロイの前に `aws amplifygen3 deployment get --id <id> -e <env>` を見る
- 手元で作った `dist/` をそのまま出すなら `aws amplifygen3 deploy --prebuilt dist`

### GitHub の自動デプロイは使わない

デプロイは手元からの `aws amplifygen3 deploy` だけで行う。Git 連携（`app edit --git`）や GitHub Actions のワークフローは設定しない・提案しない。

### 確認と、うまくいかないとき

```bash
aws amplifygen3 deployment list --env preview           # preview のデプロイの一覧
aws amplifygen3 deployment get                          # preview の今のデプロイ
aws amplifygen3 deployment get --id <id> -e preview     # 特定のデプロイの状態と、失敗の理由（StatusReason）
```

- ビルドが失敗したら、まず `deployment get` の失敗の理由と、手元の `npm run build` で原因を探す。ビルドログの全文が要るときは管理者に頼む
- **切り戻しは管理者に頼む**。preview なら直したものをもう一度 `deploy` すればよい

## 公開のルール

リポジトリは public。push の前に公開チェック（`../skills/dev/public-check/`）が動く。実名など載せないものは [../docs/公開のルール.md](../docs/公開のルール.md)。
