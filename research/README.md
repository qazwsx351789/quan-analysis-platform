# QuantLab 3.0 台股月頻研究

此目錄獨立於 Mac App。預設以當月成交金額與資料完整度篩選股票，再用 LightGBM 回歸預測下一持有期的截面百分位。另列 Ridge、12-1 動能、股票池等權及 0050。沒有下單功能。

## 先跑合成資料

在 research 目錄使用 Python 3.11 或 3.12，亦可用同目錄的 Colab 筆記本。CPU 即可。

```sh
python -m pip install -r requirements.txt
python -m unittest -v
python -c "from test_engine import demo; demo(40).to_csv('demo.csv',index=False)"
python engine.py demo.csv --universe 30 --top 5 --out results_demo
```

demo 使用隨機價格及工作日，代碼只作識別。若缺 LightGBM，明確指定 --ridge-only 可只跑線性模型及基準。

## 台股資料

1. 自備 prices.csv，欄位為 date,symbol,open,close,amount。日期 YYYY-MM-DD，股票代碼保留前導零。使用相同基準的還原開盤、收盤價與新台幣實際成交金額。必須有完整 0050 日線作交易日曆。應由 2013 年開始以供暖機，附當時所有符合條件的普通股，包含後來下市股票，勿加入其他 ETF。
2. 或在本機設定 FINMIND_TOKEN 環境變數，準備 symbols.txt，每行一個四位數普通股代碼。程式自動加入 0050。以下使用固定截止日，改為所需的資料日期。

```sh
python collect.py symbols.txt --end 2026-12-24
python engine.py prices.csv --universe 300 --top 20 --first 2019
```

[FinMind 還原行情](https://finmind.github.io/tutor/TaiwanMarket/Technical/#taiwanstockpriceadj) 需要 backer 或 sponsor 權限。每檔請求兩次，請留意配額。SQLite 依代碼和起迄日快取，同參數可續跑，--refresh 重抓。變更截止日會整段重抓以避免不同還原基準拼接。原始行情無成交或開收為零時視為不可交易。來源修訂、缺資料、成分資格與下市結算仍需自行核對，無法從現存股票清單重建完整歷史。

可選 --snapshots snapshots.csv。含 symbol,available 及 size,pe,pb,revenue_yoy,foreign,trust,margin_change 任意組合。每列應是當時完整快照，available 是資料已可用於收盤決策的首個台灣日期，盤後發布須延後。依代碼向後查找最近可用快照，未設有效期限，缺值給中性分數。勿用後來修訂數值回填。未提供時只使用 15 個價量與風險特徵。

## 驗證規格

- 先取具有足夠歷史的股票，按近 60 日平均成交金額選前 300。僅對當期股票池做截面排名，標籤為報酬名次除以當期股票數，平手取平均。等權持有預測前 20。
- 月底收盤形成訊號，次月首個交易日開盤進場，再下一月首個交易日開盤結算。缺少必要成交價就中止，需先釐清停牌或退市事件。未模擬漲跌停排隊、零股或市場衝擊。最新未完成持有期不會產生預測。
- 2015 年起擴展訓練窗，按進場年每年重訓。首筆測試訊號前排除一個完整訊號月，要求訓練交易已於訊號日前結束。固定參數，至少 24 個訓練月。不做樣本外選參。
- 依漂移後權重計算交易額。買賣各收 0.1425% 手續費、0.1% 滑價，股票賣出加 0.3%。費用按調倉前資產近似。0050 買入持有只收初始買入費用，所有策略期末按市值計價，無強制賣出。換手取買賣較大者，含首次投入。
- results 下 predictions.csv 是歷史預測與真實標籤，不能當即時訊號。monthly.csv 記錄持股與成本，wealth.csv 是扣費後淨值，yearly.csv 以進場年分組，summary.csv 報告年化複合報酬、年化波動、零無風險利率 Sharpe、月底最大回撤、平均換手與平均 Spearman RankIC，gross/net 是全期累計報酬。最後一年可能不完整。年化按每年 12 期。
- 本機診斷可依序執行 python smoke.py 和 python engine.py raw.csv --raw-smoke --top 3 --ridge-only。唯讀 Mac 既有資料庫，成交額以收盤價乘成交量近似，市場報酬用樣本平均代替，未還原且有存活者偏誤。results_smoke 僅供流程測試，禁止解讀為正式績效。

## 無 FinMind 帳號的試跑方式（Colab 預設）

在 tw_ml_colab.ipynb 選「全部執行」，保持 source 為 public。無須上傳檔案或設定金鑰。也可在 research 目錄安裝 requirements.txt 後執行：

```sh
python public_prices.py --end 2026-12-24
python engine.py pilot.csv --universe 10 --top 3 --out results_public
```

- [yfinance](https://github.com/ranaroussi/yfinance) 為非官方工具，僅供個人研究，請遵守資料使用條款。網路封鎖或限流可能中斷。相同起訖日重跑會沿用 public_cache 中已完成的代碼，--refresh 重抓。Colab 換執行環境後暫存會消失。
- 固定 16 檔上市股及 0050，從 2013 年開始。每月按近 60 日收盤價乘成交量的平均值選出 10 檔，再依模型持有前 3 檔。成交金額是近似值。固定股票清單具有存活者偏誤，無法代表全台股。此模式忽略 universe/top 欄位，無財報或籌碼特徵。
- 還原開盤價 = 開盤價 × Adj Close / Close。採供應商提供的歷史調整，尚未逐筆核對公司行動或修訂。0050 在 [2025 年 6 月 11–17 日暫停交易](https://www.twse.com.tw/zh/ETFortune/announcement?company=A00005&date=20250617&fund=0050&seq=1&type=other)，僅在其他個股有交易的日期補入不可交易標記。其他未解釋的基準缺日會中止。所有代碼同時缺漏的日期仍需用交易所日曆核對。
- 下載失敗不自動切換成模擬資料。可手動選 demo 測試運算環境，或用 csv 匯入已還原的完整資料。
