import Cocoa
import SQLite3
import WebKit
#if RELEASE_UPDATES
import Sparkle
#endif

@main
@MainActor
final class Lab: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate, WKScriptMessageHandlerWithReply {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame,
              message.frameInfo.request.url?.standardizedFileURL == Bundle.main.url(forResource:"QuantLab",withExtension:"html")?.standardizedFileURL,
              let payload = message.body as? [String:String], let symbol = payload["symbol"]
        else { replyHandler(nil,"Invalid request");return }
        if payload["op"] == "leaders" {
            let paths = ["TW":"u159753123-G/codex-taiwan-market-data/HEAD/data/market/codex_stock_prices_latest.json",
                         "US":"JNewman-cell/Improved-US-Stock-Symbols/HEAD/all/all_full_tickers.json"]
            guard let path = paths[symbol], let url = URL(string:"https://raw.githubusercontent.com/"+path)
            else { replyHandler(nil,"Invalid market");return }
            Task { @MainActor in
                do {
                    let req = URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:12)
                    let (bytes,res) = try await URLSession.shared.data(for:req)
                    guard let http = res as? HTTPURLResponse, http.statusCode == 200,
                          http.url?.host == url.host, bytes.count < 12000000 else { throw URLError(.badServerResponse) }
                    let payload = try JSONSerialization.jsonObject(with:bytes)
                    let result = try JSONSerialization.data(withJSONObject:["data":payload,
                        "date":String(ISO8601DateFormatter().string(from:Date()).prefix(10))])
                    replyHandler(String(decoding:result,as:UTF8.self),nil)
                } catch { replyHandler(nil,"Ranking source unavailable") }
            }
            return
        }
        if payload["op"] == "twDirectory" {
            guard ["2","4"].contains(symbol),
                  let url = URL(string:"https://isin.twse.com.tw/isin/C_public.jsp?strMode=\(symbol)")
            else { replyHandler(nil,"Invalid directory");return }
            Task { @MainActor in
                do {
                    let req = URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:25)
                    let (data,response) = try await URLSession.shared.data(for:req)
                    let big5 = String.Encoding(rawValue: CFStringConvertEncodingToNSStringEncoding(CFStringEncoding(CFStringEncodings.big5.rawValue)))
                    guard let http = response as? HTTPURLResponse, http.statusCode == 200,
                          http.url?.host == url.host, data.count < 32000000,
                          let html = String(data:data,encoding:.utf8) ?? String(data:data,encoding:big5)
                    else { throw URLError(.badServerResponse) }
                    replyHandler(html,nil)
                } catch { replyHandler(nil,"Directory download failed") }
            }
            return
        }
        if payload["op"] == "usChart" {
            guard symbol.range(of:"^[A-Z]{1,6}(-[A-Z])?$",options:.regularExpression) != nil,
                  let from = Int(payload["from"] ?? ""), let until = Int(payload["until"] ?? ""),
                  from >= 400000000, until > from, until <= 4133980800,
                  let url = URL(string:"https://query1.finance.yahoo.com/v8/finance/chart/\(symbol)?interval=1d&includeAdjustedClose=true&period1=\(from)&period2=\(until)")
            else { replyHandler(nil,"Invalid US query");return }
            Task { @MainActor in
                do {
                    var req = URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:25)
                    req.setValue("application/json",forHTTPHeaderField:"Accept")
                    req.setValue("QuantLab/1.0 (macOS)",forHTTPHeaderField:"User-Agent")
                    let (data,response) = try await URLSession.shared.data(for:req)
                    guard let http = response as? HTTPURLResponse, http.url?.host == url.host,
                          data.count < 16000000 else {throw URLError(.badServerResponse)}
                    if http.statusCode != 200 {replyHandler("{\"status\":\(http.statusCode)}",nil);return}
                    replyHandler(String(decoding:data,as:UTF8.self),nil)
                } catch { replyHandler(nil,"US download failed") }
            }
            return
        }
        guard symbol.range(of:"^[0-9A-Za-z]{4,8}$",options:.regularExpression) != nil
        else { replyHandler(nil,"Invalid request");return }
        if payload["op"] == "cache" {
            guard ["2330","2454","2303","2412","3008","2395","2603","3037"].contains(symbol),
                  let result = cache(symbol, payload["value"]) else { replyHandler(nil,"SQLite");return }
            replyHandler(result,nil);return
        }
        guard let dataset = payload["dataset"],
              ["Price","PriceAdj","InstitutionalInvestorsBuySell","MarketValue","MonthRevenue","BalanceSheet","FinancialStatements","CashFlowsStatement","DividendResult","SplitPrice"].contains(dataset),
              let start = payload["start"], let end = payload["end"],
              [start,end].allSatisfy({$0.range(of:"^[0-9]{4}-[0-9]{2}-[0-9]{2}$",options:.regularExpression) != nil}),
              let url = URL(string:"https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStock\(dataset)&data_id=\(symbol)&start_date=\(start)&end_date=\(end)")
        else { replyHandler(nil,"Invalid query"); return }
        Task { @MainActor in
            do {
                var req = URLRequest(url:url,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:25)
                if let token = payload["token"], !token.isEmpty { req.setValue("Bearer "+token,forHTTPHeaderField:"Authorization") }
                let (data,res) = try await URLSession.shared.data(for:req)
                guard let http = res as? HTTPURLResponse else {throw URLError(.badServerResponse)}
                if http.statusCode != 200 {replyHandler("{\"status\":\(http.statusCode)}",nil);return}
                replyHandler(String(decoding:data,as:UTF8.self),nil)
            } catch { replyHandler(nil,"Download failed") }
        }
    }
    func cache(_ key:String,_ value:String?) -> String? {
        let dir = (CommandLine.arguments.contains("--verify-engine") ? FileManager.default.temporaryDirectory.appendingPathComponent("quantlab-test-\(ProcessInfo.processInfo.processIdentifier)") : URL.applicationSupportDirectory.appendingPathComponent("QuantLab"))
        var db: OpaquePointer?
        var stmt: OpaquePointer?
        defer { sqlite3_finalize(stmt);sqlite3_close(db) }
        do {try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)} catch {return nil}
        guard sqlite3_open(dir.appendingPathComponent("market.sqlite").path,&db)==SQLITE_OK,
              sqlite3_exec(db,"CREATE TABLE IF NOT EXISTS market(symbol TEXT PRIMARY KEY,payload TEXT NOT NULL)",nil,nil,nil)==SQLITE_OK,
              sqlite3_prepare_v2(db,value == nil ? "SELECT payload FROM market WHERE symbol=?" : "INSERT OR REPLACE INTO market VALUES(?,?)",-1,&stmt,nil)==SQLITE_OK else {return nil}
        let copy = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
        guard sqlite3_bind_text(stmt,1,key,-1,copy)==SQLITE_OK else {return nil}
        if let json = value {
            guard json.utf8.count < 16000000,sqlite3_bind_text(stmt,2,json,-1,copy)==SQLITE_OK,sqlite3_step(stmt)==SQLITE_DONE else {return nil}
            return "ok"
        }
        switch sqlite3_step(stmt) {
        case SQLITE_ROW: return String(cString:sqlite3_column_text(stmt,0))
        case SQLITE_DONE: return "{}"
        default: return nil
        }
    }
    var window: NSWindow!
