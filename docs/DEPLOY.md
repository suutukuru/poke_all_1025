# デプロイ手順（Cloudflare 無料枠）

自分のPCから Cloudflare にデプロイして、インターネットで遊べるようにするまでの全手順です。
所要時間の目安：独自ドメインなしで30分、独自ドメインと管理画面の保護まで含めて1〜2時間。

---

## 全体の流れ

| # | やること | 必須？ |
| --- | --- | --- |
| 0 | 準備（アカウント・Node.js・コード・お題CSV） | 必須 |
| 1 | wrangler で Cloudflare にログイン | 必須 |
| 2 | D1（データベース）を作る | 必須 |
| 3 | R2（画像置き場）を有効にしてバケットを2つ作る | 必須 |
| 4 | DBにテーブルを作り、お題1025匹を入れる | 必須 |
| 5 | 最初のデプロイ | 必須 |
| 6 | シークレット（ペッパー・Turnstile）を登録 | 必須 |
| 7 | Turnstile（ボット対策）を作る | 必須 |
| 8 | 動作確認 | 必須 |
| 9 | 独自ドメインをつなぐ | 強く推奨 |
| 10 | 管理画面を Cloudflare Access で守る | 管理画面を使うなら必須（9が前提） |
| 11 | 画像を R2 の公開ドメインから配信 | 任意（バズ対策） |
| 12 | バックアップ（GitHub Actions） | 推奨 |
| 13 | 緊急停止（メンテナンスモード）のやり方 | 覚えておく |
| 14 | 更新・お題の入れ替え | 運用時 |

> **注意**：Worker 名・workers.dev のサブドメイン・独自ドメインに「pokemon」「ポケモン」「1025」を入れないでください（要件 1章）。

---

## 0. 準備

### 0-1. 必要なもの

- **Cloudflare アカウント**（無料）：https://dash.cloudflare.com/sign-up
- **Node.js 22 以上**：https://nodejs.org/ から LTS をインストール。ターミナルで `node -v` が `v22` 以上ならOK
- **git**
- **クレジットカード**：R2 を有効にするときに支払い方法の登録を求められます（無料枠内なら請求はありません）

### 0-2. コードを手元に持ってくる

```bash
git clone https://github.com/suutukuru/poke_all_1025.git
cd poke_all_1025
git checkout claude/affectionate-pascal-nbaq8j   # main にマージ済みなら不要
npm install
```

### 0-3. お題CSVを置く

`pokemons.csv`（楽曲の歌詞順、1025匹）を `data/pokemons.csv` に置きます。
このファイルは歌詞の並びそのものなので、公開リポジトリには入れない設定（`.gitignore`）にしてあります。**コミットしないでください。**

```bash
node scripts/seed-pokemons.mjs data/pokemons.csv
# → 「1025匹を検証しました」と出ればOK
```

### 0-4. （任意）ローカルで一度動かしてみる

```bash
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run db:seed:local       # 本番と同じ1025匹で試す
npm run preview             # http://localhost:8787 を開く
```

---

## 1. Cloudflare にログイン

```bash
npx wrangler login
```

ブラウザが開くので「Allow」を押します。確認：

```bash
npx wrangler whoami
```

アカウント名と Account ID が表示されればOK。Account ID は後で使うので控えておきます。

### workers.dev のサブドメインを確認

ダッシュボード → **Workers & Pages** を開くと、右側に `xxxx.workers.dev` というサブドメインが表示されます（初回は自分で決める画面が出ます）。
デプロイ後の URL は `https://uroboe-relay.xxxx.workers.dev` になります。ここにも「pokemon」などを入れないこと。

---

## 2. D1（データベース）を作る

```bash
npx wrangler d1 create uroboe-relay
```

出力の中にこういう部分があります：

```
"database_id": "a1b2c3d4-...."
```

`wrangler.jsonc` を開き、`d1_databases` の `database_id` をこの値に書き換えます。

```jsonc
"database_id": "a1b2c3d4-....",   // ← 00000000-... を置き換える
```

（database_id は秘密情報ではないので、コミットして構いません。バックアップの自動化で必要になります。）

---

## 3. R2（画像置き場）を作る

### 3-1. R2 を有効にする

ダッシュボード → 左メニュー **R2 Object Storage** → 「Purchase R2 Plan / R2 を有効にする」→ 支払い方法を登録。
無料枠（保存10GB/月、書き込み100万回/月、読み取り1000万回/月、転送量無料）を超えなければ0円です。

