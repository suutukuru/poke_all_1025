# 画面の文言一覧

<!-- このファイルは scripts/gen-texts.mjs が作る。直接は編集しない（文言は src/shared/i18n/ja.ts を直して npm run gen:texts） -->

サイトに出る文言 583 件。文言を直すときは `src/shared/i18n/ja.ts` の右側だけを書きかえる。

- `{name}` のような部分には、表示するときに値（ポケモンの名前など）が入る。消したり名前を変えたりしない
- `<b>…</b>` は太字、`<link>…</link>` `<terms>…</terms>` などはリンクになる部分。タグの名前は変えない
- 利用規約・プライバシーポリシー（言語ごとに別の文書にする予定）と管理画面は、まだ辞書に入れていない
- 「使っている場所」はファイル名。テーマ（モード）の名前と説明は src/shared/themes.ts、ポケモンの名前はデータベース

## 目次

- [共通](#共通)（13）
- [テーマ（モード）と地方](#テーマモードと地方)（22）
- [いいね](#いいね)（3）
- [ポケモンへのリンク](#ポケモンへのリンク)（2）
- [自分の絵の削除](#自分の絵の削除)（4）
- [広告](#広告)（4）
- [ヘッダー・フッター](#ヘッダーフッター)（29）
- [共有](#共有)（13）
- [通報](#通報)（13）
- [穴埋め](#穴埋め)（10）
- [ポケモンを選ぶ（自由モード）](#ポケモンを選ぶ自由モード)（4）
- [モードを選ぶ](#モードを選ぶ)（7）
- [注目のバトン（ホーム上部）](#注目のバトンホーム上部)（7）
- [続きのお知らせ](#続きのお知らせ)（6）
- [ボット対策](#ボット対策)（1）
- [つながりを画像にする](#つながりを画像にする)（37）
- [画像の書き出し（共有カード）](#画像の書き出し共有カード)（7）
- [お絵描きキャンバス](#お絵描きキャンバス)（43）
- [サイト全体](#サイト全体)（5）
- [お絵描き画面](#お絵描き画面)（22）
- [ホーム](#ホーム)（19）
- [投稿できました](#投稿できました)（23）
- [バトンのつながり（大きく見る）](#バトンのつながり大きく見る)（16）
- [絵の詳細](#絵の詳細)（12）
- [ポケモン別](#ポケモン別)（7）
- [ずかん](#ずかん)（9）
- [一覧（迷子のバトン・最近の投稿）](#一覧迷子のバトン最近の投稿)（3）
- [遊び方](#遊び方)（28）
- [よくある質問](#よくある質問)（28）
- [1日のまとめ（紹介画像）](#1日のまとめ紹介画像)（25）
- [利用規約・プライバシーポリシー](#利用規約プライバシーポリシー)（79）
- [エラーメッセージ（サーバー）](#エラーメッセージサーバー)（49）
- [検索・SNSの表示（タイトルと説明文）](#検索snsの表示タイトルと説明文)（33）

## 共通

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `common.loading` | 読み込み中… | Status, SubmissionGrid, DetailPage |
| `common.home` | ホームへ | Status, DonePage, LegalPages |
| `common.loadMore` | もっと見る | SubmissionGrid, HomePage, prerender |
| `common.empty` | まだありません | SubmissionGrid, prerender |
| `common.anonymous` | 名無し | DrawAbout, ChainPage, DetailPage, DrawPage, prerender |
| `common.close` | 閉じる | ChainImageButton, ModeModal, DrawCanvas |
| `common.fromMemory` | うろ覚え | MemoryTag |
| `common.fromMemoryTitle` | うろ覚えで描いた絵 | MemoryTag |
| `common.drawingAlt` | {name}の絵 | DrawAbout, FeaturedRelays, HoleCard, Strip, SubmissionGrid, ChainPage, DetailPage, prerender |
| `common.themeTitle` | テーマ：{name} | SubmissionGrid |
| `common.network` | 通信に失敗しました | hooks |
| `common.loadFailed` | 読み込みに失敗しました | hooks |
| `common.httpError` | 通信エラー（{status}） | api |

## テーマ（モード）と地方

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `theme.allstars.name` | オールスターズ1025 | themes |
| `theme.allstars.desc` | 「ポケモンオールスターズ1025」の歌の順番 | themes |
| `theme.ierukana.name` | ポケモンいえるかな？ | themes |
| `theme.ierukana.desc` | 「ポケモンいえるかな？」の歌の順番 | themes |
| `theme.ierukana_bw.name` | ポケモンいえるかな？BW | themes |
| `theme.ierukana_bw.desc` | 「ポケモンいえるかな？BW」の歌の順番 | themes |
| `theme.free.name` | なんでもOKモード | themes |
| `theme.free.desc` | 描く人が好きなポケモンを選ぶ。同じポケモンが続いてもOK | themes |
| `theme.national.name` | 全国図鑑順 | themes |
| `theme.national.desc` | 図鑑番号1から順番に | themes |
| `theme.region.name` | {region}図鑑 | themes |
| `theme.region.desc` | {region}地方で初登場したポケモン（No.{from}〜{to}）を図鑑番号順に | themes |
| `region.kanto` | カントー | themes |
| `region.johto` | ジョウト | themes |
| `region.hoenn` | ホウエン | themes |
| `region.sinnoh` | シンオウ | themes |
| `region.unova` | イッシュ | themes |
| `region.kalos` | カロス | themes |
| `region.alola` | アローラ | themes |
| `region.galar` | ガラル | themes |
| `region.hisui` | ヒスイ | themes |
| `region.paldea` | パルデア | themes |

## いいね

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `like.label` | いいね | LikeButton |
| `like.aria` | いいね（{n}） | LikeButton |
| `like.ariaOn` | いいね済み（{n}） | LikeButton |

## ポケモンへのリンク

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `links.zukan` | 公式ポケモンずかんで見る ↗ | PokemonLinks |
| `links.song` | ♪ YouTubeで聴く↗ | PokemonLinks |

## 自分の絵の削除

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `deleteOwn.confirm` | この絵を削除しますか？<br>削除すると、この絵は表示されなくなり、「非表示」と表示されます。<br>ほかの人がこのポケモンの絵を追加した場合、元の位置に戻すことはできなくなります。 | DeleteOwnButton |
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
| `nav.home` | ホーム | Layout, prerender |
| `nav.dex` | ずかん | Layout, DexPage, prerender, pages |
| `nav.batons` | 迷子のバトン | Layout, ListPage, prerender, pages |
| `footer.about` | 遊び方 | Layout, prerender |
| `footer.me` | 自分の絵・引き継ぎ | Layout |
| `my.title` | 自分の絵・引き継ぎ | MyPage |
| `my.mineTitle` | この端末で描いた絵（{n}枚） | MyPage |
| `my.none` | まだありません。描いた絵はここに並びます。 | MyPage |
| `my.item` | {n}匹目「{name}」 | MyPage |
| `my.sendTitle` | 別の端末やブラウザで続ける | MyPage |
| `my.sendBody` | このサイトはアカウントを作らず、ブラウザごとに「同じ人」を見分けています。下の引き継ぎコードを、別の端末やブラウザのこのページに入れると、同じ人として続けられます（自分の絵を消す・いいね・続きが描かれたお知らせ）。 | MyPage |
| `my.secret` | 引き継ぎコードは、あなたの合言葉です。ほかの人には教えないでください（知っている人は、あなたの絵を消せてしまいます）。 | MyPage |
| `my.show` | 引き継ぎコードを表示する | MyPage |
| `my.copy` | コピー | MyPage |
| `my.codeLabel` | 引き継ぎコード | MyPage |
| `my.receiveTitle` | 別の端末から引き継ぐ | MyPage |
| `my.receiveBody` | 前に使っていた端末の、このページに出る引き継ぎコードを入れてください。 | MyPage |
| `my.receive` | 引き継ぐ | MyPage |
| `my.badCode` | 引き継ぎコードの形が違います。コピーし直してください。 | MyPage |
| `my.sameCode` | これはこの端末の引き継ぎコードです。 | MyPage |
| `my.confirmLose` | この端末で描いた{n}枚は、引き継いだあと、この端末から消せなくなります（絵はサイトに残ります）。引き継ぎますか？ | MyPage |
| `my.received` | 引き継ぎました。描いた絵 {n}枚を見つけました。 | MyPage |
| `my.failed` | 引き継げませんでした。時間をおいてもう一度試してください。 | MyPage |
| `footer.faq` | よくある質問 | Layout, prerender |
| `footer.terms` | 利用規約 | Layout, GuidePages, prerender |
| `footer.privacy` | プライバシーポリシー | Layout, GuidePages, prerender |
| `footer.contact` | お問い合わせ・削除依頼 | Layout, prerender |
| `footer.x` | X（旧Twitter） | Layout, prerender |
| `footer.note` | 公式の画像・ロゴは使用していません。 | Layout, prerender |

## 共有

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `share.textNext` | 「{name}」のイラスト！次は「{next}」にバトンをつなごう👇 | ShareMenu |
| `share.textFree` | 「{name}」のイラスト！次はなんでもOK、好きなポケモンでバトンをつなごう👇 | ShareMenu |
| `share.textGoal` | 「{name}」のイラスト！このバトンはゴールまでつながりました | ShareMenu |
| `share.textFeatured` | {length}匹つながっているバトン！{text} | FeaturedRelays |
| `share.textHole` | バトンの{depth}匹目「{name}」の絵が抜けています！代わりに描いてつなげてください👇 | HoleCard |
| `share.button` | 共有 | ShareMenu |
| `share.x` | 𝕏 でシェア | ShareMenu |
| `share.xRelay` | 𝕏 でつなぐ | ShareButtons |
| `share.line` | LINE で送る | ShareButtons, ShareMenu |
| `share.copy` | リンクをコピー | ShareButtons, ShareMenu |
| `share.copied` | コピーしました！ | ImageShareSteps, ShareButtons, ShareMenu, MyPage |
| `share.other` | ほかのアプリで送る… | ShareButtons, ShareMenu |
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
| `report.reason.official` | 公式画像のトレース | constants |
| `report.reason.personal` | 個人情報 | constants |
| `report.reason.spam` | 広告・スパム | constants |
| `report.reason.other` | その他 | constants |

## 穴埋め

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `hole.rowLabel` | {name}が抜けているバトン | HoleCard |
| `hole.start` | スタート | HoleCard |
| `hole.fillTitle` | {name}を描いて埋める | HoleCard, Strip |
| `hole.missing` | #{depth}「<b>{name}</b>」が抜けています | HoleCard |
| `hole.fillButton` | 「{name}」を描いて埋める | HoleCard |
| `hole.pinch` | 代打 | HoleCard |
| `hole.pinchTitle` | 削除された絵の代わりに描かれた絵 | HoleCard |
| `hole.stripFill` | ？ 埋める | Strip |
| `hole.stripReview` | 確認中 | Strip |
| `hole.stripDeleted` | 削除済み | Strip |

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
| `mode.memoryDesc` | 新しく始めるバトンを「お手本を見ずに描く」バトンにします。続きを描く人もうろ覚えで描きます。 | ModeModal |
| `mode.preparing` | 準備中 | ModeModal |
| `mode.free` | 自由 | ModeModal |
| `mode.count` | {n}匹 | ModeModal |
| `mode.regions` | 地方図鑑（その地方で初登場したポケモンを図鑑番号順に） | ModeModal |

## 注目のバトン（ホーム上部）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `featured.stats` | <b>{length}匹</b>つながっている・<b>{people}人</b>が参加 | FeaturedRelays |
| `featured.tip` | いまの先頭：#{depth} {name} | FeaturedRelays |
| `featured.next` | 次は「{name}」を描いてつなぐ → | FeaturedRelays |
| `featured.nextFree` | 次はなんでもOK、描いてつなぐ → | FeaturedRelays |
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
| `chainImg.shareOngoing` | {n}匹つながったバトン！ 続きを描いてつなごう | ChainImageButton |
| `chainImg.all` | 全部まとめて1枚（{n}匹） | ChainImageButton |
| `chainImg.make` | 画像を作る（{n}匹） | ChainImageButton |
| `chainImg.range` | {from}〜{to}匹目 | ChainImageButton |
| `chainImg.loading` | 絵を読み込み中… {done} / {total} | ChainImageButton |
| `chainImg.failed` | 画像を作れませんでした | ChainImageButton, DailyPage |
| `chainImg.failedMemory` | 画像を作れませんでした（端末のメモリが足りない可能性があります） | chainImage, dailyImage |
| `chainImg.title` | 画像にしてシェア | ChainImageButton |
| `chainImg.allNote` | 全部まとめた1枚は、絵が小さくなります。 | ChainImageButton |
| `chainImg.busy` | 作成中… | ChainImageButton |
| `chainImg.alt` | バトンのつながり（{label}）の画像 | ChainImageButton |
| `chainImg.tooBig` | 大きな画像なので、X には載らないことがあります（保存はできます）。 | ChainImageButton |
| `drawAbout.title` | このバトンについて | DrawAbout |
| `drawAbout.before` | 前の人（{n}匹目）は「{name}」を描きました（{nick}）。 | DrawAbout |
| `drawAbout.yours` | あなたの絵は「{theme}」の{n}匹目になります。 | DrawAbout |
| `drawAbout.topic` | お題は 図鑑No.{no}「{name}」{region}。 | DrawAbout |
| `drawAbout.region` | （{region}地方） | DrawAbout |
| `drawAbout.others` | ほかの人が描いた{name}を見る | DrawAbout |
| `drawAbout.tipsTitle` | うまく見せるコツ | DrawAbout |
| `drawAbout.tip1` | 上手さより「らしさ」。耳やしっぽ、色など、そのポケモンだとわかる特徴を1つはっきり描くと伝わります。 | DrawAbout |
| `drawAbout.tip2` | 線は太めのペンで。小さく表示されても見やすく、一覧やまとめ画像でも目立ちます。 | DrawAbout |
| `drawAbout.tip3` | うろ覚えのままでもOK。思い出せないところは想像で描くと、見る人の楽しみになります。 | DrawAbout |
| `imgShare.step1` | ① 画像を保存 | ImageShareSteps |
| `imgShare.saveNative` | 📷 写真に保存する | ImageShareSteps |
| `imgShare.saveNativeNote` | 出てきたメニューの「画像を保存」を選ぶと、写真に入ります | ImageShareSteps |
| `imgShare.download` | ⬇ 画像をダウンロード | ImageShareSteps |
| `imgShare.step2` | ② 投稿する | ImageShareSteps |
| `imgShare.postX` | 𝕏 に投稿（文とリンク入り） | ImageShareSteps |
| `imgShare.copyText` | 文とリンクをコピー（ほかのSNS用） | ImageShareSteps |
| `imgShare.attachNote` | ①で保存した画像を添付してください | ImageShareSteps |
| `chainImg.memoryTag` | ・うろ覚え | chainImage, export |
| `chainImg.rangeParen` | （{from}〜{to}匹目） | chainImage |
| `chainImg.headGoal` | {n}匹つながってゴール！ | chainImage |
| `chainImg.headOngoing` | {n}匹つながったバトン{range} | chainImage |
| `chainImg.footGoal` | みんなで1025匹つなごう | chainImage |
| `chainImg.footOngoing` | 続きを描いてつなごう！ | chainImage |

## 画像の書き出し（共有カード）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `export.tooLarge` | 絵のデータが大きすぎて保存できませんでした | export |
| `export.theme` | お題（{theme}）{memory} | export |
| `export.next` | 次は「{name}」！ | export |
| `export.nextFree` | 次はなんでもOK！ | export |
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
| `draw.canvas` | キャンバス | DrawCanvas |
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
| `site.reading` | ポケバトン | pages |
| `site.tagline` | みんなで1025匹つなぐお絵描きバトン | HomePage, prerender, pages |
| `site.description` | {site}（ポケバトン）は、「ポケモンオールスターズ1025」の順番で、1匹ずつ絵を描いて次の人へつなぐ、非公式ファンサイトのお絵描きバトン。目標は1025匹！ | prerender, pages |
| `site.disclaimer` | 本サイトはファンサイトであり、株式会社ポケモン、任天堂、クリーチャーズ、ゲームフリークとは一切関係ありません。 | constants |
| `site.disclaimerShort` | ファンサイトです（公式とは関係ありません） | constants |

## お絵描き画面

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `drawPage.title` | お絵描き | DrawPage |
| `drawPage.choosePokemon` | 描いたポケモンを選んでください | DrawPage |
| `drawPage.turnstileShown` | ボット対策の確認を表示しました。確認が終わったら、もう一度「投稿してバトンを渡す」を押してください | DrawPage |
| `drawPage.postFailed` | 投稿に失敗しました | DrawPage |
| `drawPage.seeAll` | みんなの{name}を見る | DrawPage |
| `drawPage.fillPrefix` | 穴埋め・ | DrawPage |
| `drawPage.topic` | #{depth}（{theme}） | DrawPage |
| `drawPage.streak` | ・連続 {n}匹目 | DrawPage |
| `drawPage.memoryTitle` | うろ覚えバトン：お手本を見ずに描こう | DrawPage |
| `drawPage.normalTitle` | ふつうのバトン：資料を見て描いてもOK | DrawPage |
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
| `homePage.howto` | はじめての人は <link>遊び方</link> をチェック！ | HomePage, prerender |
| `homePage.continue` | つづきからはじめる | HomePage |
| `homePage.continueNote` | 絵を開いて、画面の下の「〇〇を描く」からつなげます。 | HomePage |
| `homePage.recent` | 最近の投稿 | HomePage, ListPage, prerender, pages |
| `homePage.recentEmpty` | まだ投稿がありません。最初の1枚を描こう！ | HomePage |
| `homePage.holes` | 穴があいたバトン | HomePage, ListPage |
| `homePage.holesNote` | 途中の絵が削除されたバトンです。抜けたポケモンを描いて、つなぎ直そう。 | HomePage |
| `homePage.batons` | 迷子のバトン | HomePage |
| `homePage.batonsNote` | しばらく続きが描かれていないバトンです。誰でも続きを描けます。 | HomePage |
| `homePage.batonsEmpty` | 迷子のバトンはありません | HomePage, ListPage |
| `homePage.start` | さいしょからはじめる | HomePage |
| `homePage.mode` | モード：<b>{name}</b> | HomePage |
| `homePage.drawFirst` | 「{name}」を描く | HomePage |
| `homePage.drawFree` | 好きなポケモンを描く | HomePage |
| `homePage.changeMode` | モードを変える | HomePage |
| `homePage.longest` | 長く続いているバトン | HomePage |
| `homePage.longestLen` | {n}匹つながっています | HomePage |

## 投稿できました

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `donePage.title` | 投稿できました | DonePage |
| `donePage.textFilled` | 抜けていた「{name}」を描きました！バトンがまたつながりました👇 | DonePage |
| `donePage.textNext` | 「{name}」を描きました！次は「{next}」にバトンをつなごう👇 | DonePage |
| `donePage.textFree` | 「{name}」を描きました！次はなんでもOK、好きなポケモンでバトンをつなごう👇 | DonePage |
| `donePage.textGoal` | 「{name}」を描きました！ | DonePage |
| `donePage.heading` | 🎉 投稿できました！ | DonePage |
| `donePage.parentRemoved` | 描いているあいだに前の絵が削除されていました。あなたの絵はそのままつながっていて、前の絵のところは、ほかの人が代わりに描ける穴になります。 | DonePage |
| `donePage.filled` | 抜けていたところに入って、バトンがまたつながりました！ | DonePage |
| `donePage.imgAlt` | 描いた{name} | DonePage |
| `donePage.shareFilled` | つながったバトンをシェア | DonePage |
| `donePage.shareNext` | バトンを次の人へ | DonePage |
| `donePage.noteFilled` | このリンクで、つながったバトンを見てもらえます。 | DonePage |
| `donePage.noteNext` | このリンクを開いた人が「{name}」を描いてつなぎます。 | DonePage |
| `donePage.noteFree` | このリンクを開いた人が、好きなポケモンを描いてつなぎます。 | DonePage |
| `donePage.noteGoal` | このリンクで描いた絵を見てもらえます。 | DonePage |
| `donePage.more` | まだ描ける？ <b>連続チャレンジ</b> | DonePage |
| `donePage.streak` | （{n}匹連続） | DonePage |
| `donePage.continueNext` | 続けて「{name}」を描く | DonePage |
| `donePage.continueFree` | 続けて描く（ポケモンは自由） | DonePage |
| `donePage.continueNote` | 続けて描いた場合は、最後に描いた絵のリンクを共有してね。 | DonePage |
| `donePage.seeChain` | つながったバトンを見る | DonePage |
| `donePage.goal` | 🏁 このバトンはゴールに到達しました！ | DonePage |
| `donePage.detail` | 投稿の詳細を見る | DonePage |

## バトンのつながり（大きく見る）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `chainPage.title` | バトンのつながり | ChainPage |
| `chainPage.titleCount` | バトンのつながり（{n}匹） | ChainPage |
| `chainPage.lead` | 最初の絵から順に <b>{n}匹</b>。枝分かれしているところは、いちばん先まで続いている枝をたどっています。 | ChainPage |
| `chainPage.jump` | 見ていた絵へ ↓ | ChainPage |
| `chainPage.here` | 見ていた絵 | ChainPage |
| `chainPage.lost` | この絵は削除されました | ChainPage |
| `chainPage.fill` | 「{name}」を描いて穴を埋める | ChainPage |
| `chainPage.hidden` | この絵は通報を受けて確認中です | ChainPage |
| `chainPage.deleted` | この絵は削除されました | ChainPage |
| `chainPage.ongoing` | このバトンはまだ続いています。 | ChainPage |
| `chainPage.drawNext` | 「{name}」の続きを描く | ChainPage |
| `chainPage.goal` | 🏁 最後のポケモンまでたどり着いたバトンです！ | ChainPage |
| `chainPage.back` | 見ていた絵のページへ戻る | ChainPage |
| `chainPage.imageShare` | 📸 画像でシェア | ChainPage |
| `chainPage.imageSub` | {n}匹を1枚に | ChainPage |
| `chainPage.continue` | 続きを描く | ChainPage |

## 絵の詳細

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `detailPage.title` | 「{name}」の絵（{depth}匹目） | DetailPage, pages |
| `detailPage.lineage` | ここまでの一本道 | DetailPage |
| `detailPage.lineageCount` | （{n}匹） | DetailPage |
| `detailPage.big` | 大きく見る ▶ | DetailPage |
| `detailPage.branches` | この絵から伸びた枝（{n}） | DetailPage |
| `detailPage.noBranchNext` | まだ枝はありません。 | DetailPage |
| `detailPage.noBranchFree` | まだ枝はありません。 | DetailPage |
| `detailPage.goalHere` | ここがゴールです。 | DetailPage |
| `detailPage.share` | シェアする | DetailPage |
| `detailPage.drawNext` | 「{name}」を描く | DetailPage |
| `detailPage.drawFree` | 続きを描く（ポケモンは自由） | DetailPage |
| `detailPage.goal` | 🏁 このバトンはゴールまでつながりました | DetailPage |

## ポケモン別

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `pokemonPage.title` | みんなの「{name}」 | PokemonPage, prerender |
| `pokemonPage.count` | <b>{n}</b> 枚の絵が集まっています | PokemonPage, prerender |
| `pokemonPage.introRegion` | {region}地方で初登場した | PokemonPage, prerender |
| `pokemonPage.intro` | {region}「{name}」を、参加者のみんながお手本を思い出しながら手描きした絵です。バトンの中で描かれた絵を開くと、前後のポケモンとのつながりも見られます。 | PokemonPage, prerender |
| `pokemonPage.startFirst` | 最初の1枚を描いてバトンを始める | PokemonPage |
| `pokemonPage.start` | ここから新しいバトンを始める | PokemonPage |
| `pokemonPage.empty` | まだ誰も描いていません | PokemonPage, prerender |

## ずかん

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `dexPage.posted` | {total}匹中 <b>{n}</b>匹に投稿があります。 | DexPage |
| `dexPage.search` | 名前・図鑑番号で探す | DexPage |
| `dexPage.searchLabel` | 名前で検索 | DexPage |
| `dexPage.region` | 地方 | DexPage |
| `dexPage.allRegions` | すべての地方 | DexPage |
| `dexPage.onlyEmpty` | まだ投稿がないものだけ | DexPage |
| `dexPage.none` | 見つかりませんでした | DexPage |
| `dexPage.count` | {n}枚 | DexPage |
| `dexPage.unposted` | 未 | DexPage |

## 一覧（迷子のバトン・最近の投稿）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `listPage.batonsLead` | しばらく続きが描かれていないバトンです。絵を開いて、画面の下のボタンから続きを描けます。 | ListPage |
| `listPage.recentEmpty` | まだ投稿がありません | ListPage |
| `listPage.holesNote` | 途中の絵が削除されたバトンです。抜けたポケモンを描くと、その絵の代わりに入ってバトンがまたつながります。 | ListPage |

## 遊び方

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `about.title` | 遊び方 | GuidePages, pages |
| `about.heading` | {site} の遊び方 | GuidePages, prerender |
| `about.intro` | {site}（ポケバトン）は、ポケモンを1匹ずつ手描きして、次の人へわたしていく「お絵描きバトン」です。スマホでもパソコンでも、ブラウザだけで遊べます。 | GuidePages, prerender |
| `about.step1` | 1. バトンを選ぶ | GuidePages, prerender |
| `about.step1Body` | ホームの「つづきからはじめる」から、気になる絵を開いてください。画面の下にある「〇〇を描く」ボタンを押すと、その絵の続きを描けます。しばらく続きが描かれていないバトンや、途中の絵が削除されて穴があいたバトンは「<batons>迷子のバトン</batons>」に集まっているので、ここから助けに行くのもおすすめです。 | GuidePages, prerender |
| `about.step1New` | 新しくバトンを始めるときは、ホームの「さいしょからはじめる」から1匹目を描きます。 | GuidePages, prerender |
| `about.step2` | 2. 絵を描く | GuidePages, prerender |
| `about.step2Body` | お題のポケモンを、思い出しながら描いてみましょう。時間制限はありません。描きかけの絵はブラウザに自動で保存されるので、ページを閉じても続きから描けます。 | GuidePages, prerender |
| `about.tip1` | ペンの太さ・濃さ・色、塗りつぶし、スポイト、やり直しが使えます。 | GuidePages, prerender |
| `about.tip2` | 2本指（パソコンではホイール）で拡大・縮小・移動ができます。 | GuidePages, prerender |
| `about.tip3` | Apple Pencil などのペンだけで描く「ペン専用モード」もあります。 | GuidePages, prerender |
| `about.tip4` | 「大きさ」ボタンで、描いたもの全体を縮小・移動してスペースを作れます。 | GuidePages, prerender |
| `about.step3` | 3. 投稿して、バトンをわたす | GuidePages, prerender |
| `about.step3Body` | 投稿すると、次のポケモンの名前が入った共有リンクができます。X（旧Twitter）や LINE で友だちに送って、続きを描いてもらいましょう。同じ絵から何人も続きを描いた場合は、バトンが枝分かれします。いちばん長くつながったバトンはホームに表示されます。 | GuidePages, prerender |
| `about.modes` | モード（順番の決め方） | GuidePages, prerender |
| `about.regionMode` | <b>地方図鑑</b>：カントーからパルデアまで、その地方で初登場したポケモンを図鑑番号順に | GuidePages, prerender |
| `about.modesNote` | バトンの途中でモードは変わりません。始めた人が選んだモードが最後まで引き継がれます。 | GuidePages, prerender |
| `about.memory` | うろ覚えモード | GuidePages, prerender |
| `about.memoryBody` | お手本を見ずに、記憶だけで描くモードです。うろ覚えで描いた絵には「うろ覚え」のタグが付きます。 | GuidePages, prerender |
| `about.manners` | みんなで気持ちよく遊ぶために | GuidePages, prerender |
| `about.manner1` | 公式の画像をなぞったり写したりした絵は投稿しないでください。 | GuidePages, prerender |
| `about.manner2` | 名前・住所・学校名などの個人情報は書かないでください。 | GuidePages, prerender |
| `about.manner3` | いやな気持ちになる絵を見つけたら、絵のページの「この投稿を通報する」から知らせてください。 | GuidePages, prerender |
| `about.manner4` | 自分が投稿した絵は、投稿したブラウザから絵のページを開くと「自分の絵を削除する」で消すことができます。 | GuidePages, prerender |
| `about.more` | くわしくは<terms>利用規約</terms>と<faq>よくある質問</faq>をご覧ください。 | GuidePages, prerender |
| `about.operator` | 運営者について | GuidePages, prerender |
| `about.operatorBody` | {site}は、非公式のファンサイトです。公式の画像やロゴは使用していません。運営費をまかなうため、ページの一部に広告を表示しています。 | GuidePages, prerender |
| `about.contact` | お問い合わせ・削除のご依頼・権利者の方からのご連絡は、<contact>お問い合わせ窓口</contact>からお願いします。 | GuidePages, prerender |

## よくある質問

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `faq.title` | よくある質問 | GuidePages, prerender, pages |
| `faq.q` | Q. {q} | GuidePages, prerender |
| `faq.cost.q` | お金はかかりますか？ | GuidePages, prerender |
| `faq.cost.a` | かかりません。会員登録も必要ありません。 | GuidePages, prerender |
| `faq.skill.q` | 絵が下手でも参加していいですか？ | GuidePages, prerender |
| `faq.skill.a` | もちろんです。うろ覚えの絵や、ちょっとふしぎな絵もバトンの楽しさのひとつです。思い出しながら、気軽に描いてみてください。 | GuidePages, prerender |
| `faq.which.q` | どのポケモンを描けばいいかわかりません | GuidePages, prerender |
| `faq.which.a` | 絵のページの下にあるボタンに、次に描くポケモンの名前が出ています。姿を確かめたいときは、絵のページにある公式「ポケモンずかん」へのリンクを開いてください。 | GuidePages, prerender |
| `faq.branch.q` | 同じ絵の続きを、ほかの人も描いていました | GuidePages, prerender |
| `faq.branch.a` | 問題ありません。同じ絵から何人も続きを描くと、バトンが枝分かれします。それぞれの枝がゴールを目指します。 | GuidePages, prerender |
| `faq.draft.q` | 描いている途中でページを閉じてしまいました | GuidePages, prerender |
| `faq.draft.a` | 描きかけの絵はブラウザに自動で保存されています。同じお題の「描く」ボタンを押すと、続きから描くことができます。 | GuidePages, prerender |
| `faq.delete.q` | 投稿した絵を消したい | GuidePages, prerender |
| `faq.delete.a` | 投稿したときと同じブラウザで絵のページを開き、「自分の絵を削除する」を押してください。ブラウザのデータを消した場合などでボタンが出ないときは、絵のURLを添えて<contact>お問い合わせ窓口</contact>にご連絡ください。 | GuidePages, prerender |
| `faq.updates.q` | 自分の絵に続きが描かれたか知りたい | GuidePages, prerender |
| `faq.updates.a` | 投稿したときと同じブラウザでサイトを開くと、ページの上に「あなたの絵に続きが描かれました」と表示されます。 | GuidePages, prerender |
| `faq.hidden.q` | 絵が見られなくなりました（「非表示」になっています） | GuidePages, prerender |
| `faq.hidden.a` | その絵を見た人の数に対して通報が一定の割合をこえると、自動で非表示になります。運営者が確認して、問題がなければもとに戻します。後ろに続きの絵がある場合は、つながりに「確認中」と表示され、ほかの人が代わりに描くことはできません。 | GuidePages, prerender |
| `faq.hole.q` | バトンの途中に「？」の穴があいています | GuidePages, prerender |
| `faq.hole.a` | 途中の絵が削除されたところです。「〇〇を描いて埋める」から抜けたポケモンを描くと、その絵の代わりに入って、後ろの絵とまたつながります（「代打」のタグが付きます）。穴があいたバトンは<batons>迷子のバトン</batons>のページにまとまっています。 | GuidePages, prerender |
| `faq.nickname.q` | ニックネームは必要ですか？ | GuidePages, prerender |
| `faq.nickname.a` | なくても投稿できます。ニックネームを入れない場合は「名無し」と表示されます。本名は入れないでください。 | GuidePages, prerender |
| `faq.stream.q` | 配信や動画で使ってもいいですか？ | GuidePages, prerender |
| `faq.stream.a` | 自由にご利用いただけます。申請等は不要です。 | GuidePages, prerender |
| `faq.official.q` | 公式のサイトですか？ | GuidePages, prerender |
| `faq.official.a` | いいえ。非公式のファンサイトで、株式会社ポケモン、任天堂、クリーチャーズ、ゲームフリークとは関係ありません。 | GuidePages, prerender |
| `faq.ads.q` | 広告が出るのはなぜですか？ | GuidePages, prerender |
| `faq.ads.a` | サーバーなどの運営費をまかなうためです。絵を描いている最中の画面や、通報があった絵のページなどには広告を出していません。 | GuidePages, prerender |

## 1日のまとめ（紹介画像）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `daily.title` | {m}月{d}日のバトン | DailyPage, pages |
| `daily.prev` | ← 前の日 | DailyPage |
| `daily.next` | 次の日 → | DailyPage |
| `daily.none` | この日は新しい絵がありませんでした。 | DailyPage |
| `daily.stats` | この日は{people}人が、{n}枚の絵をつなぎました。 | DailyPage |
| `daily.picks` | この日の絵 | DailyPage |
| `daily.picksTop` | この日の人気の絵（{n}枚） | DailyPage |
| `daily.more` | 最近の絵をもっと見る | DailyPage |
| `daily.making` | 紹介画像を作っています… | DailyPage |
| `daily.alt` | {m}月{d}日のまとめの画像 | DailyPage |
| `daily.shareText` | {m}月{d}日は{n}枚の絵がつながりました！ | DailyPage |
| `daily.dateTag` | {m}月{d}日のバトン | dailyImage |
| `daily.imgHead` | {n}枚の絵がつながりました！ | dailyImage |
| `daily.imgPeople` | {n}人が参加 | dailyImage |
| `daily.imgLongest` | いちばん長いバトン {n}匹 | dailyImage |
| `daily.imgProgress` | 描かれたポケモン {posted}/{total} | dailyImage |
| `daily.imgTop` | 人気の{n}枚を掲載 | dailyImage |
| `daily.shareTop` | いちばん人気は「{name}」 | DailyPage |
| `daily.pick` | 画像に入れる絵を選ぶ | DailyPage |
| `daily.pickDone` | 選び終わる | DailyPage |
| `daily.pickNote` | タップした絵を画像から外します（もう一度タップで戻す）。サイトの絵はそのままです。 | DailyPage |
| `daily.pickOut` | 外した絵：{n}枚 | DailyPage |
| `daily.imgHoles` | 代わりに描いてくれる人を募集中の穴が {n}か所あります | dailyImage |
| `daily.imgFoot` | 前の人の絵の続きを描いて、みんなで1025匹つなごう | dailyImage |
| `daily.link` | 📅 きのうのまとめ（紹介画像） | HomePage |

## 利用規約・プライバシーポリシー

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `terms.title` | 利用規約 | LegalPages |
| `terms.intro` | この利用規約（以下「本規約」といいます）は、「{site}」（以下「本サイト」といいます）の利用条件を定めるものです。本サイトを利用する方（以下「利用者」といいます）は、本規約に同意したうえで本サイトを利用するものとします。本サイトに絵を投稿した時点で、本規約に同意したものとみなします。 |  |
| `terms.1.title` | 第1条（本サイトについて） |  |
| `terms.1.2` | 本サイトは、利用者が手描きしたポケモンのイラストを、所定の順番に従ってリレー形式でつないでいくファン活動の場です。 |  |
| `terms.1.3` | 本サイトは、公式の画像、ロゴ及びフォントを使用していません。本サイトがポケモンについて扱う情報は、名称及び全国図鑑番号に限られます。 |  |
| `terms.2.title` | 第2条（投稿） |  |
| `terms.2.1` | 利用者が本サイトに投稿できるのは、本サイトのお絵描き機能で描いた画像に限られます。 |  |
| `terms.2.2` | 新しいバトンを始める利用者は、そのバトンの順番（モード）及びうろ覚えのバトンとするか否かを選択できます。バトンの続きを投稿する利用者は、これらを変更できません。 |  |
| `terms.2.3` | 投稿にはニックネームを付けることができます。ニックネームに個人を特定できる情報を入力しないでください。 |  |
| `terms.3.title` | 第3条（投稿の権利） |  |
| `terms.3.1` | 投稿された絵の著作権は、投稿者に帰属します。 |  |
| `terms.3.2` | 投稿者は運営者に対し、投稿された絵を次の目的で利用すること（複製、公衆送信、及びこれらに必要な範囲での改変（縮小、切り抜き、複数の絵を並べた画像の作成、形式の変換等）を含みます）を、無償かつ非独占的に許諾するものとします。(1) 本サイト上での表示、(2) SNS等での共有用画像（OGP画像）、(3) 運営者のSNSアカウント、動画その他の媒体における本サイトの紹介及び宣伝。 |  |
| `terms.3.3` | 運営者は、前項(3)の利用にあたり、可能な範囲で投稿時のニックネームを表示します。運営者は、投稿された絵を商品の販売その他本サイトの紹介及び宣伝以外の営利目的に利用しません。 |  |
| `terms.3.4` | 投稿が削除された後は、運営者は当該絵を新たに第2項(3)の目的で利用しません。削除前に掲載したものは、削除の依頼があれば可能な範囲で取り下げます。 |  |
| `terms.3.5` | 投稿者は、投稿する絵が自ら描いたものであり、第三者の権利を侵害しないことを保証するものとします。 |  |
| `terms.3.6` | ポケットモンスターに関連する著作物その他の財産に基づく二次的な創作物については、株式会社ポケモン及びその関連会社、任天堂株式会社、株式会社クリーチャーズ、株式会社ゲームフリーク等の権利者が定める規約等により、当該権利者に対して当該創作物の利用（複製、配信、改変、二次的な創作物の作成等を含みます）が無償、無期限かつ取消不能に許諾されたものとして扱われる場合があります。投稿者は、これを了承のうえで投稿するものとします。 |  |
| `terms.4.title` | 第4条（投稿の削除） |  |
| `terms.4.1` | 投稿者は、投稿に使用したブラウザから、自らの投稿を削除することができます。当該ブラウザのデータを消去した等の理由により削除できない場合は、第11条の窓口に連絡してください。 |  |
| `terms.4.2` | 削除された絵は直ちに公開されなくなります。ただし、不正な利用への対応のため、運営者は削除された絵を一定期間保管することがあります。 |  |
| `terms.4.3` | 運営者は、投稿が本規約に違反すると判断した場合その他運営上必要と判断した場合、事前の通知なく、当該投稿を非表示又は削除できるものとします。 |  |
| `terms.4.4` | 後ろに続きの絵がある絵が削除された場合、その絵はバトンのつながりの表示において「削除済み」と表示され、ほかの利用者がその位置に代わりの絵を描くことができます。後ろに続きの絵がある絵が非表示となった場合は、運営者の確認が終わるまで「確認中」と表示されます。後ろに続きの絵がない絵が削除又は非表示となった場合は、つながりの表示から外れます。 |  |
| `terms.5.title` | 第5条（通報） |  |
| `terms.5.1` | 利用者は、本規約に違反するおそれのある投稿を、各投稿の通報機能により運営者に知らせることができます。 |  |
| `terms.5.2` | 一定数の異なる利用者から通報された投稿は、運営者の確認を待たずに自動的に非表示となる場合があります。運営者は、確認のうえ当該投稿を再び表示するか、削除します。 |  |
| `terms.6.title` | 第6条（禁止事項） |  |
| `terms.6.lead` | 利用者は、次の行為をしてはなりません。 |  |
| `terms.6.1` | 性的な表現、暴力的又はグロテスクな表現を含む絵の投稿 |  |
| `terms.6.2` | 公式の画像又は他人の絵の複写、トレースその他第三者の著作権その他の権利を侵害する行為 |  |
| `terms.6.3` | 個人情報（氏名、住所、学校名、連絡先等）の掲載 |  |
| `terms.6.4` | 広告、宣伝、勧誘その他営利を目的とする投稿、及びURLの掲載 |  |
| `terms.6.5` | 他人を誹謗中傷する表現、差別的な表現 |  |
| `terms.6.6` | 機械的な大量投稿、いいね又は通報の不正な操作その他本サイトの運営を妨げる行為 |  |
| `terms.6.7` | 本サイトが公式のサービスであると誤認させる行為 |  |
| `terms.6.8` | 法令又は公序良俗に違反する行為 |  |
| `terms.7.title` | 第7条（未成年者の利用） |  |
| `terms.7.lead` | 未成年者は、親権者その他の法定代理人の同意を得たうえで本サイトを利用してください。 |  |
| `terms.8.title` | 第8条（広告） |  |
| `terms.8.lead` | 本サイトには、第三者が配信する広告が表示される場合があります。本サイトの利用に料金はかかりません。 |  |
| `terms.9.title` | 第9条（サービスの変更・停止） |  |
| `terms.9.lead` | 運営者は、事前の通知なく、本サイトの内容の変更、提供の一時停止又は終了をすることができるものとします。 |  |
| `terms.10.title` | 第10条（免責） |  |
| `terms.10.1` | 運営者は、本サイトの利用に関して利用者に生じた損害について、運営者の故意又は重大な過失による場合を除き、責任を負いません。 |  |
| `terms.10.2` | 運営者は、利用者間又は利用者と第三者との間で生じた紛争について、責任を負いません。 |  |
| `terms.11.title` | 第11条（お問い合わせ・削除依頼・権利者の方へ） |  |
| `terms.11.lead` | 投稿の削除依頼及び権利者の方からのご連絡は、次の窓口で受け付けます。権利者の方からのご連絡には速やかに対応し、必要に応じて本サイトの提供を停止します。 |  |
| `terms.12.title` | 第12条（規約の変更） |  |
| `terms.12.lead` | 運営者は、必要と判断した場合、本規約を変更できるものとします。変更後の本規約は、本サイトに掲載した時点から効力を生じます。 |  |
| `privacy.title` | プライバシーポリシー | LegalPages |
| `privacy.intro` | 「{site}」（以下「本サイト」といいます）における利用者情報の取扱いについて、次のとおり定めます。 |  |
| `privacy.1.title` | 1. 取得する情報 |  |
| `privacy.1.1` | <b>投稿に関する情報</b>：投稿された絵、ニックネーム（任意）、投稿日時、バトンのモード及びうろ覚えのバトンか否か。 |  |
| `privacy.1.2` | <b>匿名識別子</b>：初回の利用時に利用者のブラウザ内で無作為な文字列を生成します。本サイトのサーバーには、この文字列を不可逆に変換した値（ハッシュ値）のみを保存し、元の文字列は保存しません。この値は、氏名、メールアドレス等の情報と結び付けていません。 |  |
| `privacy.1.3` | <b>通報・いいねの情報</b>：通報の理由、通報及びいいねを行った利用者の匿名識別子のハッシュ値、日時。 |  |
| `privacy.1.4` | <b>閲覧数</b>：投稿ごとの閲覧回数（誰が閲覧したかは記録しません）。閲覧数の水増しを防ぐため、IPアドレスを不可逆に変換した値を、最長で約1日保存します。 |  |
| `privacy.1.5` | <b>アクセスに関する情報</b>：本サイトは Cloudflare, Inc. のサービス上で運営しており、通信の処理に伴い、IPアドレス、ブラウザの種類、アクセス日時等が同社のシステムで処理及び記録される場合があります。 |  |
| `privacy.1.6` | <b>アクセス解析</b>：本サイトは、利用状況を把握してサイトを改善するため、Cloudflare Web Analytics を利用する場合があります。このサービスは Cookie を使用せず、個人を特定する情報を収集しません。 |  |
| `privacy.2.title` | 2. 利用者のブラウザに保存する情報 |  |
| `privacy.2.lead` | 本サイトは、利用者のブラウザ（localStorage）に、匿名識別子、ニックネーム、描きかけの絵（下書き）、いいねした投稿、描画ツールの設定、選択したモード等を保存します。これらのうちサーバーに送信されるのは、投稿、通報及びいいねの際の匿名識別子並びに投稿内容のみです。 |  |
| `privacy.3.title` | 3. 利用目的 |  |
| `privacy.3.1` | 投稿の表示及びバトンのつながりの管理 |  |
| `privacy.3.2` | 通報及びいいねの重複の防止 |  |
| `privacy.3.3` | 不適切な投稿への対応その他本サイトの運営及び安全の確保 |  |
| `privacy.4.title` | 4. 外部サービスの利用 |  |
| `privacy.4.1` | <b>Cloudflare Turnstile</b>：投稿時にボットによる操作かどうかを判定するために利用します。判定のため、ブラウザの情報及びIPアドレスが Cloudflare, Inc. に送信されます。 |  |
| `privacy.4.2` | <b>広告配信</b>：本サイトでは、第三者配信の広告サービス（Google AdSense）を利用する場合があります。広告配信事業者は、利用者の興味に応じた広告を表示するために Cookie を使用することがあります。Cookie を無効にする方法及びパーソナライズ広告を無効にする方法は、<ads>Google のポリシーと規約</ads>をご確認ください。 |  |
| `privacy.4.3` | <b>共有機能</b>：X、LINE 等への共有ボタンを押した場合、各サービスのページが開き、各社の定めに従って情報が取り扱われます。 |  |
| `privacy.5.title` | 5. 第三者への提供 |  |
| `privacy.5.lead` | 本サイトは、法令に基づく場合を除き、取得した情報を第三者に提供しません。 |  |
| `privacy.6.title` | 6. 削除等のご依頼 |  |
| `privacy.6.lead` | 投稿者は、投稿に使用したブラウザから自らの投稿を削除できます。それ以外の削除等のご依頼は、本サイトが利用者を特定する情報を保有していないため、対象の投稿のURLを添えて次の窓口までご連絡ください。 |  |
| `privacy.7.title` | 7. 改定 |  |
| `privacy.7.lead` | 本ポリシーは、必要に応じて改定することがあります。改定後の内容は、本サイトに掲載した時点から効力を生じます。 |  |
| `legal.enacted` | 制定：{date} | LegalPages, prerender |
| `legal.revised` | 改定：{date} | LegalPages, prerender |
| `legal.mail` | メール：{email} | LegalPages, prerender |
| `legal.noContact` | （連絡先は準備中です） | LegalPages, prerender |
| `legal.adsUrl` | https://policies.google.com/technologies/ads?hl=ja | LegalPages, prerender |
| `notFound.title` | ページが見つかりません | LegalPages |
| `notFound.body` | ページが見つかりません。 | LegalPages |

## エラーメッセージ（サーバー）

| キー | 文言 | 使っている場所 |
| --- | --- | --- |
| `err.misconfigured` | サーバー設定エラー（TOKEN_PEPPER） | api |
| `err.noToken` | 匿名トークンがありません。ページを再読み込みしてください | api |
| `err.notFound` | ポケモンが見つかりません | api, relay |
| `err.notFound2` | このバトンは見つかりません | api |
| `err.notFound3` | この絵は見られなくなりました | api |
| `err.notFound4` | このバトンは見つからないか、無効になっています | api |
| `err.chainEnd` | このバトンはゴールに到達しています | api, relay |
| `err.dailyNotFound` | この日のまとめは見られません | api |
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
| `err.parentUnavailable2` | このバトンは無効になっています | relay |
| `err.underReview` | この絵は通報を受けて確認中のため、まだ代わりに描くことはできません | relay |
| `err.badPokemon` | ポケモンを選んでください | relay |
| `err.postLimit` | たくさん描いてくれてありがとう！ 少し休んで、1時間ほどしてからまた投稿してください | relay |
| `err.postLimit2` | この回線からの投稿が多すぎます。1時間ほどしてからまた投稿してください | relay |
| `err.dailyLimit` | 今日の投稿の受付は終了しました。明日（0時以降）また投稿してください。絵は見られます | relay |
| `err.badOgpPrefix` | 共有用画像: {error} | api |
| `err.notStartable` | ここからは描き始められません | relay |
| `err.maintenance` | メンテナンス中です | app |
| `err.internal` | サーバーでエラーが発生しました | app |
| `err.dbBusy` | データのバックアップ中です。1分ほどしてから、もう一度お試しください（描きかけの絵は残っています） | app |
| `start.noTheme` | このモードはありません | relay |
| `start.inactive` | このポケモンは現在お題に含まれていません | relay |
| `start.preparing` | このモードは準備中です | relay |
| `start.fromFirst` | バトンは1匹目の「{name}」から始まります。共有リンクから参加するか、迷子のバトンの続きを描いてください | relay |
| `start.taken` | このポケモンにはもう投稿があります。共有リンクからバトンに参加してください | relay |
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
| `meta.chainTitle` | 「{first}」から始まった{n}匹のバトン | pages |
| `meta.chainTitleGoal` | 「{first}」から「{last}」まで{n}匹つながってゴール！ | pages |
| `meta.chainDesc` | {theme}のバトン。いまの先頭は{n}匹目の「{last}」。続きを描いてつなごう！ | pages |
| `meta.chainDescGoal` | {theme}のバトン。{n}匹の絵を最初から順に見られます。 | pages |
| `meta.dexDesc` | 1025匹のポケモンを図鑑番号順に。どのポケモンが描かれたか、みんなの手描きの絵を見られます。 | pages |
| `meta.recentDesc` | {site}に最近投稿された手描きのポケモンの絵。続きを描いてバトンをつなごう！ | pages |
| `meta.batonsDesc` | しばらく続きが描かれていないバトン。続きを描いて、もう一度つなげてください。 | pages |
| `meta.termsDesc` | {site}の利用規約。 | pages |
| `meta.privacyDesc` | {site}のプライバシーポリシー。 | pages |
| `meta.dailyDesc` | {m}月{d}日に{site}で描かれた絵のまとめ。 | pages |
| `meta.holeTitle` | {depth}匹目の「{name}」を描いてくれる人を探しています | pages |
| `meta.holeDesc` | バトンの{depth}匹目「{name}」の絵が抜けています。代わりに描いて、とぎれたバトンをつなげてください。 | pages |
| `meta.byNickname` | {nickname}さんが | pages |
| `meta.detailDesc` | {by}描いた「{name}」。{after} | pages |
| `meta.detailNext` | 次は「{next}」！ | pages |
| `meta.detailGoal` | ゴール！ | pages |
| `meta.pokemonTitle` | みんなの「{name}」の絵{count} | pages |
| `meta.pokemonCount` | （{n}枚） | pages |
| `meta.pokemonRegion` | （{region}地方） | pages |
| `meta.pokemonCountDesc` | が{n}枚 | pages |
| `meta.pokemonDesc` | No.{no} {name}{region}をみんなが手描きしたイラスト{count}。お絵描きバトンで描かれた{name}を並べて見比べよう。 | pages |
| `meta.aboutTitle` | 遊び方・運営者について | pages |
| `meta.aboutDesc` | {site}の遊び方。前の人の絵の続きとして次のポケモンを描き、みんなで1025匹つなぐお絵描きバトンです。 | pages |
| `meta.faqDesc` | {site}についてのよくある質問。参加方法、描きかけの絵、投稿の削除、通報と非表示、広告などについて。 | pages |
| `maintenance.title` | メンテナンス中 | pages |
| `maintenance.heading` | ただいまメンテナンス中です | pages |
| `maintenance.body` | しばらくしてからもう一度アクセスしてください。 | pages |
| `maintenance.contact` | お問い合わせ：{email} | pages |
