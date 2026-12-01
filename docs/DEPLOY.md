# デプロイ手順（Cloudflare 無料枠・カード登録なし）

使うのは **Workers（サイト本体）・D1（データベース。絵もここに保存）・Turnstile（ボット対策）** だけです。
どれもクレジットカードの登録なしで使えます。

> Worker 名・workers.dev のサブドメインに「pokemon」「ポケモン」「1025」を入れないでください。

## 0. 準備

- Cloudflare アカウント（無料）：https://dash.cloudflare.com/sign-up
- Node.js 22 以上、git
- お題CSV を `data/pokemons.csv` に置く（歌詞順なので**コミットしない**。`.gitignore` 済み）

```bash
git clone https://github.com/suutukuru/poke_all_1025.git
cd poke_all_1025
git checkout claude/affectionate-pascal-nbaq8j
npm install
node scripts/seed-pokemons.mjs data/pokemons.csv   # 「1025匹を検証しました」でOK
```

## 1. ログイン

```bash
npx wrangler login       # ブラウザで Allow
```

（APIトークンでやる場合は `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を環境変数に入れる。
トークンの権限：Account / Workers Scripts / Edit、Account / D1 / Edit、Account / Turnstile / Edit、Account / Account Settings / Read、User / User Details / Read、User / Memberships / Read）

## 2. データベースを作る

```bash
npx wrangler d1 create uroboe-relay
```

出てきた `database_id` を `wrangler.jsonc` の `database_id` に貼る。

```bash
npm run db:migrate:remote     # テーブルを作る（y で確定）
npm run db:seed:remote        # お題1025匹を入れる
```

## 3. 最初のデプロイ

`wrangler.jsonc` の `CONTACT_EMAIL` に連絡先メールを入れてから：

```bash
npm run deploy
```

`https://uroboe-relay.<あなたのサブドメイン>.workers.dev` が表示されれば成功。

## 4. 秘密の値を登録

```bash
openssl rand -base64 48 | npx wrangler secret put TOKEN_PEPPER     # 匿名トークン用。一度決めたら変えない
openssl rand -base64 24 | tee /dev/stderr | npx wrangler secret put ADMIN_PASSWORD   # 管理画面のパスワード（表示された値を控える。20文字以上）
```

## 5. Turnstile（ボット対策）

1. ダッシュボード → **Turnstile** → **Add widget**
2. Hostname：`uroboe-relay.<サブドメイン>.workers.dev`、Mode：Managed
3. **Site Key** → `wrangler.jsonc` の `TURNSTILE_SITE_KEY`
4. **Secret Key** → `npx wrangler secret put TURNSTILE_SECRET_KEY`
5. `npm run deploy`

## 6. 確認

- ホームに「0 / 1025 匹」
- ピカチュウから描いて投稿 → 共有リンクを別ブラウザで開く → 「描く」で次のお題がカイリュー
- `/admin` でパスワードを入れると管理画面に入れる

## 緊急停止

ダッシュボード → Workers & Pages → `uroboe-relay` → Settings → Variables → `MAINTENANCE_MODE` を `true` → Deploy。
あわせて `wrangler.jsonc` も `true` にしておく（次のデプロイで戻らないように）。

## 更新するとき

```bash
git pull && npm install
npm run db:migrate:remote
npm run deploy
```

## 容量の目安と注意

- 絵1枚あたり約70KB（絵＋共有カード画像）。D1 無料枠は1DB 500MB なので**約7,000枚**まで。増えてきたら R2 への移行（`wrangler.jsonc` の `r2_buckets` を有効化。こちらはカード登録が必要）を検討。
- D1 には「Time Travel」（直近7日間の任意の時点に戻せる）が無料で付いているので、バックアップはそれに頼る：
  `npx wrangler d1 time-travel restore uroboe-relay --timestamp=2026-12-01T00:00:00Z`
- workers.dev ではエッジキャッシュが効かないため、無料枠（1日10万リクエスト）を超えるほど人が来たら独自ドメインの導入を検討。
