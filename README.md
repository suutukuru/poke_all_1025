# うろ覚えリレー（仮称）

ポケモンの名前だけを見てうろ覚えで描き、共有リンクで次の人へお題をつなぐ参加型お絵描きリレー（非公式ファンサイト）。
要件定義 第2版の MVP（開発の順番 1〜9）を実装しています。

- フロント：React + Vite + TypeScript（スマホ優先）
- API：Cloudflare Workers + Hono
- DB・画像：Cloudflare D1（カード登録不要。R2 にも切り替え可） / ボット対策：Turnstile / 管理画面：パスワード（Cloudflare Access も可）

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
  adapters/storage.ts  画像ストレージアダプター（D1 保存／R2 保存）
  services/relay.ts    お題の検証・投稿作成・一覧・モデレーション
  routes/api.ts        公開API
  routes/admin.ts      管理API（パスワード、または Access JWT + ADMIN_EMAILS）
  routes/pages.ts      HTML 配信（OGPメタ・公開設定の差し込み）、画像配信
  lib/                 ID生成、画像検証、NGワード、Turnstile、Access
src/client/            React アプリ（pages/ components/ drawing/）
test/                  サーバー側ロジックのテスト（Node 組み込み SQLite で D1 と同じSQLを実行）
```

## ローカル開発

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:seed:sample          # 開発用サンプル5匹（order はダミー）。テーブルは Worker が自動で作る
npm run preview                 # フロントをビルドして wrangler dev（http://localhost:8787）
```

- フロントを HMR で触るときは `npx wrangler dev` を立てたまま別ターミナルで `npm run dev`（/api と /img は :8787 にプロキシ）。
- 管理画面 `/admin` は `ENVIRONMENT=development` のときだけログインなしで入れます。
- テスト：`npm test`（42件）、型チェック：`npm run typecheck`

## 本番の準備

[docs/DEPLOY.md](docs/DEPLOY.md) を参照（Cloudflare の GitHub 連携で、画面操作だけ・カード登録なし）。

- テーブルは Worker が起動時に自動で作る（`migrations/*.sql` を `npm run gen:schema` で埋め込み。build 時に自動実行）
- お題CSVは管理画面 `/admin` からアップロード（歌詞順のデータを公開リポジトリに置かないため）
- `TOKEN_PEPPER` は未設定なら初回に自動生成してDBに保存

## 要件定義からの変更・判断した点

- **OGP画像はブラウザで生成**：Workers 無料枠の CPU 10ms では satori + resvg-wasm のラスタライズが収まらないため、投稿時にブラウザの canvas で 1200×630 JPEG を作り、サーバーで形式・寸法・サイズを検証して保存しています（公式素材・公式フォントは不使用）。サーバー生成に切り替える場合も保存先キー（`o/{id}.jpg`）は同じです。
- **画像は D1 に保存**（R2 はカード登録が必要なため）。共有カード画像は容量節約のため JPEG。`wrangler.jsonc` で R2 を有効にすると自動で R2 保存に切り替わります。
- **管理画面はパスワード（`ADMIN_PASSWORD`）でも入れる**（Cloudflare Access はカード登録が必要なことがあるため）。
- **バックアップは D1 の Time Travel（7日間）**。
- 非表示にした画像は公開の配信から外す（D1 では `is_private`、R2 使用時は非公開バケットへ退避）。
- **集計テーブル `pokemon_stats` と `rate_limits`、`ng_words` を追加**：進捗・空きお題・一覧を D1 の読み取り少なめで出すため。
- **`child_count` は visible な子の数**：子が非表示になると親が再び迷子のバトンに戻ります。
- **時間制限なし**（60秒タイマーは廃止）。描きかけは自動で下書き保存され、再読み込みしても続きから描ける。
- **「〜代目」表記はやめ、ポケモン名で表示**。カードやページには、どのテーマ（いまは「オールスターズ1025」）のリレーかを表示（将来のモード追加に備えて `THEMES` で管理）。
- **つながりを順に見られる**：詳細ページに最初の絵からのつながりを横並びで表示し、`/s/{id}/chain` で最初から縦に順に見られる（枝分かれは、いちばん先まで続く枝をたどる）。
- **描いた絵の大きさ調整**：「大きさ」ボタンで描いたもの全体を縮小・拡大・移動して、描くスペースを作れる。
- **色は四角いパレットから選び、実際に使った色は「使った色」に履歴として残る**。
- **お絵描きツールを強化**：太さスライダー（1〜80）、濃さ、筆圧、手ぶれ補正、24色パレット＋自由な色選択＋最近使った色、塗りつぶし、スポイト、2本指／ホイールでの拡大縮小・移動、やり直し、ペン専用モード（指は移動に使う）、PCのショートカット。内部は1024×1024で描き、投稿時に512×512に縮小。
- 投稿画像は WebP／PNG／JPEG（Safari で PNG が大きすぎるとき）を受け付ける。
- **連続投稿は制限しない**：投稿のレート制限はなし、連続チャレンジも上限なし（最後のポケモンまで続けられる）。ボット対策は Turnstile のみ。通報の連打だけは匿名トークンごとに10分30件まで。
- **新しいリレーは1匹目（ピカチュウ）からのみ**。「投稿0件のポケモンから始める（空きお題）」は実装済みだが既定で非表示（`ALLOW_EMPTY_START=true` で有効）。
- 開始投稿用のURL `/p/{dex}/draw`、一覧ページ `/batons` `/recent` を追加。
- 白紙の絵は投稿できません。投稿後の本人削除は未実装（未決定事項のため。規約では窓口経由と記載）。
- 投稿者の削除や投稿詳細は `hidden` / `deleted` ともソフト削除（管理画面から復元可）。

## まだやっていないこと（公開後のフェーズ）

リアクション（テーブルのみ作成済み）、マイページ（自分の投稿はブラウザに記録済み）、ツリー表示、今日のお題、画像の自動判定。
