import Cocoa
import WebKit
#if RELEASE_UPDATES
import Sparkle
#endif

@main
@MainActor
final class Lab: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate, WKScriptMessageHandlerWithReply {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true,
              let symbol = message.body as? String,
              ["2330","2454","2303","2412","3008","2395","2603","3037"].contains(symbol),
              let url = URL(string:"https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockPrice&data_id=\(symbol)&start_date=2010-11-23&end_date=2026-04-28")
        else { replyHandler(nil,"Invalid symbol"); return }
        Task { @MainActor in
            do {
                let (data,_) = try await URLSession.shared.data(for: URLRequest(url:url,timeoutInterval:45))
                replyHandler(String(decoding:data,as:UTF8.self),nil)
            } catch { replyHandler(nil,"Download failed") }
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
        item.submenu!.addItem(withTitle: "結束台股策略研究室", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let edit = menu.addItem(withTitle: "編輯", action: nil, keyEquivalent: "")
        edit.submenu = NSMenu()
        for (name,cmd,key) in [("複製","copy:","c"),("貼上","paste:","v"),("剪下","cut:","x"),("全選","selectAll:","a")] {
            edit.submenu!.addItem(withTitle:name,action:Selector(cmd),keyEquivalent:key)
        }
        NSApp.mainMenu = menu
        window = NSWindow(contentRect:NSMakeRect(0,0,1180,760),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        window.title = "台股策略研究室"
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
          return bits==='00'+'1'.repeat(3998);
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
        panel.begin { result in completionHandler(result == .OK ? panel.urls : nil) }
    }
}
