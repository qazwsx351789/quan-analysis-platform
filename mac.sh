#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
test -f QuantLab.html
bundle="QuantLab.app/Contents"
mkdir -p "$bundle/MacOS" "$bundle/Resources"
cp QuantLab.html "$bundle/Resources/"
cp Info.plist "$bundle/"
plist="$bundle/Info.plist"
if [[ -n "${BUILD_NUMBER:-}" ]]; then
  plutil -replace CFBundleVersion -string "$BUILD_NUMBER" "$plist"
  plutil -replace CFBundleShortVersionString -string "2.0.$BUILD_NUMBER" "$plist"
fi
compile=(xcrun swiftc -swift-version 5 -parse-as-library -O -target arm64-apple-macosx14.0 Mac.swift -o "$bundle/MacOS/QuantLab")
if [[ -n "${SPARKLE_DIR:-}" ]]; then
  test -n "$SPARKLE_PUBLIC_KEY"
  mkdir -p "$bundle/Frameworks"
  ditto "$SPARKLE_DIR/Sparkle.framework" "$bundle/Frameworks/Sparkle.framework"
  plutil -insert SUPublicEDKey -string "$SPARKLE_PUBLIC_KEY" "$plist"
  plutil -insert SUEnableAutomaticChecks -bool YES "$plist"
  plutil -insert SUFeedURL -string "https://github.com/qazwsx351789/quan-analysis-platform/releases/latest/download/appcast.xml" "$plist"
  "${compile[@]}" -D RELEASE_UPDATES -F "$bundle/Frameworks" -Xlinker -rpath -Xlinker @executable_path/../Frameworks
else
  "${compile[@]}"
fi
if [[ -n "${SIGN_ID:-}" ]]; then
  sign=(codesign --force --options runtime --timestamp --sign "$SIGN_ID")
  fw="$bundle/Frameworks/Sparkle.framework"
  for part in "$fw"/Versions/B/XPCServices/*.xpc "$fw/Versions/B/Updater.app" "$fw/Versions/B/Autoupdate" "$fw" QuantLab.app; do
    "${sign[@]}" "$part"
  done
else
  codesign --force --sign - QuantLab.app
fi
codesign --verify --strict QuantLab.app
ditto -c -k --keepParent QuantLab.app QuantLab-Mac-arm64.zip
