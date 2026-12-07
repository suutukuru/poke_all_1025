#!/usr/bin/env bash
# 共有画像（キャンバスで描く画像）用の日本語フォントを作る。
# 描いた人の端末のフォントに頼ると、端末によっては中国語の字形や別の書体になるので、サイトからフォントを配る。
# 全部入りは1ウェイト3MB以上あるので、使う文字（ひらがな・カタカナ・英数字・記号と、辞書・テーマ・ポケモン名の文字）だけ抜き出す。
# 足りない字は端末のフォントで描かれる（大きく崩れることはない）。ポケモン名の CSV を変えたら作り直す。
#   使い方: pip install fonttools brotli && bash scripts/gen-canvas-fonts.sh <MPLUSRounded1c-Medium.ttf> <MPLUSRounded1c-ExtraBold.ttf> [pokemons.csv]
# フォントは https://fonts.google.com/specimen/M+PLUS+Rounded+1c （SIL OFL 1.1。public/fonts/OFL.txt）
set -euo pipefail
cd "$(dirname "$0")/.."
medium=$1 extrabold=$2 csv=${3:-data/pokemons.sample.csv}
chars=$(mktemp)
python3 - "$csv" "$chars" <<'PY'
import sys
txt = open("src/shared/i18n/ja.ts").read() + open("src/shared/themes.ts").read() + open(sys.argv[1]).read() + "♀♂・ー：！？「」『』（）＆＋－…〜←→↑↓★☆♪"
chars = {c for c in txt if ord(c) > 0x7F}
for a, b in [(0x20, 0x7F), (0x3000, 0x3040), (0x3040, 0x30A0), (0x30A0, 0x3100), (0xFF01, 0xFF5F)]:
    chars |= {chr(c) for c in range(a, b)}
open(sys.argv[2], "w").write("".join(sorted(chars)))
PY
pyftsubset "$medium" --text-file="$chars" --flavor=woff2 --layout-features='*' --no-hinting --output-file=public/fonts/pb-round-500.woff2
pyftsubset "$extrabold" --text-file="$chars" --flavor=woff2 --layout-features='*' --no-hinting --output-file=public/fonts/pb-round-800.woff2
rm "$chars"
ls -la public/fonts