### 3-2. バケットを2つ作る

```bash
npx wrangler r2 bucket create uroboe-relay-images    # 公開してよい絵だけ
npx wrangler r2 bucket create uroboe-relay-private   # 非表示にした絵の退避先・DBバックアップ
```

> **`uroboe-relay-private` には絶対に公開ドメインや r2.dev の公開URLを付けないでください。** 通報で非表示にした絵が見えてしまいます。

---

## 4. テーブルを作って、お題を入れる

```bash
npm run db:migrate:remote
```

「本当に適用しますか？」と聞かれたら `y`。続けてお題を投入：

```bash
npm run db:seed:remote
```

確認：

```bash
npx wrangler d1 execute DB --remote --command 'SELECT COUNT(*) AS n FROM pokemons'
# n = 1025

npx wrangler d1 execute DB --remote --command 'SELECT "order", name FROM pokemons ORDER BY "order" LIMIT 3'
# 1 ピカチュウ / 2 カイリュー / 3 ヤドラン
```

---

## 5. 最初のデプロイ

`wrangler.jsonc` の `vars` で、最低限これを設定します：

```jsonc
"CONTACT_EMAIL": "連絡を受けるメールアドレス",   // 権利者・削除依頼の窓口。規約ページに表示されます
```

デプロイ：

```bash
npm run deploy
```

最後に `https://uroboe-relay.xxxx.workers.dev` と表示されれば成功です。
※ この時点ではまだ投稿できません（次のシークレットが未登録のため）。

---

## 6. シークレットを登録する

### 6-1. TOKEN_PEPPER（匿名トークンをハッシュ化するための秘密の文字列）

ランダムな長い文字列を作って登録します。

```bash
# Mac / Linux
openssl rand -base64 48

# Windows (PowerShell)
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Max 256 }))
```

出てきた文字列をコピーして：

```bash
npx wrangler secret put TOKEN_PEPPER
# 「Enter a secret value」と聞かれるので貼り付けて Enter
```

> 一度決めたら変えないでください（変えると通報の重複判定などがリセットされます）。どこにも控えなくて大丈夫です。

### 6-2. TURNSTILE_SECRET_KEY

次の手順7で発行してから登録します。

---

## 7. Turnstile（ボット対策）を作る

1. ダッシュボード → 左メニュー **Turnstile** → **Add widget（ウィジェットを追加）**
2. 入力：
   - **Widget name**：`uroboe-relay` など
   - **Hostname**：`uroboe-relay.xxxx.workers.dev`（独自ドメインを使うなら、あとでそのドメインも追加）
   - **Widget Mode**：`Managed`（推奨）
3. 作成すると **Site Key** と **Secret Key** が表示されます。

Site Key は `wrangler.jsonc` の `vars` に：

```jsonc
"TURNSTILE_SITE_KEY": "0x4AAAAAAA....",
```

Secret Key はシークレットに：

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
```

もう一度デプロイ：

```bash
npm run deploy
```

---

## 8. 動作確認

`https://uroboe-relay.xxxx.workers.dev` をスマホとPCで開いて、次を確認します。

- [ ] ホームに「0 / 1025 匹」と出る
- [ ] 「1匹目の『ピカチュウ』から新しいリレーを始める」→ 60秒で描いて投稿できる（Turnstile のチェックが出て、投稿ボタンが押せる）
- [ ] 完了画面の共有リンクを**別のブラウザ（シークレットウィンドウ等）**で開くと、絵が出て、次のお題は伏せられている
- [ ] 「描く」を押すと次のお題が「カイリュー」になる
- [ ] フッターに免責文が出ている
- [ ] 共有リンクを X の投稿画面に貼ると、絵と「次は何のポケモン？」のカードが出る（反映に数分かかることがあります）
- [ ] `/admin` を開くと「管理画面へのアクセス権がありません」になる（手順10をやるまではこれが正しい）

ここまでで、**遊べる状態**です。

---

## 9. 独自ドメインをつなぐ（強く推奨）

workers.dev のままでも動きますが、次の理由で独自ドメインを推奨します。

- **管理画面を守る Cloudflare Access がパス単位で使えるのは独自ドメインだけ**（workers.dev だとサイト全体にしかかけられない）
- 一覧のエッジキャッシュ（D1 の読み取り節約）が効くのは独自ドメインだけ
- 画像を R2 から直接配信できる（手順11）

