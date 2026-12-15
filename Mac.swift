import Cocoa
import WebKit

@main
@MainActor
final class Lab: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
    var window: NSWindow!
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
        item.submenu!.addItem(withTitle: "結束台股策略研究室", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let edit = menu.addItem(withTitle: "編輯", action: nil, keyEquivalent: "")
        edit.submenu = NSMenu()
        for (name,cmd,key) in [("複製","copy:","c"),("貼上","paste:","v"),("剪下","cut:","x"),("全選","selectAll:","a")] {
            edit.submenu!.addItem(withTitle:name,action:Selector(cmd),keyEquivalent:key)
        }
        NSApp.mainMenu = menu
        window = NSWindow(contentRect:NSMakeRect(0,0,1180,760),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        window.title = "台股策略研究室"
        let view = WKWebView(frame:window.contentView!.bounds)
        view.uiDelegate = self
        view.navigationDelegate = self
        window.contentView = view
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
        let file = Bundle.main.url(forResource:"QuantLab",withExtension:"html")!
        view.loadFileURL(file,allowingReadAccessTo:file)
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
