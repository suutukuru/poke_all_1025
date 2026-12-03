# 公開手順（画面操作だけ・カード登録なし）

Cloudflare の「GitHub 連携」で公開します。コマンド入力は不要です。
データベースは初回の公開時に自動で作られ、テーブルもサイトが自動で作ります。

> 名前（Worker 名・サブドメイン）に「pokemon」「ポケモン」「1025」を入れないでください。

## 1. Cloudflare に登録

https://dash.cloudflare.com/sign-up でメールアドレスとパスワードを入れて登録 → 届いたメールのリンクを押す。
（プランを聞かれたら Free。カード登録は不要）

## 2. GitHub のリポジトリから公開する

1. https://dash.cloudflare.com を開く
2. 左のメニューから **Workers & Pages**（「コンピューティング」の中にあることもあります）
3. **作成（Create）** → **Workers** タブの **リポジトリをインポート（Import a repository）**
4. **GitHub に接続（Connect GitHub）** → GitHub の画面で、`poke_all_1025` へのアクセスを許可
5. リポジトリ一覧から **poke_all_1025** を選ぶ
6. 設定画面：
   - **プロジェクト名 / Worker 名**：`uroboe-relay`（これと同じにしないと失敗します）
   - **ビルドコマンド**：空欄のまま
   - **デプロイコマンド**：`npx wrangler deploy`（最初から入っていればそのまま）
   - ブランチ：`main`
7. **作成して公開（Create and deploy）** を押す → 2〜3分待つ
8. 完了すると `https://uroboe-relay.〇〇.workers.dev` のようなURLが表示される

この時点でサイトは開けますが、お題がまだ入っていないので「準備中です」と表示されます。

## 3. 管理パスワードを決める

1. Workers & Pages → **uroboe-relay** → **設定（Settings）** → **変数とシークレット（Variables and Secrets）**
2. **追加（Add）**
   - 種類（Type）：**シークレット（Secret）**
   - 変数名：`ADMIN_PASSWORD`
   - 値：自分で決めたパスワード（**16文字以上**。英数字をまぜて長めに。どこかに控えておく）
3. **デプロイ（Deploy）** を押す

（任意）同じ画面で、種類「テキスト」・変数名 `CONTACT_EMAIL`・値に連絡先メールを入れると、規約ページの問い合わせ先に表示されます。

## 4. お題を入れる

1. `https://uroboe-relay.〇〇.workers.dev/admin` を開く
2. 3で決めたパスワードを入れて **ログイン**
3. 「お題データ」の **CSVファイルを選んで読み込む** → `pokemons.csv` を選ぶ
4. 「お題データを読み込みました（1025匹）」と出れば完了

## 5. 遊ぶ

トップページを開くと「0 / 1025 匹」と出て、ピカチュウから始められます。

---

## あとから追加できるもの（任意）

