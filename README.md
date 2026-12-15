# -_-
台股策略研究室_量化分析平台

## 下載與安裝 · Apple Silicon

[下載 GitHub ZIP](https://github.com/qazwsx351789/-_-/archive/refs/heads/main.zip)，解壓縮，使用 Mac 終端機輸入 `cd ` 並拖入解壓後的資料夾，按 Return。安裝 Node.js 24 及 Apple Command Line Tools 後，執行：

    bash Install.command

第一次需連網下載套件及 FinMind 日線，成功後將 QuantLab.app 拖到「應用程式」即可離線使用快照。GitHub 的 ZIP 是原始碼，並非已簽章的安裝檔。若已有 QuantLab.html，不需安裝 Node.js，可直接用下方的 bash mac.sh。
私人研究用途。原網站獨立桌面版本，無須登入原站，不包含交易下單。研究紀錄保存在本機，與網站不同步。

## 直接使用
若已有 QuantLab.html，請解壓縮後直接用新版 Safari 或 Chrome 開啟。React、圖表和 8 檔快照皆已嵌入，可離線操作。行情快照截至 2026-04-28，12 月分析為 2015–2025。其他行情需網路與 FinMind 權限，若瀏覽器擋下跨來源請求，可在「資料與假設」匯入 CSV。金鑰僅在本頁記憶體中，查價時傳送至 FinMind。請勿將行情包或金鑰公開。

## 建立 Mac 應用程式
Apple Silicon，macOS 14 以上，需 Apple Command Line Tools。使用終端機進入解壓縮後的 QuantLab 資料夾，執行 bash mac.sh，成功後把 QuantLab.app 拖進「應用程式」。這是本機臨時簽署，未經 Apple 公證。從網路取得的成品可能被系統阻擋，建議由確認過的原始碼自行建置。

## 從原始碼重建
使用 Node 24，依序執行 npm ci、node data.mjs、npm test、npm run build。macOS 可再執行 npm run mac。若原始碼不含行情，data.mjs 會從 FinMind 取得 8 檔快照，受限於流量和授權；請勿重發原始行情。私有倉庫的預設分支若裝有本專案工作流程，可在 Actions 的 QuantLab Mac 手動執行並在成功後下載 Artifacts，未自動發行公開版本。

回測假設及除息處理依各頁說明；12 月股息僅適用內建歷史範圍。當期最佳組合有事後選擇偏誤，並非未來收益保證。
