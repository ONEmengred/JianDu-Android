package cn.jiandu.reader;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.Locale;

/** A single local origin. There is no JavaScript-to-native object exposed to documents. */
public final class ReaderActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int PICK_DOCUMENT = 23;
    private ValueCallback<Uri[]> pending;
    private WebView reader;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        final FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(250,249,244));
        reader = new WebView(this);
        reader.setBackgroundColor(Color.rgb(250,249,244));
        frame.addView(reader, new FrameLayout.LayoutParams(-1, -1));
        // Android 15 enforces edge-to-edge for targets at API 35.
        if (Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((v, windowInsets) -> {
                Insets i = windowInsets.getInsets(WindowInsets.Type.systemBars() |
                        WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
        setContentView(frame);
        WebSettings settings = reader.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setTextZoom(100);
        settings.setUserAgentString(settings.getUserAgentString() + " JianDu/0.1");
        CookieManager.getInstance().setAcceptThirdPartyCookies(reader, false);
        reader.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!"https".equals(uri.getScheme()) || !"GET".equals(request.getMethod())) return unavailable();
                if (HOST.equals(uri.getAuthority())) return asset(uri.getPath());
                if ("www.nasa.gov".equals(uri.getAuthority()) && "/feed/".equals(uri.getPath()) && !request.isForMainFrame()) return null;
                return unavailable();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (HOME.equals(uri.toString())) return false;
                String host = uri.getHost();
                if (request.isForMainFrame() && "https".equals(uri.getScheme()) && host != null &&
                        (host.equals("nasa.gov") || host.endsWith(".nasa.gov")) && uri.getUserInfo() == null) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (ActivityNotFoundException ignored) { message("没有可用于打开原文的浏览器"); }
                }
                return true;
            }
        });
        reader.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView web, ValueCallback<Uri[]> result, FileChooserParams params) {
                completePicker(null);
                pending = result;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)
                        .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                            "text/plain", "application/pdf",
                            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                            "application/octet-stream"});
                try { startActivityForResult(pick, PICK_DOCUMENT); }
                catch (ActivityNotFoundException e) { completePicker(null); message("系统文件选择器不可用"); }
                return true;
            }
        });
        reader.loadUrl(HOME);
    }
    private void message(String text) { Toast.makeText(this,text,Toast.LENGTH_LONG).show(); }
    private WebResourceResponse unavailable() {
        return new WebResourceResponse("text/plain", "UTF-8",404,"Not Found", Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private WebResourceResponse asset(String path) {
        if (path==null || !path.matches("/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]+\\.(?:js|html|css|svg|txt)")) return unavailable();
        String mime;
        switch (path.substring(path.lastIndexOf('.')+1).toLowerCase(Locale.ROOT)) {
            case "html": mime="text/html"; break;
            case "js": mime="application/javascript"; break;
            case "css": mime="text/css"; break;
            case "svg": mime="image/svg+xml"; break;
            default: mime="text/plain";
        }
        try {
            InputStream in = getAssets().open(path.substring(1));
            return new WebResourceResponse(mime, "UTF-8", 200,"OK", Collections.singletonMap("Cache-Control", "no-store"), in);
        } catch (IOException ignored) { return unavailable(); }
    }
    private void completePicker(Uri uri) {
        ValueCallback<Uri[]> callback=pending;
        pending=null;
        if(callback!=null) callback.onReceiveValue(uri==null?null:new Uri[]{uri});
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if(code==PICK_DOCUMENT){
            Uri uri=result==RESULT_OK && data!=null ? data.getData():null;
            completePicker(uri!=null && "content".equals(uri.getScheme())?uri:null);
        }
    }
    @Override public void onBackPressed() {
        if(reader==null){finish();return;}
        reader.evaluateJavascript("!!(window.jianduBack && window.jianduBack())", didHandle -> {
            if (!"true".equals(didHandle) && !isFinishing()) finish();
        });
    }
    @Override protected void onPause() {
        if(reader!=null){reader.evaluateJavascript("window.jianduSave && window.jianduSave()",null);reader.onPause();}
        super.onPause();
    }
    @Override protected void onResume() { super.onResume(); if(reader!=null) reader.onResume(); }
    @Override protected void onDestroy() {
        completePicker(null);
        if(reader!=null){((FrameLayout)reader.getParent()).removeView(reader);reader.destroy();reader=null;}
        super.onDestroy();
    }
}