| やりたいこと | やり方（3と同じ画面で追加） |
| --- | --- |
| サイトを緊急停止 | テキスト `MAINTENANCE_MODE` = `true`（戻すときは `false`） |
| ボット対策（Turnstile） | ダッシュボード → Turnstile → ウィジェット追加（ホスト名はサイトのURL）→ テキスト `TURNSTILE_SITE_KEY`、シークレット `TURNSTILE_SECRET_KEY` |
| 通報で自動非表示にする条件 | 通報が `REPORT_HIDE_THRESHOLD` 件以上（既定3）**かつ** 通報の割合（通報数 ÷ 閲覧数）が `REPORT_HIDE_RATE` 以上（既定0.05＝5%）。閲覧が `REPORT_MIN_VIEWS` 回（既定20）未満のうちは20回として計算 |
| 広告を出す絵のページの条件 | 通報がなければ出す。通報がついたら一旦止め、投稿から `ADS_MIN_AGE_HOURS` 時間（既定24）たち、かつ通報の割合が `ADS_REPORT_RATE` 未満（既定0.01＝1%）になったら再び出す |
| 迷子のバトンになるまでの時間 | テキスト `BATON_HOURS`（既定48） |
| 投稿0件のポケモンから好きに始められるようにする | テキスト `ALLOW_EMPTY_START` = `true`（既定はオフ。1匹目のピカチュウからのみ） |
| 広告の配置を確認（実際の広告は出さない） | テキスト `ADS_PREVIEW` = `true`（各広告枠に場所の名前入りの目印が出る） |
| 広告 | テキスト `ADS_ENABLED`=`true`、`ADSENSE_CLIENT`、`ADSENSE_SLOT` |
| 広告枠ごとに広告ユニットを分ける（どの位置が稼いでいるか見る） | テキスト `ADSENSE_SLOTS` = `home=123,detail=456,…`（下の「広告枠のキー」。書かなかった枠は `ADSENSE_SLOT` を使う） |
| アクセス解析 | テキスト `WEB_ANALYTICS_TOKEN`（下の「アクセス解析」） |
| 通報・自動非表示を Discord / Slack に知らせる | シークレット `NOTIFY_WEBHOOK_URL`（下の「通報の通知」） |
| 独自ドメインを正規のURLにする | テキスト `SITE_ORIGIN` = `https://（独自ドメイン）`（下の「独自ドメイン」を参照） |
| ads.txt を自分で書く | テキスト `ADS_TXT`（改行は `\n`。未設定なら `ADSENSE_CLIENT` から自動で作る） |
| データベース容量の上限（管理画面の表示用） | テキスト `DB_LIMIT_MB`（既定500。Workers Paid にしたら `10000`） |

変数を変えたあとは、その画面の **デプロイ** を押すと反映されます。

通報の割合の目安（既定値の場合）：閲覧60回までの絵は通報3件で非表示、閲覧200回の絵は10件、閲覧1,000回の絵は50件で非表示になります。
広告は通報のない絵のページには出ます。通報がついた絵は一旦止め、投稿から24時間たって、閲覧100回あたり通報1件未満なら再び出します（お絵描きは、描いている最中には出さず「できた！」のあとの投稿確認画面にだけ出します）。

## 更新

GitHub の `main` ブランチにプッシュすると、自動でもう一度公開されます。

以前 `claude/affectionate-pascal-nbaq8j` から公開していた場合は、Workers & Pages → **uroboe-relay** → **設定** → **ビルド（Build）** → **ブランチの制御（Branch control）** で、本番ブランチを `main` に変更してください。

## 容量の目安

- 絵1枚あたり約70KB。データベースの無料枠（500MB）で**約7,000枚**まで。
- 使っている量と「あと約何件」は管理画面 `/admin` の「保存容量」に出ます。70%を超えると赤くなります。
- データベースは直近7日間の任意の時点に戻せます（D1 Time Travel）。

### 容量・アクセス数が足りなくなったら

無料プランの上限は、**データベース500MB**と **Worker のリクエスト 10万回/日**です。
画像（`/img/…`）も Worker を通るので、一覧ページを1回開くと20回以上のリクエストになります（1日数千PVで上限に届きます）。

おすすめの順番：

1. **Workers Paid（月5ドル）にする**：ダッシュボード → Workers & Pages → プランを変更。
   データベースの上限が10GB（約14万枚）、リクエストは月1,000万回まで含まれます。
   変更後、変数 `DB_LIMIT_MB` = `10000` を追加して **デプロイ**。
2. **画像を R2 に移し、Worker を通さずに配信する**（さらに伸びてきたら）：
   1. ダッシュボード → R2 → バケットを2つ作る：`uroboe-relay-images`（公開用）と `uroboe-relay-private`（非表示にした画像の退避用。公開しない）
   2. 公開用バケット → 設定 → **カスタムドメイン** に `img.（独自ドメイン）` を接続
   3. `wrangler.jsonc` の `r2_buckets` のコメントを外し、変数 `IMAGE_BASE_URL` = `https://img.（独自ドメイン）` を追加
   4. 既存の画像はデータベースに残るので、移行が必要なら相談してください（新しい絵から R2 に保存されます）

画像はブラウザに7日間覚えさせているので、同じ人がもう一度見ても転送は増えません（非表示にした画像がほかの人に見えなくなるまでは最大10分）。

