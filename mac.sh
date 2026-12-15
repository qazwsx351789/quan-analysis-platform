#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
test -f QuantLab.html
bundle="QuantLab.app/Contents"
mkdir -p "$bundle/MacOS" "$bundle/Resources"
cp QuantLab.html "$bundle/Resources/"
cp Info.plist "$bundle/"
xcrun swiftc -swift-version 5 -parse-as-library -O -target arm64-apple-macosx14.0 Mac.swift -o "$bundle/MacOS/QuantLab"
codesign --force --sign - QuantLab.app
codesign --verify --strict QuantLab.app
ditto -c -k --keepParent QuantLab.app QuantLab-Mac-arm64.zip
