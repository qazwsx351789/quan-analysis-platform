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
#if RELEASE_UPDATES
        updates.updater.checkForUpdatesInBackground()
#endif
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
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