## 広告枠のキー

| キー | 場所 |
| --- | --- |
| `home` | ホーム（さいしょからはじめる と 長く続いているリレー の間） |
| `detail` | 絵の詳細（伸びた枝とシェアの間） |
| `chain` | 一本道（大きく見る）の一番下 |
| `done` | 投稿完了画面の一番下 |
| `pokemon` | ポケモン別の一覧の下 |
| `list` | 最近の投稿・迷子のリレーの一番下 |
| `draw_top` | お絵描き画面の一番上（320×50 の固定サイズ） |
| `draw_confirm` | お絵描きの投稿確認画面の下 |

AdSense で「ディスプレイ広告」の広告ユニットを枠の数だけ作り、それぞれのID（`data-ad-slot` の数字）を `ADSENSE_SLOTS` に並べます。`ADS_PREVIEW` = `true` にすると、各枠にキーが表示されます。

## アクセス解析

1. ダッシュボード → **Analytics & Logs** → **Web Analytics** → **サイトを追加** → 独自ドメイン（まだなら workers.dev のURL）を入力
2. 表示されたスクリプトの中の `token` の値をコピー
3. テキスト変数 `WEB_ANALYTICS_TOKEN` に貼り付けて **デプロイ**

Cookie を使わない解析なので、同意画面は不要です。

## 通報の通知

通報があったとき・自動で非表示にしたときに、Discord か Slack にメッセージが届きます。

- Discord：通知したいチャンネルの **設定** → **連携サービス** → **ウェブフック** → **新しいウェブフック** → **URLをコピー**
- Slack：Incoming Webhooks アプリを追加して Webhook URL をコピー

シークレット `NOTIFY_WEBHOOK_URL` に貼り付けて **デプロイ**。

## 独自ドメイン（広告・検索のために推奨）

AdSense の審査には、自分で持っているドメインが必要です（`workers.dev` のままでは通りにくい）。

1. ドメインを取得（Cloudflare Registrar なら Cloudflare 上で完結。名前に「pokemon」「ポケモン」は入れない）
2. Workers & Pages → **uroboe-relay** → 設定 → **ドメインとルート** → **カスタムドメインを追加**
3. 変数 `SITE_ORIGIN` = `https://（独自ドメイン）` を追加して **デプロイ**
   → 正規のURL（canonical）・サイトマップ・共有リンクがそのドメインになり、`workers.dev` で開いたページは自動で独自ドメインへ転送されます
4. Turnstile を使っている場合は、ウィジェットのホスト名に独自ドメインを追加
5. （任意）**Email Routing**（無料）で `contact@（独自ドメイン）` を自分のメールに転送し、`CONTACT_EMAIL` に設定する

## 検索エンジンへの登録

`/robots.txt` と `/sitemap.xml` はサイトが自動で作ります（絵が1枚以上あるポケモンのページと、公開中の絵のページを載せる）。

1. https://search.google.com/search-console でプロパティを追加（独自ドメイン）
2. 「サイトマップ」に `sitemap.xml` を送信

## 広告（AdSense）の始め方

1. 独自ドメインと `SITE_ORIGIN` を設定しておく
2. https://adsense.google.com でサイトを追加し、審査を申請
   - 審査用のコードは不要です。変数 `ADSENSE_CLIENT` = `ca-pub-（数字）` を入れてデプロイすれば、`/ads.txt` が自動で公開されます
3. 欧州・英国からのアクセスを見込む場合は、AdSense の「プライバシーとメッセージ」で同意メッセージ（GDPR）を作成
4. 審査に通ったら `ADS_ENABLED` = `true`、広告ユニットのIDを `ADSENSE_SLOT` に入れてデプロイ

---

## コマンドで公開したい場合（上級者向け）

```bash
npm install
npx wrangler login
npx wrangler deploy                       # データベースは自動作成
npx wrangler secret put ADMIN_PASSWORD
```

お題は管理画面から入れるか、`node scripts/seed-pokemons.mjs data/pokemons.csv && npx wrangler d1 execute DB --remote --file=.seed/pokemons.sql`。
