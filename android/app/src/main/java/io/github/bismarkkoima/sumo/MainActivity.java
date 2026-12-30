package io.github.bismarkkoima.sumo;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.IOException;
import java.util.Map;

/** Shows the calculator, served from the APK's own assets. Nothing is loaded from the internet. */
public class MainActivity extends Activity {
    private static final String HOST = "sumo.invalid"; // a reserved name that can never be a real site
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html", "js", "text/javascript", "svg", "image/svg+xml", "png", "image/png",
            "woff2", "font/woff2", "webmanifest", "application/manifest+json");
    private FrameLayout frame;
    private WebView web;
    private long lastFailure = -300001;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.body));
        if (Build.VERSION.SDK_INT >= 30) { // keep clear of the status bar, camera cut-out and gesture bar
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v, in) -> {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        openPage();
    }

    private void openPage() {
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
        frame.addView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private void closePage() {
        if (web == null) return;
        frame.removeView(web);
        web.destroy();
        web = null;
    }

    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { closePage(); super.onDestroy(); }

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

        /** Android can stop the page's process, for example when memory is short. Reopen it rather than closing the app. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (v != web) return true;
            closePage();
            long now = SystemClock.elapsedRealtime();
            if (!d.didCrash() || now - lastFailure > 300000) openPage();
            else { // crashed twice within five minutes: say so instead of looping
                TextView t = new TextView(MainActivity.this);
                t.setText(R.string.page_failed);
                t.setTextSize(18);
                t.setGravity(android.view.Gravity.CENTER);
                t.setPadding(64, 64, 64, 64);
                t.setOnClickListener(x -> { frame.removeView(t); openPage(); });
                frame.addView(t);
            }
            if (d.didCrash()) lastFailure = now;
            return true;
        }
    }
}
