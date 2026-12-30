package io.github.bismarkkoima.sumo;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.IOException;
import java.util.Map;

/** Shows the calculator, served from the APK's own assets. Nothing is loaded from the internet. */
public class MainActivity extends Activity {
    private static final String HOST = "sumo.invalid"; // a reserved name that can never be a real site
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html", "js", "text/javascript", "svg", "image/svg+xml", "png", "image/png",
            "woff2", "font/woff2", "webmanifest", "application/manifest+json");
    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.body));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // memories and history
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);           // key labels must fit their keys
        web.addJavascriptInterface(new Bridge(), "SumoApp");
        web.setWebViewClient(new Assets());

        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.body));
        frame.addView(web);
        if (Build.VERSION.SDK_INT >= 30) { // keep clear of the status bar, camera cut-out and gesture bar
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v, in) -> {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { ((FrameLayout) web.getParent()).removeView(web); web.destroy(); super.onDestroy(); }

    private class Bridge {
        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("SUMO", text)));
        }
    }

    private class Assets extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String path = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
            String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            if (HOST.equals(u.getHost()) && type != null) {
                try { return new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null, getAssets().open(path)); }
                catch (IOException ignored) { }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !HOST.equals(r.getUrl().getHost());
        }
    }
}
