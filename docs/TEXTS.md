# 画面の文言一覧

<!-- このファイルは scripts/gen-texts.mjs が作る。直接は編集しない（文言は src/shared/i18n/ja.ts を直して npm run gen:texts） -->

サイトに出る文言 427 件。文言を直すときは `src/shared/i18n/ja.ts` の右側だけを書きかえる。

- `{name}` のような部分には、表示するときに値（ポケモンの名前など）が入る。消したり名前を変えたりしない
- `<b>…</b>` は太字、`<link>…</link>` `<terms>…</terms>` などはリンクになる部分。タグの名前は変えない
- 利用規約・プライバシーポリシー（言語ごとに別の文書にする予定）と管理画面は、まだ辞書に入れていない
- 「使っている場所」はファイル名。テーマ（モード）の名前と説明は src/shared/themes.ts、ポケモンの名前はデータベース

## 目次

- [共通](#共通)（13）
- [いいね](#いいね)（3）
- [ポケモンへのリンク](#ポケモンへのリンク)（2）
- [自分の絵の削除](#自分の絵の削除)（4）
- [広告](#広告)（4）
- [ヘッダー・フッター](#ヘッダーフッター)（10）
- [共有](#共有)（11）
- [通報](#通報)（13）
- [穴埋め](#穴埋め)（9）
- [ポケモンを選ぶ（自由モード）](#ポケモンを選ぶ自由モード)（4）
- [モードを選ぶ](#モードを選ぶ)（7）
- [注目のリレー（ホーム上部）](#注目のリレーホーム上部)（7）
- [続きのお知らせ](#続きのお知らせ)（6）
- [ボット対策](#ボット対策)（1）
- [つながりを画像にする](#つながりを画像にする)（22）
- [画像の書き出し（共有カード）](#画像の書き出し共有カード)（7）
- [お絵描きキャンバス](#お絵描きキャンバス)（43）
- [サイト全体](#サイト全体)（4）
- [お絵描き画面](#お絵描き画面)（22）
- [ホーム](#ホーム)（19）
- [投稿できました](#投稿できました)（22）
- [リレーのつながり（大きく見る）](#リレーのつながり大きく見る)（15）
- [絵の詳細](#絵の詳細)（12）
- [ポケモン別](#ポケモン別)（7）
- [ずかん](#ずかん)（9）
- [一覧（迷子のリレー・最近の投稿）](#一覧迷子のリレー最近の投稿)（3）
- [遊び方](#遊び方)（29）
- [よくある質問](#よくある質問)（28）
- [配信者・動画投稿者の方へ](#配信者動画投稿者の方へ)（22）
- [エラーメッセージ（サーバー）](#エラーメッセージサーバー)（47）
- [検索・SNSの表示（タイトルと説明文）](#検索snsの表示タイトルと説明文)（22）

## 共通

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `common.loading` | 読み込み中… | Status, SubmissionGrid, DetailPage |
| `common.home` | ホームへ | Status, DonePage |
| `common.loadMore` | もっと見る | SubmissionGrid, HomePage |
| `common.empty` | まだありません | SubmissionGrid |
| `common.anonymous` | 名無しのトレーナー | ChainPage, DetailPage, DrawPage |
| `common.close` | 閉じる | ChainImageButton, ModeModal, DrawCanvas |
| `common.fromMemory` | うろ覚え | MemoryTag |
| `common.fromMemoryTitle` | お手本を見ずに、うろ覚えで描いた絵 | MemoryTag |
| `common.drawingAlt` | {name}の絵 | FeaturedRelays, HoleCard, Strip, SubmissionGrid, ChainPage, DetailPage |
| `common.themeTitle` | テーマ：{name} | SubmissionGrid |
| `common.network` | 通信に失敗しました | hooks |
| `common.loadFailed` | 読み込みに失敗しました | hooks |
| `common.httpError` | 通信エラー（{status}） | api |

## いいね

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `like.label` | いいね | LikeButton |
| `like.aria` | いいね（{n}） | LikeButton |
| `like.ariaOn` | いいね済み（{n}） | LikeButton |

## ポケモンへのリンク

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `links.zukan` | 公式ポケモンずかんで「{name}」を見る ↗ | PokemonLinks |
| `links.song` | ♪ YouTubeで聴く（「{name}」のところから）↗ | PokemonLinks |

## 自分の絵の削除

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `deleteOwn.confirm` | この絵を削除しますか？<br>削除すると、この絵は誰からも見えなくなります（リレーのつながりでは「非表示」と表示されます）。 | DeleteOwnButton |
| `deleteOwn.done` | 削除しました | DeleteOwnButton |
| `deleteOwn.failed` | 削除できませんでした | DeleteOwnButton |
| `deleteOwn.button` | 🗑 自分の絵を削除する | DeleteOwnButton |

## 広告

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `ad.label` | 広告 | AdSlot |
| `ad.previewLabel` | 広告枠 | AdSlot |
| `ad.previewKey` | キー：{key} | AdSlot |
| `ad.previewOff` | （このページでは出しません：通報がついている絵） | AdSlot |

## ヘッダー・フッター

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `nav.home` | ホーム | Layout |
| `nav.dex` | ずかん | Layout, DexPage |
| `nav.batons` | 迷子のリレー | Layout, ListPage |
| `footer.about` | 遊び方・運営者 | Layout |
| `footer.faq` | よくある質問 | Layout |
| `footer.terms` | 利用規約 | Layout, GuidePages |
| `footer.privacy` | プライバシーポリシー | Layout, GuidePages |
| `footer.contact` | お問い合わせ・削除依頼 | Layout |
| `footer.note` | サイト上の絵はすべて参加者の手描きです。公式の画像・ロゴは使用していません。 | Layout |
| `footer.streamers` | 配信者の方へ | Layout |

## 共有

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `share.textNext` | 「{name}」の絵！次は「{next}」を描いてつなごう👇 | ShareMenu |
| `share.textFree` | 「{name}」の絵！次は何でもOK、好きなポケモンを描いてつなごう👇 | ShareMenu |
| `share.textGoal` | 「{name}」の絵！このリレーはゴールまでつながりました | ShareMenu |
| `share.button` | 共有 | ShareMenu |
| `share.x` | 𝕏 でシェア | ShareMenu |
| `share.xRelay` | 𝕏 でつなぐ | ShareButtons |
| `share.line` | LINE で送る | ShareButtons, ShareMenu |
| `share.copy` | リンクをコピー | ShareButtons, ShareMenu |
| `share.copied` | コピーしました！ | ShareButtons, ShareMenu |
| `share.other` | ほかのアプリ… | ShareButtons, ShareMenu |
| `share.linkLabel` | 共有リンク | ShareButtons |

## 通報

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `report.open` | 🚩 この投稿を通報する | ReportButton |
| `report.dialog` | 通報 | ReportButton |
| `report.done` | 通報を受け付けました。ご協力ありがとうございます。 | ReportButton |
| `report.title` | 通報の理由を選んでください | ReportButton |
| `report.send` | 通報する | ReportButton |
| `report.cancel` | やめる | ReportButton |
| `report.failed` | 送信に失敗しました | ReportButton |
| `report.reason.sexual` | 性的な表現 | constants |
| `report.reason.violent` | 暴力的・グロテスクな表現 | constants |
| `report.reason.official` | 公式画像の写し・トレース | constants |
| `report.reason.personal` | 個人情報 | constants |
| `report.reason.spam` | 広告・スパム | constants |
| `report.reason.other` | その他 | constants |

## 穴埋め

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `hole.rowLabel` | {name}が抜けているリレー | HoleCard |
| `hole.start` | スタート | HoleCard |
| `hole.fillTitle` | {name}を描いて埋める | HoleCard, Strip |
| `hole.missing` | #{depth}「<b>{name}</b>」が抜けています | HoleCard |
| `hole.fillButton` | 「{name}」を描いて埋める | HoleCard |
| `hole.pinch` | 代打 | HoleCard |
| `hole.pinchTitle` | 見られなくなった絵の代わりに描かれた絵 | HoleCard |
| `hole.stripFill` | ？ 埋める | Strip |
| `hole.stripHidden` | 非表示 | Strip |

## ポケモンを選ぶ（自由モード）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `picker.change` | 変更 | PokemonPicker |
| `picker.placeholder` | 描くポケモンの名前を入力 | PokemonPicker |
| `picker.label` | 描くポケモンの名前 | PokemonPicker |
| `picker.none` | 見つかりません | PokemonPicker |

## モードを選ぶ

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `mode.title` | モードを選ぶ | ModeModal |
| `mode.memory` | うろ覚えモード | ModeModal |
| `mode.memoryDesc` | 新しく始めるリレーを「お手本を見ずに描く」リレーにします。続きを描く人もうろ覚えで描きます | ModeModal |
| `mode.preparing` | 準備中 | ModeModal |
| `mode.free` | 自由 | ModeModal |
| `mode.count` | {n}匹 | ModeModal |
| `mode.regions` | 地方図鑑（その地方で初登場したポケモンを図鑑番号順に） | ModeModal |

## 注目のリレー（ホーム上部）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `featured.stats` | <b>{length}匹</b>つながっている・<b>{people}人</b>が参加 | FeaturedRelays |
| `featured.tip` | いまの先頭：#{depth} {name} | FeaturedRelays |
| `featured.next` | 次は「{name}」を描いてつなぐ → | FeaturedRelays |
| `featured.nextFree` | 次は何でもOK、描いてつなぐ → | FeaturedRelays |
| `featured.goal` | 🏁 ゴールまでつながりました | FeaturedRelays |
| `featured.longest` | いちばん伸びている | FeaturedRelays |
| `featured.mostPeople` | いちばん多くの人が参加 | FeaturedRelays |

## 続きのお知らせ

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `updates.title` | 🎉 あなたの絵に続きが描かれました（{n}件） | UpdatesBanner |
| `updates.close` | お知らせを閉じる | UpdatesBanner |
| `updates.item` | 「{parent}」の続きに「{latest}」 | UpdatesBanner |
| `updates.more` | （ほか{n}件） | UpdatesBanner |
| `updates.by` |  by {name} | UpdatesBanner |
| `updates.rest` | ほかにも {n}枚の絵に続きがあります | UpdatesBanner |

## ボット対策

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `turnstile.loadFailed` | Turnstile の読み込みに失敗しました | Turnstile |

## つながりを画像にする

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `chainImg.shareGoal` | {n}匹つながってゴール！ | ChainImageButton |
| `chainImg.shareOngoing` | {n}匹つながったリレー！ 続きを描いてつなごう | ChainImageButton |
| `chainImg.all` | 全部まとめて1枚（{n}匹） | ChainImageButton |
| `chainImg.make` | 画像を作る（{n}匹） | ChainImageButton |
| `chainImg.range` | {from}〜{to}匹目 | ChainImageButton |
| `chainImg.loading` | 絵を読み込み中… {done} / {total} | ChainImageButton |
| `chainImg.failed` | 画像を作れませんでした | ChainImageButton |
| `chainImg.failedMemory` | 画像を作れませんでした（端末のメモリが足りない可能性があります） | chainImage |
| `chainImg.title` | 画像にしてシェア | ChainImageButton |
| `chainImg.allNote` | 全部まとめた1枚は、絵が小さくなります。X には {n}匹ずつの画像が見やすいです（1回に4枚まで貼れます）。 | ChainImageButton |
| `chainImg.busy` | 作成中… | ChainImageButton |
| `chainImg.alt` | リレーのつながり（{label}）の画像 | ChainImageButton |
| `chainImg.tooBig` | 大きな画像なので、X には載らないことがあります（保存はできます）。 | ChainImageButton |
| `chainImg.share` | シェアする | ChainImageButton |
| `chainImg.save` | 保存する | ChainImageButton |
| `chainImg.postX` | X に投稿（画像は保存してから添付） | ChainImageButton |
| `chainImg.memoryTag` | ・うろ覚え | chainImage, export |
| `chainImg.rangeParen` | （{from}〜{to}匹目） | chainImage |
| `chainImg.headGoal` | {n}匹つながってゴール！ | chainImage |
| `chainImg.headOngoing` | {n}匹つながったリレー{range} | chainImage |
| `chainImg.footGoal` | みんなで1025匹つなごう | chainImage |
| `chainImg.footOngoing` | 続きを描いてつなごう！ | chainImage |

## 画像の書き出し（共有カード）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `export.tooLarge` | 絵のデータが大きすぎて保存できませんでした | export |
| `export.theme` | お題（{theme}）{memory} | export |
| `export.next` | 次は「{name}」！ | export |
| `export.nextFree` | 次は何でもOK！ | export |
| `export.goal` | ゴール！ | export |
| `export.footer` | みんなで1025匹つなごう | export |
| `export.failed` | 共有用画像を作れませんでした | export |

## お絵描きキャンバス

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `draw.resumed` | 前回の続きから描けます | DrawCanvas |
| `draw.tool.pen` | ペン | DrawCanvas |
| `draw.tool.eraser` | 消しゴム | DrawCanvas |
| `draw.tool.fill` | 塗る | DrawCanvas |
| `draw.tool.picker` | スポイト | DrawCanvas |
| `draw.tool.hand` | 移動 | DrawCanvas |
| `draw.undo` | 元に戻す | DrawCanvas |
| `draw.redo` | やり直し | DrawCanvas |
| `draw.zoomOut` | 縮小 | DrawCanvas |
| `draw.zoomIn` | 拡大 | DrawCanvas |
| `draw.fit` | 全体を表示 | DrawCanvas |
| `draw.clear` | 全消去 | DrawCanvas |
| `draw.settings` | 設定 | DrawCanvas |
| `draw.canvas` | お絵描きキャンバス | DrawCanvas |
| `draw.xformBanner` | 絵の大きさを調整中 | DrawCanvas |
| `draw.clearConfirm` | 全消去の確認 | DrawCanvas |
| `draw.clearQ` | 全部消しますか？ | DrawCanvas |
| `draw.clearHint` | 「戻す」で元に戻せます | DrawCanvas |
| `draw.cancel` | やめる | DrawCanvas |
| `draw.clearAll` | 全部消す | DrawCanvas |
| `draw.brushPanel` | 色と太さ | DrawCanvas |
| `draw.size` | 太さ {n} | DrawCanvas |
| `draw.opacity` | 濃さ {n}% | DrawCanvas |
| `draw.colors` | 色 | DrawCanvas |
| `draw.customColor` | 自由に色を選ぶ | DrawCanvas |
| `draw.stabilizer` | 手ぶれ補正 | DrawCanvas |
| `draw.stab0` | なし | DrawCanvas |
| `draw.stab1` | 弱 | DrawCanvas |
| `draw.stab2` | 中 | DrawCanvas |
| `draw.stab3` | 強 | DrawCanvas |
| `draw.pressure` | 筆圧（ペンのとき） | DrawCanvas |
| `draw.penOnly` | ペンだけで描く（指は移動・拡大に使う） | DrawCanvas |
| `draw.help` | 2本指で拡大・移動。PC：ホイールで拡大、スペース＋ドラッグで移動、Ctrl+Z で戻す、B/E/G/I/H で道具切り替え、[ ] で太さ | DrawCanvas |
| `draw.xformHelp` | 絵をドラッグで<b>移動</b>、2本指（PCはホイール）かスライダーで<b>大きさ</b>を変えられます。小さくすると描くスペースが空きます。 | DrawCanvas |
| `draw.xformScale` | 絵の大きさ {n}% | DrawCanvas |
| `draw.xformReset` | 元の大きさ | DrawCanvas |
| `draw.xformOk` | 決定 | DrawCanvas |
| `draw.tools` | 道具 | DrawCanvas |
| `draw.xformTitle` | 描いた絵の大きさ・位置を変える | DrawCanvas |
| `draw.xformTool` | 大きさ | DrawCanvas |
| `draw.brushTool` | 色・太さ | DrawCanvas |
| `draw.used` | 使った色 | DrawCanvas |
| `draw.usedColor` | 使った色 {c} | DrawCanvas |

## サイト全体

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `site.tagline` | みんなで1025匹つなぐお絵描きリレー | HomePage, pages |
| `site.description` | 「ポケモンオールスターズ1025」の順番で、1匹ずつ絵を描いて次の人にバトンをつなぐ、非公式ファンサイトのお絵描きリレー。目標は1025匹！ | pages |
| `site.disclaimer` | 本サイトはファンが運営する非公式サイトであり、株式会社ポケモン、任天堂、クリーチャーズ、ゲームフリークとは一切関係ありません。 | constants |
| `site.disclaimerShort` | ファンによる非公式サイトです（公式とは関係ありません） | constants |

## お絵描き画面

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `drawPage.title` | お絵描き | DrawPage |
| `drawPage.choosePokemon` | 描いたポケモンを選んでください | DrawPage |
| `drawPage.turnstileShown` | ボット対策の確認を表示しました。確認が終わったら、もう一度「投稿する」を押してください | DrawPage |
| `drawPage.postFailed` | 投稿に失敗しました | DrawPage |
| `drawPage.seeAll` | みんなの{name}を見る | DrawPage |
| `drawPage.fillPrefix` | 穴埋め・ | DrawPage |
| `drawPage.topic` | #{depth}（{theme}） | DrawPage |
| `drawPage.streak` | ・連続 {n}匹目 | DrawPage |
| `drawPage.memoryTitle` | うろ覚えリレー：お手本を見ずに描こう | DrawPage |
| `drawPage.normalTitle` | ふつうのリレー：資料を見て描いてもOK | DrawPage |
| `drawPage.memory` | うろ覚え：お手本を見ないで | DrawPage |
| `drawPage.normal` | ふつう：資料を見てもOK | DrawPage |
| `drawPage.done` | できた！ | DrawPage |
| `drawPage.previewAlt` | 描いた絵 | DrawPage |
| `drawPage.back` | ← もどって描き足す | DrawPage |
| `drawPage.blank` | 白紙のままでは投稿できません。 | DrawPage |
| `drawPage.drawn` | 描いたポケモン | DrawPage |
| `drawPage.nickname` | ニックネーム（任意） | DrawPage |
| `drawPage.agree` | 投稿すると<terms>利用規約</terms>に同意したものとみなします。ニックネームに個人情報を入力しないでください。 | DrawPage |
| `drawPage.posting` | 投稿中… | DrawPage |
| `drawPage.checking` | 確認中… | DrawPage |
| `drawPage.submit` | 投稿してバトンを渡す | DrawPage |

## ホーム

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `homePage.preparing` | 準備中です | HomePage |
| `homePage.preparingNote` | もうすぐ遊べるようになります。しばらくお待ちください。 | HomePage |
| `homePage.howto` | はじめての人は <link>遊び方</link> をチェック！ | HomePage |
| `homePage.continue` | つづきからはじめる | HomePage |
| `homePage.continueNote` | 絵を開いて、画面の下の「〇〇を描く」からつなげます。 | HomePage |
| `homePage.recent` | 最近の投稿 | HomePage, ListPage |
| `homePage.recentEmpty` | まだ投稿がありません。最初の1枚を描こう！ | HomePage |
| `homePage.holes` | 穴があいたリレー | HomePage, ListPage |
| `homePage.holesNote` | 途中の絵が見られなくなったリレーです。抜けたポケモンを描いて、つなぎ直そう。 | HomePage |
| `homePage.batons` | 迷子のリレー | HomePage |
| `homePage.batonsNote` | しばらく続きが描かれていないリレーです。誰でも続きを描けます。 | HomePage |
| `homePage.batonsEmpty` | 迷子のリレーはありません | HomePage, ListPage |
| `homePage.start` | さいしょからはじめる | HomePage |
| `homePage.mode` | モード：<b>{name}</b> | HomePage |
| `homePage.drawFirst` | 「{name}」を描く | HomePage |
| `homePage.drawFree` | 好きなポケモンを描く | HomePage |
| `homePage.changeMode` | モードを変える | HomePage |
| `homePage.longest` | 長く続いているリレー | HomePage |
| `homePage.longestLen` | {n}匹つながっています | HomePage |

## 投稿できました

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `donePage.title` | 投稿できました | DonePage |
| `donePage.textFilled` | 見られなくなっていた「{name}」を代わりに描いたよ！リレーがまたつながった👇 | DonePage |
| `donePage.textNext` | 「{name}」を描いたよ！次は「{next}」！続きを描いてつなごう👇 | DonePage |
| `donePage.textFree` | 「{name}」を描いたよ！次は何でもOK、好きなポケモンを描いてつなごう👇 | DonePage |
| `donePage.textGoal` | 「{name}」を描いたよ！ | DonePage |
| `donePage.heading` | 🎉 投稿できました！ | DonePage |
| `donePage.filled` | 抜けていたところに入って、リレーがまたつながりました！ | DonePage |
| `donePage.imgAlt` | 描いた{name} | DonePage |
| `donePage.shareFilled` | つながったリレーをシェア | DonePage |
| `donePage.shareNext` | バトンを次の人へ | DonePage |
| `donePage.noteFilled` | このリンクで、つながったリレーを見てもらえます。 | DonePage |
| `donePage.noteNext` | このリンクを開いた人が「{name}」を描いてつなぎます。 | DonePage |
| `donePage.noteFree` | このリンクを開いた人が、好きなポケモンを描いてつなぎます。 | DonePage |
| `donePage.noteGoal` | このリンクで描いた絵を見てもらえます。 | DonePage |
| `donePage.more` | まだ描ける？ <b>連続チャレンジ</b> | DonePage |
| `donePage.streak` | （いま{n}匹連続） | DonePage |
| `donePage.continueNext` | 続けて「{name}」を描く | DonePage |
| `donePage.continueFree` | 続けて描く（ポケモンは自由） | DonePage |
| `donePage.continueNote` | 続けて描いた場合は、最後に描いた絵のリンクを共有してね。 | DonePage |
| `donePage.seeChain` | つながったリレーを見る | DonePage |
| `donePage.goal` | 🏁 このリレーはゴールに到達しました！ | DonePage |
| `donePage.detail` | 投稿の詳細を見る | DonePage |

## リレーのつながり（大きく見る）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `chainPage.title` | リレーのつながり | ChainPage |
| `chainPage.titleCount` | リレーのつながり（{n}匹） | ChainPage |
| `chainPage.lead` | 最初の絵から順に <b>{n}匹</b>。枝分かれしているところは、いちばん先まで続いている枝をたどっています。 | ChainPage |
| `chainPage.jump` | 見ていた絵へ ↓ | ChainPage |
| `chainPage.here` | 見ていた絵 | ChainPage |
| `chainPage.lost` | この絵は見られなくなりました | ChainPage |
| `chainPage.fill` | 「{name}」を描いて穴を埋める | ChainPage |
| `chainPage.hidden` | この絵は非表示になっています | ChainPage |
| `chainPage.ongoing` | このリレーはまだ続いています。 | ChainPage |
| `chainPage.drawNext` | 「{name}」の続きを描く | ChainPage |
| `chainPage.goal` | 🏁 最後のポケモンまでたどり着いたリレーです！ | ChainPage |
| `chainPage.back` | 見ていた絵のページへ戻る | ChainPage |
| `chainPage.imageShare` | 📸 画像でシェア | ChainPage |
| `chainPage.imageSub` | {n}匹を1枚に | ChainPage |
| `chainPage.continue` | 続きを描く | ChainPage |

## 絵の詳細

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `detailPage.title` | 「{name}」の絵（{depth}匹目） | DetailPage |
| `detailPage.lineage` | ここまでの一本道 | DetailPage |
| `detailPage.lineageCount` | （{n}匹） | DetailPage |
| `detailPage.big` | 大きく見る ▶ | DetailPage |
| `detailPage.branches` | この絵から伸びた枝（{n}） | DetailPage |
| `detailPage.noBranchNext` | まだ枝はありません。「{name}」を描いて、最初の枝を伸ばそう！ | DetailPage |
| `detailPage.noBranchFree` | まだ枝はありません。好きなポケモンを描いて、最初の枝を伸ばそう！ | DetailPage |
| `detailPage.goalHere` | ここがゴールです。 | DetailPage |
| `detailPage.share` | シェアする | DetailPage |
| `detailPage.drawNext` | 「{name}」を描く | DetailPage |
| `detailPage.drawFree` | 続きを描く（ポケモンは自由） | DetailPage |
| `detailPage.goal` | 🏁 このリレーはゴールまでつながりました | DetailPage |

## ポケモン別

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `pokemonPage.title` | みんなの「{name}」 | PokemonPage |
| `pokemonPage.count` | <b>{n}</b> 枚の絵が集まっています | PokemonPage |
| `pokemonPage.introRegion` | {region}地方で初登場した | PokemonPage |
| `pokemonPage.intro` | {region}「{name}」を、参加者のみんながお手本を思い出しながら手描きした絵です。リレーの中で描かれた絵を開くと、前後のポケモンとのつながりも見られます。 | PokemonPage |
| `pokemonPage.startFirst` | 最初の1枚を描いてリレーを始める | PokemonPage |
| `pokemonPage.start` | ここから新しいリレーを始める | PokemonPage |
| `pokemonPage.empty` | まだ誰も描いていません | PokemonPage |

## ずかん

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `dexPage.posted` | {total}匹中 <b>{n}</b>匹に投稿があります。色のついたポケモンはみんなの絵が見られます。 | DexPage |
| `dexPage.search` | 名前・図鑑番号で探す | DexPage |
| `dexPage.searchLabel` | 名前で検索 | DexPage |
| `dexPage.region` | 地方 | DexPage |
| `dexPage.allRegions` | すべての地方 | DexPage |
| `dexPage.onlyEmpty` | まだ投稿がないものだけ | DexPage |
| `dexPage.none` | 見つかりませんでした | DexPage |
| `dexPage.count` | {n}枚 | DexPage |
| `dexPage.unposted` | 未 | DexPage |

## 一覧（迷子のリレー・最近の投稿）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `listPage.batonsLead` | しばらく続きが描かれていないリレーです。絵を開いて、画面の下のボタンから続きを描けます。 | ListPage |
| `listPage.recentEmpty` | まだ投稿がありません | ListPage |
| `listPage.holesNote` | 途中の絵が見られなくなったリレーです。抜けたポケモンを描くと、その絵の代わりに入ってリレーがまたつながります。 | ListPage |

## 遊び方

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `about.title` | 遊び方 | GuidePages |
| `about.heading` | {site} の遊び方 | GuidePages |
| `about.intro` | {site}は、ポケモンを1匹ずつ手描きして、次の人にバトンをわたしていく「お絵描きリレー」です。前の人が描いた絵の続きとして、決められた順番の次のポケモンを描き、みんなで全1025匹のリレーをつなぐことを目指しています。会員登録は必要ありません。スマホでもパソコンでも、ブラウザだけで遊べます。 | GuidePages |
| `about.step1` | 1. リレーを選ぶ | GuidePages |
| `about.step1Body` | ホームの「つづきからはじめる」から、気になる絵を開いてください。画面の下にある「〇〇を描く」ボタンを押すと、その絵の続きを描けます。しばらく続きが描かれていないリレーや、途中の絵が見られなくなって穴があいたリレーは「<batons>迷子のリレー</batons>」に集まっているので、ここから助けに行くのもおすすめです。 | GuidePages |
| `about.step1New` | 新しくリレーを始めるときは、ホームの「さいしょからはじめる」から1匹目を描きます。 | GuidePages |
| `about.step2` | 2. 絵を描く | GuidePages |
| `about.step2Body` | お題のポケモンを、思い出しながら描いてみましょう。時間制限はありません。描きかけの絵は自動で保存されるので、ページを閉じても続きから描けます。 | GuidePages |
| `about.tip1` | ペンの太さ・濃さ・色、塗りつぶし、スポイト、やり直しが使えます。 | GuidePages |
| `about.tip2` | 2本指（パソコンではホイール）で拡大・縮小・移動ができます。 | GuidePages |
| `about.tip3` | Apple Pencil などのペンだけで描く「ペン専用モード」もあります。 | GuidePages |
| `about.tip4` | 「大きさ」ボタンで、描いたもの全体を縮小・移動してスペースを作れます。 | GuidePages |
| `about.step3` | 3. 投稿して、バトンをわたす | GuidePages |
| `about.step3Body` | 投稿すると、次のポケモンの名前が入った共有リンクができます。X（旧Twitter）や LINE で友だちに送って、続きを描いてもらいましょう。同じ絵から何人も続きを描いた場合は、リレーが枝分かれします。いちばん長くつながったリレーはホームに表示されます。 | GuidePages |
| `about.modes` | モード（順番の決め方） | GuidePages |
| `about.regionMode` | <b>地方図鑑</b>：カントーからパルデアまで、その地方で初登場したポケモンを図鑑番号順に | GuidePages |
| `about.modesNote` | リレーの途中でモードは変わりません。始めた人が選んだモードが最後まで引き継がれます。 | GuidePages |
| `about.memory` | うろ覚えモード | GuidePages |
| `about.memoryBody` | お手本を見ずに、記憶だけで描くモードです。うろ覚えで描いた絵には「うろ覚え」のタグが付きます。思い出せない部分をどう描くかも楽しみのひとつです。 | GuidePages |
| `about.manners` | みんなで気持ちよく遊ぶために | GuidePages |
| `about.manner1` | 公式の画像をなぞったり写したりした絵は投稿しないでください。 | GuidePages |
| `about.manner2` | 名前・住所・学校名などの個人情報は書かないでください。 | GuidePages |
| `about.manner3` | いやな気持ちになる絵を見つけたら、絵のページの「この投稿を通報する」から知らせてください。 | GuidePages |
| `about.manner4` | 自分が投稿した絵は、投稿したブラウザから絵のページを開くと「自分の絵を削除する」で消せます。 | GuidePages |
| `about.more` | くわしくは<terms>利用規約</terms>と<faq>よくある質問</faq>をご覧ください。 | GuidePages |
| `about.operator` | 運営者について | GuidePages |
| `about.operatorBody` | {site}は、ポケモンが好きな個人が趣味で運営している非公式のファンサイトです。サイト上の絵はすべて参加者による手描きで、公式の画像やロゴは使用していません。運営費をまかなうため、ページの一部に広告を表示しています。 | GuidePages |
| `about.contact` | お問い合わせ・削除のご依頼・権利者の方からのご連絡は、<contact>お問い合わせ窓口</contact>からお願いします。 | GuidePages |
| `about.streamers` | 配信や動画で遊びたい方は<streamers>配信者・動画投稿者の方へ</streamers>をご覧ください。 | GuidePages |

## よくある質問

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `faq.title` | よくある質問 | GuidePages, pages |
| `faq.q` | Q. {q} | GuidePages |
| `faq.cost.q` | お金はかかりますか？ | GuidePages |
| `faq.cost.a` | かかりません。会員登録もいりません。 | GuidePages |
| `faq.skill.q` | 絵が下手でも参加していいですか？ | GuidePages |
| `faq.skill.a` | もちろんです。うろ覚えの絵や、ちょっとふしぎな絵もリレーの楽しさのひとつです。思い出しながら、気軽に描いてみてください。 | GuidePages |
| `faq.which.q` | どのポケモンを描けばいいかわかりません | GuidePages |
| `faq.which.a` | 絵のページの下にあるボタンに、次に描くポケモンの名前が出ています。姿を確かめたいときは、絵のページにある公式「ポケモンずかん」へのリンクを開いてください。 | GuidePages |
| `faq.branch.q` | 同じ絵の続きを、ほかの人も描いていました | GuidePages |
| `faq.branch.a` | 問題ありません。同じ絵から何人も続きを描くと、リレーが枝分かれします。それぞれの枝がゴールを目指します。 | GuidePages |
| `faq.draft.q` | 描いている途中でページを閉じてしまいました | GuidePages |
| `faq.draft.a` | 描きかけの絵はブラウザに自動で保存されています。同じお題の「描く」ボタンを押すと、続きから描けます。 | GuidePages |
| `faq.delete.q` | 投稿した絵を消したい | GuidePages |
| `faq.delete.a` | 投稿したときと同じブラウザで絵のページを開き、「自分の絵を削除する」を押してください。ブラウザのデータを消した場合などでボタンが出ないときは、絵のURLを添えて<contact>お問い合わせ窓口</contact>にご連絡ください。 | GuidePages |
| `faq.updates.q` | 自分の絵に続きが描かれたか知りたい | GuidePages |
| `faq.updates.a` | 投稿したときと同じブラウザでサイトを開くと、ページの上に「あなたの絵に続きが描かれました」と表示されます。会員登録がないので、別のスマホやブラウザでは表示されません。 | GuidePages |
| `faq.hidden.q` | 絵が見られなくなりました（「非表示」になっています） | GuidePages |
| `faq.hidden.a` | その絵を見た人の数に対して通報が一定の割合をこえると、自動で非表示になります。運営者が確認して、問題がなければもとに戻します。 | GuidePages |
| `faq.hole.q` | リレーの途中に「？」の穴があいています | GuidePages |
| `faq.hole.a` | 途中の絵が見られなくなったところです。「〇〇を描いて埋める」から抜けたポケモンを描くと、その絵の代わりに入って、後ろの絵とまたつながります（「代打」のタグが付きます）。穴があいたリレーは<batons>迷子のリレー</batons>のページにまとまっています。 | GuidePages |
| `faq.nickname.q` | ニックネームは必要ですか？ | GuidePages |
| `faq.nickname.a` | なくても投稿できます。ニックネームを入れない場合は「名無しのトレーナー」と表示されます。本名は入れないでください。 | GuidePages |
| `faq.stream.q` | 配信や動画で使ってもいいですか？ | GuidePages |
| `faq.stream.a` | どうぞ使ってください。申請はいりません。くわしくは<streamers>配信者・動画投稿者の方へ</streamers>をご覧ください。 | GuidePages |
| `faq.official.q` | 公式のサイトですか？ | GuidePages |
| `faq.official.a` | いいえ。ファンが運営する非公式サイトで、株式会社ポケモン、任天堂、クリーチャーズ、ゲームフリークとは関係ありません。 | GuidePages |
| `faq.ads.q` | 広告が出るのはなぜですか？ | GuidePages |
| `faq.ads.a` | サーバーなどの運営費をまかなうためです。絵を描いている最中の画面や、通報があった絵のページなどには広告を出していません。 | GuidePages |

## 配信者・動画投稿者の方へ

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `streamers.title` | 配信者・動画投稿者の方へ | GuidePages, pages |
| `streamers.lead` | {site}は、配信や動画でも自由に遊んでいただけます。<b>申請や連絡は必要ありません。</b>視聴者のみなさんと一緒に、リレーをつないでもらえるとうれしいです。 | GuidePages |
| `streamers.ok` | 使ってOKなこと | GuidePages |
| `streamers.ok1` | サイトの画面を配信・録画して、動画やショート、切り抜きとして公開すること | GuidePages |
| `streamers.ok2` | 配信中に絵を描いて投稿すること（収益化している配信でもOKです） | GuidePages |
| `streamers.ok3` | サムネイルやSNSの告知にサイトの画面や「画像でシェア」の画像を使うこと | GuidePages |
| `streamers.ask` | お願い | GuidePages |
| `streamers.ask1` | ほかの人が描いた絵を大きく映すときは、可能な範囲でニックネームとサイト名（{site}）を紹介してください。 | GuidePages |
| `streamers.ask2` | ポケモンの名前やキャラクターは株式会社ポケモンなどの権利物です。動画の公開は、権利者の方が出しているガイドラインにしたがってください。 | GuidePages |
| `streamers.ask3` | 視聴者に、名前や学校名などの個人情報を絵やニックネームに書かないよう、ひとこと伝えてもらえると助かります。 | GuidePages |
| `streamers.ask4` | 画面に不適切な絵が映ったときは、絵のページの「この投稿を通報する」から知らせてください。 | GuidePages |
| `streamers.ideas` | 遊び方のアイデア | GuidePages |
| `streamers.idea1` | <b>視聴者リレー</b>：配信者が1匹目を描いて、共有リンクをチャット欄に貼る。視聴者が続きを描いて、配信の最後に「画像でシェア」でつながりを見る | GuidePages |
| `streamers.idea2` | <b>うろ覚えチャレンジ</b>：うろ覚えモードで、お手本を見ずに何匹描けるか挑戦する | GuidePages |
| `streamers.idea3` | <b>迷子のリレー救出</b>：しばらく止まっている<batons>迷子のリレー</batons>や、穴があいたリレーを助けに行く | GuidePages |
| `streamers.idea4` | <b>耐久配信</b>：1025匹のゴールを目指して、何匹つなげるか挑戦する | GuidePages |
| `streamers.tips` | 配信のコツ | GuidePages |
| `streamers.tip1` | 投稿したあとに出る共有リンクをチャット欄に貼ると、視聴者がすぐ続きを描けます。 | GuidePages |
| `streamers.tip2` | リレーのページの「📸 画像でシェア」で、つながった絵を1枚の画像にできます。配信の締めやSNSの告知にどうぞ。 | GuidePages |
| `streamers.tip3` | SNSに投稿するときは、ハッシュタグ <b>#{tag}</b> をつけてもらえると見つけやすくなります。 | GuidePages |
| `streamers.tip4` | スマホやタブレットで描いて、画面をキャプチャして配信すると描きやすいです。 | GuidePages |
| `streamers.contact` | コラボや企画のご相談、配信で困ったことがあれば、<contact>お問い合わせ窓口</contact>からご連絡ください。 | GuidePages |

## エラーメッセージ（サーバー）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `err.misconfigured` | サーバー設定エラー（TOKEN_PEPPER） | api |
| `err.noToken` | 匿名トークンがありません。ページを再読み込みしてください | api |
| `err.notFound` | ポケモンが見つかりません | api, relay |
| `err.notFound2` | このバトンは見つかりません | api |
| `err.notFound3` | この絵は見られなくなりました | api |
| `err.notFound4` | このバトンは見つからないか、無効になっています | api |
| `err.chainEnd` | このリレーはゴールに到達しています | api, relay |
| `err.notFound5` | 投稿が見つかりません | api, relay |
| `err.replaced` | この絵は見られなくなり、別の人が描き直しました | api |
| `err.notFound6` | 投稿が見つからないか、非表示になっています | api |
| `err.notFound7` | この穴は見つかりません | api, relay |
| `err.tooLarge` | 送信サイズが大きすぎます | api |
| `err.badRequest` | 送信内容を読み取れませんでした | api |
| `err.turnstileFailed` | ボット判定に失敗しました。もう一度お試しください | api |
| `err.ngWord` | そのニックネームは使えません | api |
| `err.badRequest2` | 画像がありません | api |
| `err.badRequest3` | モードが不正です | api |
| `err.badRequest4` | お題が指定されていません | api, relay |
| `err.rateLimited` | 通報が多すぎます。しばらく待ってからどうぞ | api |
| `err.badRequest5` | 通報の理由を選んでください | api |
| `err.notFound8` | 削除できる投稿が見つかりません | api, relay |
| `err.rateLimited2` | 少し時間をおいてからどうぞ | api |
| `err.holeFilled` | この穴はもう埋まっています | relay |
| `err.notFound9` | この穴は見つからないか、埋められなくなっています | relay |
| `err.wrongPokemon` | お題が一致しません。ページを開き直してください | relay |
| `err.reporterCannotFill` | 通報した絵の穴は、ほかの人に埋めてもらいましょう | relay |
| `err.parentUnavailable` | 前の絵が見られなくなっているため、この穴は埋められません | relay |
| `err.parentUnavailable2` | このバトンは無効になっています | relay |
| `err.badPokemon` | ポケモンを選んでください | relay |
| `err.postLimit` | たくさん描いてくれてありがとう！ 少し休んで、1時間ほどしてからまた投稿してください | relay |
| `err.postLimit2` | この回線からの投稿が多すぎます。1時間ほどしてからまた投稿してください | relay |
| `err.dailyLimit` | 今日の投稿の受付は終了しました。明日（0時以降）また投稿してください。絵は見られます | relay |
| `err.badOgpPrefix` | 共有用画像: {error} | api |
| `err.notStartable` | ここからは描き始められません | relay |
| `err.maintenance` | メンテナンス中です | app |
| `err.internal` | サーバーでエラーが発生しました | app |
| `start.noTheme` | このモードはありません | relay |
| `start.inactive` | このポケモンは現在お題に含まれていません | relay |
| `start.preparing` | このモードは準備中です | relay |
| `start.fromFirst` | リレーは1匹目の「{name}」から始まります。共有リンクから参加するか、迷子のリレーの続きを描いてください | relay |
| `start.taken` | このポケモンにはもう投稿があります。共有リンクからリレーに参加してください | relay |
| `image.empty` | 画像が空です | image |
| `image.tooLarge` | 画像サイズが大きすぎます | image |
| `image.badFormat` | 画像の形式が不正です | image |
| `image.badSize` | 画像の大きさが不正です | image |
| `nickname.tooLong` | ニックネームは{max}文字以内にしてください | ngword |
| `nickname.noUrl` | ニックネームにURLやメールアドレスは使えません | ngword |

## 検索・SNSの表示（タイトルと説明文）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `meta.free` | なんでもOK | pages |
| `meta.nextTitle` | 「{name}」の次は「{next}」！ | pages |
| `meta.goalTitle` | 「{name}」でゴール！ | pages |
| `meta.shareDescNext` | 「{name}」からバトンが届きました。次は「{next}」を描いてつなごう！目標は1025匹。 | pages |
| `meta.shareDescGoal` | 「{name}」まで、1025匹つながりました！ | pages |
| `meta.byNickname` | {nickname}さんが | pages |
| `meta.detailDesc` | {by}描いた「{name}」。{after} | pages |
| `meta.detailNext` | 次は「{next}」！ | pages |
| `meta.detailGoal` | ゴール！ | pages |
| `meta.pokemonTitle` | みんなの「{name}」の絵{count} | pages |
| `meta.pokemonCount` | （{n}枚） | pages |
| `meta.pokemonRegion` | （{region}地方） | pages |
| `meta.pokemonCountDesc` | が{n}枚 | pages |
| `meta.pokemonDesc` | No.{no} {name}{region}をみんなが手描きしたイラスト{count}。お絵描きリレーで描かれた{name}を並べて見比べよう。 | pages |
| `meta.aboutTitle` | 遊び方・運営者について | pages |
| `meta.aboutDesc` | {site}の遊び方。前の人の絵の続きとして次のポケモンを描き、みんなで1025匹のリレーをつなぐお絵描きリレーです。モードの説明や運営者情報も。 | pages |
| `meta.faqDesc` | {site}についてのよくある質問。参加方法、描きかけの絵、投稿の削除、通報と非表示、広告などについて。 | pages |
| `meta.streamersDesc` | {site}を配信や動画で使いたい方へ。申請は不要です。視聴者と一緒にリレーをつなぐ遊び方のアイデアや、配信のコツを紹介しています。 | pages |
| `maintenance.title` | メンテナンス中 | pages |
| `maintenance.heading` | ただいまメンテナンス中です | pages |
| `maintenance.body` | しばらくしてからもう一度アクセスしてください。 | pages |
| `maintenance.contact` | お問い合わせ：{email} | pages |