### 9-1. ドメインを用意

- 新しく買う：ダッシュボード → **Domain Registration** → **Register Domains**（原価販売、.com で年1,500円前後）
- 持っているドメインを使う：ダッシュボード → **Add a domain（サイトを追加）** → Free プラン → 表示されたネームサーバーに、ドメインを買った会社の管理画面で切り替える（反映に数時間かかることがあります）

### 9-2. Worker にドメインを割り当てる

`wrangler.jsonc` の `"main"` の下あたりに追加：

```jsonc
"routes": [
  { "pattern": "example.com", "custom_domain": true }
],
```

デプロイ：

```bash
npm run deploy
```

数分で `https://example.com` で開けるようになります。

### 9-3. Turnstile にもドメインを追加

ダッシュボード → Turnstile → 作ったウィジェット → **Settings** → Hostname に `example.com` を追加。

---

## 10. 管理画面を Cloudflare Access で守る

アプリ側は「Access の署名付きトークンを検証し、かつ `ADMIN_EMAILS` に入っているメールだけ通す」作りです。Access を設定するまで管理画面には誰も入れません。

### 10-1. Zero Trust を有効にする

ダッシュボード → 左メニュー **Zero Trust** → 初回はチーム名を決める画面が出ます（例：`uroboe-team`）。
プランは **Free**（50ユーザーまで無料）を選択。ここでも支払い方法の登録を求められることがあります。

チーム名は後で使います：`uroboe-team.cloudflareaccess.com`

### 10-2. アプリケーションを作る

1. Zero Trust → **Access** → **Applications** → **Add an application** → **Self-hosted**
2. **Application name**：`uroboe-admin`
3. **Session Duration**：24 hours など
4. **Public hostname（Application domain）** を2行追加：
   - Domain `example.com`、Path `admin`
   - Domain `example.com`、Path `api/admin`
5. **Policies** → Add a policy：
   - Policy name：`admins`
   - Action：**Allow**
   - Include → **Emails** → 自分のメールアドレス
6. ログイン方法は既定の **One-time PIN**（メールに届くコードでログイン）でOK
7. 保存したら、アプリケーションの詳細画面（Overview / Basic information）にある **Application Audience (AUD) Tag** をコピー

### 10-3. Worker に設定する

`wrangler.jsonc` の `vars`：

```jsonc
"ADMIN_EMAILS": "you@example.com",                 // 複数ならカンマ区切り
"ACCESS_TEAM_DOMAIN": "uroboe-team.cloudflareaccess.com",
"ACCESS_AUD": "（コピーした AUD Tag）",
```

```bash
npm run deploy
```

### 10-4. 確認

- `https://example.com/admin` を開く → Access のログイン画面 → メールに届いたコードを入れる → 管理画面が出る
- 別のメールアドレスではログインできない
- 管理画面の「最新100件」タブに投稿が出て、「非表示」「復元」が効く

---

## 11. （任意）画像を R2 の公開ドメインから配信する

画像を Worker 経由で返すと、Worker の無料枠（1日10万リクエスト）を画像が消費します。バズったときに備えて、画像は R2 から直接配信するのがおすすめです。

1. ダッシュボード → R2 → **uroboe-relay-images**（公開用の方！）→ **Settings** → **Custom Domains** → **Connect Domain** → `img.example.com`
2. `wrangler.jsonc` の `vars`：
   ```jsonc
   "IMAGE_BASE_URL": "https://img.example.com",
   ```
3. `npm run deploy`

> 非表示にした絵は公開バケットから消えるので見えなくなりますが、CDN のキャッシュが残る場合があります（最大10分）。すぐ消したいときはダッシュボード → `example.com` → Caching → **Purge Cache** → Custom Purge で画像URLを指定。

---

## 12. バックアップ（GitHub Actions、週1回）

`.github/workflows/backup.yml` が毎週月曜 4:23（JST）に D1 をエクスポートして `uroboe-relay-private/backups/` に保存します。

1. **API トークンを作る**：ダッシュボード右上のアイコン → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**
   - Permissions：
     - Account / **D1** / Edit
     - Account / **Workers R2 Storage** / Edit
   - Account Resources：自分のアカウント
   - 作成したトークンをコピー（一度しか表示されません）