#if RELEASE_UPDATES
    private var updates: SPUStandardUpdaterController!
#else
    private var checking = false
    @objc private func checkNow(_ sender: Any?) { checkRelease(manual: true) }
    private func checkRelease(manual: Bool) {
        guard !checking else { return }
        checking = true
        Task { @MainActor in
            defer { checking = false }
            let repo = "qazwsx351789/quantlab-releases"
            let endpoint = URL(string: "https://api.github.com/repos/\(repo)/releases/latest")!
            let current = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "2.0.0"
            let alert = NSAlert()
            var newer = false
            do {
                let (bytes,response) = try await URLSession.shared.data(for: URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 12))
                struct Asset: Decodable { let name: String }
                struct Release: Decodable { let tag_name: String; let assets: [Asset] }
                guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
                let release = try JSONDecoder().decode(Release.self, from: bytes)
                let tag = release.tag_name
                guard tag.range(of: #"^v[0-9]+\.[0-9]+\.[0-9]+$"#, options: .regularExpression) != nil,
                      release.assets.contains(where: { $0.name == "QuantLab-Mac-arm64.zip" }) else { throw URLError(.cannotParseResponse) }
                newer = String(tag.dropFirst()).compare(current, options: .numeric) == .orderedDescending
                if !manual && !newer { return }
                alert.messageText = newer ? "發現新版 QuantLab \(tag)" : "已是最新版本 · \(current)"
                alert.informativeText = newer ? "目前版本 \(current)。請先匯出研究紀錄，再到 GitHub 下載。退出 App 後，將解壓縮的新版本移至「應用程式」取代舊版。" : "目前沒有可用更新。"
            } catch {
                if !manual { return }
                alert.messageText = "無法確認最新版"
                alert.informativeText = "目前版本 \(current)。請確認網路連線後再試。"
            }
            if newer { alert.addButton(withTitle: "前往 GitHub 下載") }
            alert.addButton(withTitle: newer ? "稍後" : "好")
            if alert.runModal() == .alertFirstButtonReturn && newer {
                NSWorkspace.shared.open(URL(string: "https://github.com/\(repo)/releases/latest")!)
            }
        }
    }
