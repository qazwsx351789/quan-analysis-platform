# 台股策略研究室 × 衡析 FinLens 2.0

「財報選股 × 回測」讀取 FinLens 台灣快照（2330、2454）與 2022–25 年基本 EPS。可匯入財報與日線 CSV，暫存於當次頁面。各分頁分別保留狀態。EPS 參考：[台積電](https://investor.tsmc.com/english/annual-reports)、[聯發科](https://www.mediatek.com/hubfs/MediaTek%20Assets/Pdfs/ESG-Report-2025-CHT.pdf#page=61)。

預設負債比 <50%、累計營業現金流 >0、市值 >1000 億台幣、EPS 嚴格連增三年、扣費後冬季持有勝率 >70%。買入年份 2015–25 對應 11 個 12 月初至次年 4 月初的檔期。候選股以 30 組預設參數分別模擬，勝率分母含空手期，報酬為各期算術平均，非累計或年化。原始股價未還原權息；請自行核對匯入資料完整性。現況篩選後回看歷史有前視、存活及多重比較偏誤，非投資建議。

## 下載及更新
正式版須先完成下方設定。第一次從 [Releases](https://github.com/qazwsx351789/quan-analysis-platform/releases) 下載已公證的 QuantLab-Mac-arm64.zip，退出舊版，解壓後移入「應用程式」。Apple Silicon macOS 14+。新版啟動檢查 Sparkle 更新，也可選「檢查更新…」。舊版、HTML 和一般本機建置沒有更新器。首次使用正式版需網路下載 FinMind 快照，未成功可重試或匯入資料。更新前請匯出研究紀錄，匯入資料不跨啟動保存。

## 維護者一次性設定
1. 確認 .github/workflows/mac.yml 已位於 main，Actions 可執行。預設每次推送僅編譯測試，不發布。
2. 使用 [Sparkle 官方工具](https://sparkle-project.org/documentation/) 在受信任的 Mac 執行 bin/generate_keys，使用 bin/generate_keys -x 安全路徑 匯出私鑰。保留鑰匙圈及私密備份。不要把私鑰或密碼提交到程式庫或傳到聊天。
3. [Actions Variables](https://github.com/qazwsx351789/quan-analysis-platform/settings/variables/actions) 設 SPARKLE_PUBLIC_KEY。於 [Actions Secrets](https://github.com/qazwsx351789/quan-analysis-platform/settings/secrets/actions) 設 SPARKLE_PRIVATE_KEY（匯出的字串）、MAC_P12_BASE64（Developer ID Application 憑證及私鑰的 p12 轉 Base64）、MAC_P12_PASSWORD、APPLE_ID、APPLE_APP_PASSWORD（App 專用密碼）、APPLE_TEAM_ID。需要 Apple Developer Program。
4. 保護 main，限制可推送及變更工作流程的人員。確認編譯測試通過後將變數 ENABLE_RELEASE 設 true，從 Actions 手動 Run workflow 或推送 main；檢查簽章、公證、appcast.xml 和 ZIP。以兩個連續版本做真機更新測試。保持 bundle ID、簽章金鑰和 workflow 檔名不變。更名倉庫須調整 feed URL。
5. 公開建置使用 node build.mjs --public 不含原始日線。FinMind 或簽章步驟失敗不發布。

## 本機開發（無更新）
[原始碼 ZIP](https://github.com/qazwsx351789/quan-analysis-platform/archive/refs/heads/main.zip)。Node.js 24、Apple Command Line Tools，執行 bash Install.command。已有離線 QuantLab.html 可直接開啟，或 bash mac.sh 本機建置。測試：npm ci、node data.mjs、npm test、node screen.test.mjs、npm run build。