2. **GitHub に登録**：リポジトリ → **Settings** → **Secrets and variables** → **Actions**
   - **Secrets** タブ → New repository secret
     - `CLOUDFLARE_API_TOKEN`：上のトークン
     - `CLOUDFLARE_ACCOUNT_ID`：`npx wrangler whoami` で出た Account ID
   - **Variables** タブ → New repository variable
     - `BACKUP_ENABLED`：`true`
3. `wrangler.jsonc` の `database_id`（手順2）を書き換えた状態でコミット・プッシュしておく（Actions はリポジトリの設定を使うため）
4. リポジトリ → **Actions** → **Backup D1** → **Run workflow** で一度手動実行し、成功するか確認

復元が必要になったら：

```bash
npx wrangler r2 object get uroboe-relay-private/backups/d1-XXXX.sql.gz --remote --file backup.sql.gz
gunzip backup.sql.gz
# 新しいD1を作って流し込む（既存DBに直接流すと重複エラーになります）
npx wrangler d1 create uroboe-relay-restore
npx wrangler d1 execute uroboe-relay-restore --remote --file backup.sql
```

---

## 13. 緊急停止（メンテナンスモード）

権利者から連絡が来たときなど、**すぐに全ページ・全画像を止める**方法です。

### いちばん早い方法（ダッシュボード、1分）

ダッシュボード → **Workers & Pages** → `uroboe-relay` → **Settings** → **Variables and Secrets** → `MAINTENANCE_MODE` を `true` に変更 → **Deploy**

### コードからやる方法

`wrangler.jsonc` の `"MAINTENANCE_MODE": "true"` にして `npm run deploy`。

> ダッシュボードで変えた場合も、**必ず `wrangler.jsonc` 側も `true` に直してください。** そのままだと次の `npm run deploy` で `false` に戻ってしまいます。

画像を R2 公開ドメイン（手順11）から配信している場合は、画像は止まりません。R2 → `uroboe-relay-images` → Settings → Custom Domains で **Disable** にしてください。

---

## 14. 運用

### コードを更新したとき

```bash
git pull
npm install
npm run db:migrate:remote   # 新しいマイグレーションがあれば適用される（なければ何もしない）
npm run deploy
```

### お題CSVを差し替えたとき

```bash
node scripts/seed-pokemons.mjs data/pokemons.csv   # まず検証
npm run db:seed:remote
```

すでに投稿があるポケモンも消えずに順番だけ更新されます。CSV から消したポケモンは、投稿があればお題から外れ（`is_active = 0`）、なければ削除されます。

### 広告を出すとき（投稿がたまってから）

1. AdSense に申請して審査に通る（独自ドメインが必要）
2. 広告ユニットを作って、`data-ad-client`（`ca-pub-...`）と `data-ad-slot` の値を控える
3. `wrangler.jsonc`：
   ```jsonc
   "ADS_ENABLED": "true",
   "ADSENSE_CLIENT": "ca-pub-xxxxxxxx",
   "ADSENSE_SLOT": "1234567890",
   ```
4. `npm run deploy`
5. AdSense の `ads.txt` が必要と言われたら、`public/ads.txt` を作って中身を貼り、再デプロイ

### ログを見る

```bash
npx wrangler tail          # リアルタイムのログ
```

またはダッシュボード → Workers & Pages → `uroboe-relay` → **Logs**。

---

## 困ったとき

| 症状 | 原因と対処 |
| --- | --- |
| 投稿すると「サーバー設定エラー（TOKEN_PEPPER）」 | 手順6-1 のシークレット未登録 |
| 投稿すると「ボット判定に失敗しました」 | Turnstile の Hostname に今のドメインが入っていない／Secret Key の登録ミス |
| 投稿ボタンが押せないまま | Turnstile の Site Key が違う、または広告ブロッカーが Turnstile を止めている |
| 画像が出ない | R2 バケット名が `wrangler.jsonc` と違う／`IMAGE_BASE_URL` のドメイン設定が未完了 |
| `/admin` で「アクセス権がありません」 | `ADMIN_EMAILS` にログインしたメールがない／`ACCESS_AUD` か `ACCESS_TEAM_DOMAIN` の値違い |
| X のカードに画像が出ない | 投稿直後は X 側のキャッシュ。数分待つ／URL の末尾に `?1` を付けて試す |
| 「D1 の1日の上限を超えた」エラー | 無料枠は1日500万行の読み取り・10万行の書き込み。独自ドメインにしてキャッシュを効かせる（手順9） |
