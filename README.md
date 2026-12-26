## 美股策略回測
在 Mac App 選「美股策略回測」，輸入美股或 ETF 代號（如 NVDA、TSM、BRK.B、SPY），設定日期並按「載入行情」。按需向 Yahoo Finance 查詢美元日線，略過美東當天。調整模式將 OHLC 乘以 Adj Close / Close，成交量沿用來源。調整後價位、股數及成交為近似值。收盤價模式沿用來源報價，可能已反映分割。資料源為非官方介面，可能限流或變更，請依供應商條款使用。無法連線時可在美股「資料與假設」匯入 CSV。網頁版可能受跨來源限制。
 
工作台可比較 30 策略與同股買入持有。預設本金 USD 10,000、1 股、單邊滑價 0.05%，佣金、最低費用與賣出費率先設零供自行調整。未換匯，未模擬股息預扣或個人稅務。美股與台股的參數、研究紀錄分開。此版未擴充台股財報篩選、週期工具或背景同步。

# 台股策略研究室 × 衡析 FinLens 2.0

「財報選股 × 回測」讀取 FinLens 台灣快照（2330、2454）與 2022–25 年基本 EPS。可匯入財報與日線 CSV，暫存於當次頁面。各分頁分別保留狀態。EPS 參考：[台積電](https://investor.tsmc.com/english/annual-reports)、[聯發科](https://www.mediatek.com/hubfs/MediaTek%20Assets/Pdfs/ESG-Report-2025-CHT.pdf#page=61)。

預設負債比 <50%、累計營業現金流 >0、市值 >1000 億台幣、EPS 嚴格連增三年、扣費後冬季持有勝率 >70%。買入年份 2015–25 對應 11 個 12 月初至次年 4 月初的檔期。候選股以 30 組預設參數分別模擬，勝率分母含空手期，報酬為各期算術平均，非累計或年化。原始股價未還原權息；請自行核對匯入資料完整性。現況篩選後回看歷史有前視、存活及多重比較偏誤，非投資建議。

## 下載及更新
[下載 Mac 個人版](https://github.com/qazwsx351789/quan-analysis-platform/releases/latest/download/QuantLab-Mac-arm64.zip) · Apple Silicon macOS 14+。先匯出研究紀錄，退出舊版，解壓後移入「應用程式」。下載來源及 SHA256SUMS.txt 可在 [Releases](https://github.com/qazwsx351789/quan-analysis-platform/releases) 核對。預設採臨時簽章，未獲 Apple 公證。若不確定來源請勿開啟。首次需網路下載 FinMind 快照，未成功可重試或匯入資料。匯入資料不跨啟動保存。

無金鑰時啟動會向 GitHub 查詢最新版（只讀公開發行資訊），亦可選「檢查更新…」，有新版時需手動下載替換。HTML 不包含更新器。切換到 Sparkle 後仍須先手動安裝一次含更新器的版本。

## 維護者一次性設定
1. 每次推送 main 都會測試、編譯及發布。個人版無須 Apple 憑證。若只想使用通知功能，略過下列金鑰設定。限制可推送及修改工作流程的人員。
2. 使用 [Sparkle 官方工具](https://sparkle-project.org/documentation/) 在受信任的 Mac 執行 bin/generate_keys，使用 bin/generate_keys -x 安全路徑 匯出私鑰。保留鑰匙圈及私密備份。不要把私鑰或密碼提交到程式庫或傳到聊天。
3. 先於 [Actions Secrets](https://github.com/qazwsx351789/quan-analysis-platform/settings/secrets/actions) 設 SPARKLE_PRIVATE_KEY（匯出的字串），再到 [Actions Variables](https://github.com/qazwsx351789/quan-analysis-platform/settings/variables/actions) 設 SPARKLE_PUBLIC_KEY。免費版保留 ENABLE_RELEASE 未設定，重新跑 workflow 即可建立有更新簽章的版本。請勿輪換或移除已使用的金鑰。只有要進一步 Apple 公證才需加入 MAC_P12_BASE64（Developer ID Application 憑證及私鑰的 p12 轉 Base64）、MAC_P12_PASSWORD、APPLE_ID、APPLE_APP_PASSWORD（App 專用密碼）、APPLE_TEAM_ID，並依下步啟用。
4. 保護 main，限制可推送及變更工作流程的人員。確認編譯測試通過後將變數 ENABLE_RELEASE 設 true，從 Actions 手動 Run workflow 或推送 main；檢查簽章、公證、appcast.xml 和 ZIP。以兩個連續版本做真機更新測試。保持 bundle ID、簽章金鑰和 workflow 檔名不變。更名倉庫須調整 feed URL。
5. 公開建置使用 node build.mjs --public 不含原始日線。FinMind 或簽章步驟失敗不發布。

## 本機開發（無更新）
[原始碼 ZIP](https://github.com/qazwsx351789/quan-analysis-platform/archive/refs/heads/main.zip)。Node.js 24、Apple Command Line Tools，執行 bash Install.command。已有離線 QuantLab.html 可直接開啟，或 bash mac.sh 本機建置。測試：npm ci、node data.mjs、npm test、node screen.test.mjs、npm run build。


### S&P 500 成分股
美股工作台可展開「S&P 500 成分股」，按英文名稱、股票代號或 11 個產業篩選。點選後按「載入行情」。2026-12-23 快照涵蓋 500 家公司、503 個交易代號，原有清單去重後共 512 個建議標的。美股代號仍可手動輸入。此名單僅供選股，不會批次下載行情、不會自動更新，亦不可視為歷史成分股。

sp500.mjs 名單改編自 [Wikipedia 貢獻者](https://en.wikipedia.org/wiki/List_of_S%26P_500_companies) 與 [DataHub / datasets 快照](https://github.com/datasets/s-and-p-500-companies/blob/286a5b556d260bf5a23755c213080803f8184633/data/constituents.csv)，保留代號、公司名與產業，轉換股別標點、翻譯產業並排序。名單沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 授權。
