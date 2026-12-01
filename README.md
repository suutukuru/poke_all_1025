# うろ覚えリレー（仮称）

ポケモンの名前だけを見て60秒・うろ覚えで描き、共有リンクで次の人へお題をつなぐ参加型お絵描きリレー（非公式ファンサイト）。
要件定義 第2版の MVP（開発の順番 1〜9）を実装しています。

- フロント：React + Vite + TypeScript（スマホ優先）
- API：Cloudflare Workers + Hono
- DB：Cloudflare D1 / 画像：Cloudflare R2 / ボット対策：Turnstile / 管理画面：Cloudflare Access

## ディレクトリ構成

```
migrations/            D1 マイグレーション
data/                  pokemons のCSV（本番用 pokemons.csv は運営者が用意。git管理外）
scripts/seed-pokemons.mjs  CSV を検証して D1 投入用SQLを作る
src/shared/            クライアント・サーバー共通の型と定数
src/worker/
  index.ts             Worker エントリ（Cloudflare 依存の組み立てはここだけ）
  app.ts               Hono アプリ（メンテナンスモード・エラー処理）
  adapters/db.ts       DB アダプター（D1 依存はここに閉じ込め）
  adapters/storage.ts  画像ストレージアダプター（R2 依存はここに閉じ込め）
  services/relay.ts    お題の検証・投稿作成・一覧・モデレーション
  routes/api.ts        公開API
  routes/admin.ts      管理API（Access JWT 検証 + ADMIN_EMAILS）
  routes/pages.ts      HTML 配信（OGPメタ・公開設定の差し込み）、画像配信
  lib/                 ID生成、画像検証、NGワード、Turnstile、Access
src/client/            React アプリ（pages/ components/ drawing/）
test/                  サーバー側ロジックのテスト（Node 組み込み SQLite で D1 と同じSQLを実行）
```

## ローカル開発

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run db:seed:sample          # 開発用サンプル5匹（order はダミー）
npm run preview                 # フロントをビルドして wrangler dev（http://localhost:8787）
```

- フロントを HMR で触るときは `npx wrangler dev` を立てたまま別ターミナルで `npm run dev`（/api と /img は :8787 にプロキシ）。
- 管理画面 `/admin` は `ENVIRONMENT=development` のときだけログインなしで入れます。
- テスト：`npm test`（42件）、型チェック：`npm run typecheck`

## 本番の準備

**詳しい手順（画面の操作まで）は [docs/DEPLOY.md](docs/DEPLOY.md)。** 以下は要点だけ。

```bash
npx wrangler d1 create uroboe-relay                 # 出力された database_id を wrangler.jsonc に
npx wrangler r2 bucket create uroboe-relay-images   # 公開してよい画像だけ
npx wrangler r2 bucket create uroboe-relay-private  # 非表示画像の退避先・バックアップ（公開しない）
npx wrangler secret put TOKEN_PEPPER                # 長いランダム文字列
npx wrangler secret put TURNSTILE_SECRET_KEY
npm run db:migrate:remote
npm run db:seed:remote                              # data/pokemons.csv を投入
npm run deploy
```

`wrangler.jsonc` の `vars` で設定するもの：

| 変数 | 内容 |
| --- | --- |
| `MAINTENANCE_MODE` | `true` で全ページ・API・画像を 503 のメンテナンス表示に |
| `TURNSTILE_SITE_KEY` | Turnstile のサイトキー |
| `ADS_ENABLED` / `ADSENSE_CLIENT` / `ADSENSE_SLOT` | 広告（初期は OFF） |
| `ADMIN_EMAILS` | 管理者メール（カンマ区切り） |
| `ACCESS_TEAM_DOMAIN` / `ACCESS_AUD` | Cloudflare Access のチームドメインと Application AUD。設定時はアプリ側でも JWT を検証 |
| `REPORT_HIDE_THRESHOLD` | 自動非表示になる通報数（既定3） |
| `BATON_HOURS` | 迷子のバトンになるまでの時間（既定48） |
| `IMAGE_BASE_URL` | R2 公開ドメインから画像を直接配信する場合のURL（未設定なら Worker の `/img/` 経由） |
| `CONTACT_EMAIL` | 権利者・削除依頼の連絡先 |

Cloudflare Access では `/admin` と `/api/admin/*` の両方を保護してください。
D1 のバックアップは `.github/workflows/backup.yml`（週1回、`BACKUP_ENABLED` 変数と API トークンの Secrets が必要）。

## 要件定義からの変更・判断した点

- **OGP画像はブラウザで生成**：Workers 無料枠の CPU 10ms では satori + resvg-wasm のラスタライズが収まらないため、投稿時にブラウザの canvas で 1200×630 PNG を作り、サーバーで形式・寸法・サイズを検証して R2 に保存しています（公式素材・公式フォントは不使用）。サーバー生成に切り替える場合も保存先キー（`o/{id}.png`）は同じです。
- **バックアップは GitHub Actions から `wrangler d1 export`**：同じく CPU 制限のため Cron Trigger ではなく Actions で実行。Cron Trigger はレート制限テーブルの掃除に使用。
- **非公開バケットを追加**：非表示にした画像を同じバケットの別パスに置くと公開ドメイン経由で見えてしまうため、退避先を別バケットに。
- **集計テーブル `pokemon_stats` と `rate_limits`、`ng_words` を追加**：進捗・空きお題・一覧を D1 の読み取り少なめで出すため。
- **`child_count` は visible な子の数**：子が非表示になると親が再び迷子のバトンに戻ります。
- **連続投稿は制限しない**：投稿のレート制限はなし、連続チャレンジも上限なし（最後のポケモンまで続けられる）。ボット対策は Turnstile のみ。通報の連打だけは匿名トークンごとに10分30件まで。
- 開始投稿用のURL `/p/{dex}/draw`、一覧ページ `/batons` `/recent` を追加。
- 白紙の絵は投稿できません。投稿後の本人削除は未実装（未決定事項のため。規約では窓口経由と記載）。
- 投稿者の削除や投稿詳細は `hidden` / `deleted` ともソフト削除（管理画面から復元可）。

## まだやっていないこと（公開後のフェーズ）

リアクション（テーブルのみ作成済み）、マイページ（自分の投稿はブラウザに記録済み）、ツリー表示、今日のお題、画像の自動判定。
