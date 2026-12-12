package com.ultraroge.tiga;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;

/**
 * 纯 WebView 外壳：把打包进 assets/www 的网页游戏当本地站点跑。
 *
 * 为什么不用 file:// —— 浏览器内核禁止从 file:// 加载 ES 模块，
 * 所以这里用一个假的 https 域名，由 shouldInterceptRequest 直接从 assets 读取，
 * 这样模块加载、fetch、localStorage 全部正常，而且不需要联网。
 */
public class MainActivity extends Activity {

    private static final String HOST = "appassets.local";

    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setBackgroundColor(0xFF06080E);
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        // 关键：不开启这两个开关，WebView 会忽略 <meta viewport>，
        // 按 980px 的桌面宽度渲染，媒体查询失效，手机上会挤成一团。
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);

        // 给网页一个口子：window.AndroidBridge.openExternal(url) → 系统浏览器
        webView.addJavascriptInterface(
                new Object() {
                    @JavascriptInterface
                    public void openExternal(String url) {
                        runOnUiThread(() -> openInBrowser(url));
                    }
                },
                "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            // 导航级拦截：非 appassets.local 的 http(s) 一律开系统浏览器
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (HOST.equals(url.getHost())) {
                    return false;
                }
                String scheme = url.getScheme() == null ? "" : url.getScheme();
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    openInBrowser(url.toString());
                    return true;
                }
                return false;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String host = request.getUrl().getHost();
                if (!HOST.equals(host)) {
                    return null;
                }
                String path = request.getUrl().getPath();
                if (path == null || path.isEmpty() || "/".equals(path)) {
                    path = "/index.html";
                }
                try {
                    InputStream in = getAssets().open("www" + path);
                    return new WebResourceResponse(mimeOf(path), "utf-8", in);
                } catch (IOException e) {
                    return new WebResourceResponse(
                            "text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), null);
                }
            }
        });

        webView.loadUrl("https://" + HOST + "/index.html");
    }

    /**
     * 网页里的外链（更新下载、Release 页面）必须丢给系统浏览器：
     * 直接在 WebView 里打开会把游戏页面顶掉，玩家回来就得重进。
     */
    private void openInBrowser(String url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {
            // 没有浏览器 / URL 非法：静默失败，游戏继续
        }
    }

    @Override
    public void onBackPressed() {
        finish();
    }

    private static String mimeOf(String path) {
        int dot = path.lastIndexOf('.');
        String ext = dot < 0 ? "" : path.substring(dot + 1).toLowerCase();
        switch (ext) {
            case "html":
                return "text/html";
            case "js":
            case "mjs":
                return "text/javascript";
            case "css":
                return "text/css";
            case "json":
                return "application/json";
            case "png":
                return "image/png";
            case "jpg":
            case "jpeg":
                return "image/jpeg";
            case "webp":
                return "image/webp";
            case "gif":
                return "image/gif";
            case "svg":
                return "image/svg+xml";
            case "woff":
                return "font/woff";
            case "woff2":
                return "font/woff2";
            default:
                return "application/octet-stream";
        }
    }
}