#endif
    static func main() {
        let app = NSApplication.shared
        let delegate = Lab()
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        withExtendedLifetime(delegate) { app.run() }
    }
    func applicationDidFinishLaunching(_ note: Notification) {
        let menu = NSMenu()
        let item = menu.addItem(withTitle: "QuantLab", action: nil, keyEquivalent: "")
        item.submenu = NSMenu()
#if RELEASE_UPDATES
        updates = SPUStandardUpdaterController(startingUpdater: true, updaterDelegate: nil, userDriverDelegate: nil)
        let check = item.submenu!.addItem(withTitle:"檢查更新…",action:#selector(SPUStandardUpdaterController.checkForUpdates(_:)),keyEquivalent:"")
        check.target = updates
#else
        let check = item.submenu!.addItem(withTitle:"檢查更新…",action:#selector(checkNow(_:)),keyEquivalent:"")
        check.target = self
#endif
        item.submenu!.addItem(withTitle: "結束台美股策略研究室", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let edit = menu.addItem(withTitle: "編輯", action: nil, keyEquivalent: "")
        edit.submenu = NSMenu()
        for (name,cmd,key) in [("複製","copy:","c"),("貼上","paste:","v"),("剪下","cut:","x"),("全選","selectAll:","a")] {
            edit.submenu!.addItem(withTitle:name,action:Selector(cmd),keyEquivalent:key)
        }
        NSApp.mainMenu = menu
        window = NSWindow(contentRect:NSMakeRect(0,0,1180,760),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        window.title = "台美股策略研究室"
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "historical")
        let view = WKWebView(frame:window.contentView!.bounds,configuration:config)
        view.uiDelegate = self
        view.navigationDelegate = self
        window.contentView = view
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
        let file = Bundle.main.url(forResource:"QuantLab",withExtension:"html")!
        view.loadFileURL(file,allowingReadAccessTo:file)
        if CommandLine.arguments.contains("--verify-engine") {
            guard cache("test","{}") == "ok",cache("test",nil) == "{}" else {exit(3)}
            DispatchQueue.main.asyncAfter(deadline:.now()+45) { exit(2) }
            return
        }
#if RELEASE_UPDATES
        updates.updater.checkForUpdatesInBackground()
#else
        checkRelease(manual: false)
#endif
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard CommandLine.arguments.contains("--verify-engine") else { return }
        let test = """
        (function(){
          const rows=Array.from({length:4000},(_,i)=>[i+1,i+2,i,100]).flat();
          const bits=prompt('ql.native.v1',JSON.stringify([0,2,3,9,2,0,70,...rows]));
          const swing=prompt('ql.native.v1',JSON.stringify([30,1,1,1,.1,.55,0,.7,.4,-1,.2,.7,.4,.1,.2]));
          const regimes=prompt('ql.native.v1',JSON.stringify([31,1,1,1,0,0,0,4,3,2,1,1,2,3,4,2,2,2,2]));
          return regimes==='UDR'&&swing==='10'&&bits==='00'+'1'.repeat(3998);
        })()
        """
        webView.evaluateJavaScript(test) { result,error in
            if let error = error { print(error) }
            exit((result as? Bool)==true ? 0 : 1)
        }
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        guard frame.isMainFrame, frame.request.url?.standardizedFileURL == Bundle.main.url(forResource:"QuantLab",withExtension:"html")?.standardizedFileURL,
              prompt == "ql.native.v1", let payload = defaultText, payload.utf8.count <= 2500000,
              let values = try? JSONDecoder().decode([Double].self, from: Data(payload.utf8)),
              (11...80007).contains(values.count), (values.count-7)%4 == 0
        else { completionHandler(nil); return }
        var result = [CChar](repeating:0,count:(values.count-7)/4+1)
        let count = ql_run(values,Int32(values.count),&result)
        completionHandler(count > 0 ? String(cString:result) : nil)
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        guard let url = action.request.url else {decisionHandler(.cancel);return}
        if action.targetFrame?.isMainFrame == false && ["about:srcdoc","about:blank"].contains(url.absoluteString) {
            decisionHandler(.allow)
            return
        }
        if url.scheme == "blob" {decisionHandler(.download);return}
        if url.scheme == "https" && action.navigationType == .linkActivated {NSWorkspace.shared.open(url)}
        decisionHandler(url.isFileURL ? .allow : .cancel)
    }
    func webView(_ webView:WKWebView,navigationAction:WKNavigationAction,didBecome download:WKDownload){download.delegate=self}
    func download(_ download:WKDownload,decideDestinationUsing response:URLResponse,suggestedFilename:String,completionHandler:@escaping(URL?)->Void){
        let panel=NSSavePanel()
        panel.nameFieldStringValue=suggestedFilename
        panel.begin { result in completionHandler(result == .OK ? panel.url : nil) }
    }
    func webView(_ webView:WKWebView,runOpenPanelWith parameters:WKOpenPanelParameters,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping([URL]?)->Void){
        let panel=NSOpenPanel()
        panel.allowsMultipleSelection=parameters.allowsMultipleSelection
        panel.begin { result in completionHandler(result == .OK ? panel.urls : nil) }
    }
}

