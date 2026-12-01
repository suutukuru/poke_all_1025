# pokemons シードデータ

形式（UTF-8、ヘッダー行あり）：

```
order,dex,name,generation
```

| 列 | 内容 |
| --- | --- |
| order | お題の順番。楽曲「ポケモンオールスターズ1025」の歌詞に登場する順（1から連番） |
| dex | 全国図鑑番号（`pokemons.id`） |
| name | 日本語名 |
| generation | 世代（1〜9） |

- `pokemons.sample.csv` は開発用のサンプル。**order はダミー**（ピカチュウ=1 以外は歌詞順ではない）。
- 本番用の `pokemons.csv` は運営者が用意してこのディレクトリに置く。順番はこのCSVだけを正とし、コード側で推測・補完はしない。
- 任意で5列目 `is_active`（0/1、省略時1）を付けられる。
