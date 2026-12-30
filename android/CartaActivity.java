package com.inderdrag.carta;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.view.View;
import java.io.IOException;
import java.io.ByteArrayInputStream;
import java.net.URLConnection;

public final class CartaActivity extends Activity {
    private WebView table;
    private static final String HOME = "https://carta.example/";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        table = new WebView(this);
        table.setBackgroundColor(0xff091914);
        WebSettings settings = table.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);
        table.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                String path = request.getUrl().getPath();
                if (url.startsWith(HOME) && path != null && !path.contains("..")) {
                    String mime = URLConnection.guessContentTypeFromName(path);
                    if (path.endsWith(".js")) mime = "application/javascript";
                    if (path.endsWith(".css")) mime = "text/css";
                    if (path.endsWith(".woff2")) mime = "font/woff2";
                    if (path.endsWith(".svg")) mime = "image/svg+xml";
                    try {
                        return new WebResourceResponse(mime, "UTF-8", getAssets().open(path.substring(1)));
                    } catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
        });
        setContentView(table);
        table.loadUrl(HOME + "index.html");
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
    }
    @Override public void onBackPressed() {
        table.evaluateJavascript("(()=>{const modal=document.querySelector('[aria-modal=true],.ambience-menu');if(modal){window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return true}const back=document.querySelector('.back-to-lobby button');if(back){back.click();return true}return false})()", value -> {
            if (!"true".equals(value)) finish();
        });
    }
    @Override protected void onPause() { table.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); table.onResume(); }
    @Override protected void onDestroy() { table.destroy(); super.onDestroy(); }
}
