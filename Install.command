#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)'; then
  echo "請先安裝 Node.js 24 或更新版本：https://nodejs.org/"
  exit 1
fi
npm ci
node data.mjs
npm test
npm run build
if xcrun --find swiftc >/dev/null 2>&1; then
  npm run mac
  open QuantLab.app
else
  echo "沒有 Swift 編譯器，先開啟離線版。若要產生 .app，請安裝 Xcode Command Line Tools 後執行 bash mac.sh。"
  open QuantLab.html
fi
