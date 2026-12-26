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

### 台股清單與自選股
「台股策略回測」預設開啟「台股清單」。可用代號、公司名稱、上市或上櫃、普通股或特別股或 ETF、產業交叉篩選。星號切換自選，儲存於此裝置的 localStorage，不上傳持股。自選股若不在新版名單仍可手動移除。

選「回測」帶入工作台，再選日期與「載入行情」。FinMind 的歷史涵蓋、授權與額度仍適用，必要時可匯入日線 CSV。切換標的保留使用者交易成本，ETF 請核對費率。外幣 ETF 依代號名稱尾碼顯示計價幣別，不換匯。已載入的行情可在盤查與週期工具選「工作台」。資料中心的背景更新仍只針對原有 8 檔，清單不新增財報覆蓋或批次下載。

內建 2026-12-24 快照共 2,399 個代號，包含上市與上櫃的普通股（含創新板）、特別股及 ETF。排除興櫃、TDR、權證、ETN 和不動產投資信託。快照以 [TWSE 和 TPEx 盤後開放資料彙整](https://github.com/u159753123-G/codex-taiwan-market-data/tree/783c314464ab96a2b2b8d36a26f2a343ff10fc1b) 的名稱、市場及代號為基礎，參照 [全市場代號](https://github.com/tbdavid2019/stock-index-api/tree/0356235aa149b10704c29e74c29d93e8f9a0b594) 補入四個未見於當日成交檔的代號。產業參考 [台股名錄](https://github.com/AlleninTaipei/tw-stock-list-fetcher/tree/7cdf2b17d22499f3b31554f12afc1e35ff69971d)、[ISIN 歷史資料](https://github.com/changtimwu/twse-dataset) 及公司公開資料，特別股缺產業時採同發行人普通股分類。部分新掛牌公司沿用較早分類。快照不保證當日可交易，不能用作歷史時點股票池。

「更新名單」讀取證交所 ISIN [上市](https://isin.twse.com.tw/isin/C_public.jsp?strMode=2) 及 [上櫃](https://isin.twse.com.tw/isin/C_public.jsp?strMode=4) 頁面，通過格式、重複代號及各市場類別數量檢查後才取代本機名錄。日期為成功查詢日。網路或格式異常時保留舊資料。

### 前 100 檔策略回測
台股、美股工作台預設「前 100 檔 · 自選股優先」。在策略庫選「使用這個策略」，設定日期、參數和成本，按「執行前 100 檔回測」。不需預先載入單檔。從台股清單直接點特定股票的「回測」或匯入單檔 CSV 則使用單檔模式，仍可切換回批次。美股也可以在工作台加入自選。

* 每市場按加入順序先取自選股，超過 100 取最早加入者，移除重加會排到最後。台股清單失效代號不列入。自選可含 ETF。其餘依成交金額遞減去重補入，台股限定上市櫃普通股，美股限定內建 S&P 500。各標的使用相同資金與費率，包含自選 ETF，請留意稅費及外幣設定。
* Mac 每個 UTC 日首次需要補入時讀取公開資料，當次程式內快取。台股用 [TWSE、TPEx 最新可用日成交金額](https://github.com/u159753123-G/codex-taiwan-market-data)，美股用 [Nasdaq 清單鏡像](https://github.com/JNewman-cell/Improved-US-Stock-Symbols) 的報價乘成交量估算，美股日期為名單讀取日，來源可能延遲。抓取失敗、涵蓋率低於 90% 或無原生橋接時用內建名單（台股 2026-12-24、美股 2026-12-17 擷取）。來源沒有資料的股票不參與補入。以當前自選及近期名單回看歷史會有前視與存活者偏誤。
* 固定股票池後逐檔載入，最多同時兩檔。相同日期、代號與還原模式在當次程式內按 UTC 日重用最近 120 份資料。碰到服務限額或連續六次載入失敗會停止。可手動停止，已完成者保留，失敗與未跑清單另列，不用其他股票遞補。重跑可重用已載行情。行情供應商可能另有限額。
* 榜單依扣費後區間報酬率由高至低，同報酬按代號排序，無成交者留在榜內。各股獨立回測，並非等權組合。點任一行即切換至同次運算的策略與買入持有曲線、績效與交易明細，無須再次連線。「回到排名」保留原搜尋條件。調整參數須重新執行。
