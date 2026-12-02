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
   - ブランチ：`claude/affectionate-pascal-nbaq8j`（最初から選ばれていればそのまま）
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
| 通報で非表示になる件数 | テキスト `REPORT_HIDE_THRESHOLD`（既定3） |
| 迷子のバトンになるまでの時間 | テキスト `BATON_HOURS`（既定48） |
| 投稿0件のポケモンから好きに始められるようにする | テキスト `ALLOW_EMPTY_START` = `true`（既定はオフ。1匹目のピカチュウからのみ） |
| 広告の配置を確認（実際の広告は出さない） | テキスト `ADS_PREVIEW` = `true`（各広告枠に場所の名前入りの目印が出る） |
| 広告 | テキスト `ADS_ENABLED`=`true`、`ADSENSE_CLIENT`、`ADSENSE_SLOT` |

変数を変えたあとは、その画面の **デプロイ** を押すと反映されます。

## 更新

GitHub のブランチにプッシュすると、自動でもう一度公開されます。

## 容量の目安

- 絵1枚あたり約70KB。データベースの無料枠（500MB）で**約7,000枚**まで。
- データベースは直近7日間の任意の時点に戻せます（D1 Time Travel）。

---

## コマンドで公開したい場合（上級者向け）

```bash
npm install
npx wrangler login
npx wrangler deploy                       # データベースは自動作成
npx wrangler secret put ADMIN_PASSWORD
```

お題は管理画面から入れるか、`node scripts/seed-pokemons.mjs data/pokemons.csv && npx wrangler d1 execute DB --remote --file=.seed/pokemons.sql`。
