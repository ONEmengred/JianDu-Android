package cn.jiandu.reader;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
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
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.File;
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
    private TranslationChannel translation;
    private boolean ready;
    private String sharedText;

    private void receiveShare(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction()) || !"text/plain".equals(intent.getType())) return;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        sharedText = text == null ? "" : text.subSequence(0, Math.min(8192, text.length())).toString();
        deliverShare();
    }
    private void deliverShare() {
        if (!ready || sharedText == null || reader == null || !HOME.equals(reader.getUrl())) return;
        String quoted = org.json.JSONObject.quote(sharedText);
        sharedText = null;
        reader.evaluateJavascript("window.jianduShare && window.jianduShare(" + quoted + ")", null);
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        receiveShare(intent);
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("pendingShare", sharedText);
    }

    private WebResourceResponse remote(Uri uri) {
        String endpoint = uri.getPath();
        boolean feed = "/api/feed".equals(endpoint);
        boolean article = "/api/article".equals(endpoint);
        boolean catalog = "/api/ebooks".equals(endpoint);
        boolean file = "/api/ebook".equals(endpoint);
        boolean progress = "/api/ebook-progress".equals(endpoint);
        boolean cacheInfo = "/api/ebook-cache".equals(endpoint);
        if (!feed && !article && !catalog && !file && !progress && !cacheInfo) return unavailable();
        java.util.Map<String,String> headers = new java.util.HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        try {
            if (catalog || file) {
                String path = uri.getQueryParameter("path");
                String target = catalog ? EbookClient.catalogUrl(path) : EbookClient.fileUrl(path);
                if (target == null) return unavailable();
                // ?nocache=1 lets a manual refresh bypass the short local freshness window;
                // the request still revalidates through ETag, so an unchanged catalog costs no quota.
                boolean force = catalog && ("1".equals(uri.getQueryParameter("nocache"))
                        || "true".equals(uri.getQueryParameter("nocache")));
                EbookClient.Result result = catalog ? EbookClient.getCatalog(path, force) : EbookClient.getFile(path);
                if (catalog) {
                    headers.put("X-Ebook-Cache", result.cached ? "hit" : "miss");
                    headers.put("X-Ebook-Cached-At", Long.toString(result.cachedAtMillis));
                }
                return new WebResourceResponse(catalog ? "application/json" : "application/octet-stream",
                        catalog ? "UTF-8" : null, 200, "OK", headers, new ByteArrayInputStream(result.data));
            }
            if (cacheInfo) {
                // Read-only local metadata for the catalog cache; no network access.
                String json = EbookClient.cacheStatus(uri.getQueryParameter("path"));
                if (json == null) return unavailable();
                return new WebResourceResponse("application/json", "UTF-8", 200, "OK", headers,
                        new ByteArrayInputStream(json.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
            }
            if (progress) {
                String path = uri.getQueryParameter("path");
                if (EbookClient.fileUrl(path) == null) return unavailable();
                String json = EbookClient.downloadProgress(path);
                if (json == null) json = "{\"loaded\":0,\"total\":-1}";
                return new WebResourceResponse("application/json", "UTF-8", 200, "OK", headers,
                        new ByteArrayInputStream(json.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
            }
            String address = feed ? NasaClient.feedUrl(uri.getQueryParameter("source")) : uri.getQueryParameter("url");
            if (!NasaClient.allowed(address, feed)) return unavailable();
            NasaClient.Result result = NasaClient.get(address, feed);
            headers.put("X-Article-URL", result.url);
            return new WebResourceResponse("text/plain", "UTF-8", 200, "OK", headers, new ByteArrayInputStream(result.data));
        } catch (EbookClient.HttpError e) {
            if (e.retryAfterSeconds > 0) headers.put("Retry-After", Long.toString(e.retryAfterSeconds));
            if (e.rateLimitResetSeconds > 0) headers.put("X-RateLimit-Reset", Long.toString(e.rateLimitResetSeconds));
            int status = (e.status == 403 || e.status == 429) ? 429 : e.status == 404 ? 404 : 502;
            return new WebResourceResponse("text/plain", "UTF-8", status, "Unavailable", headers, new ByteArrayInputStream(new byte[0]));
        } catch (EbookClient.TimeoutError e) {
            return new WebResourceResponse("text/plain", "UTF-8", 504, "Timeout", headers, new ByteArrayInputStream(new byte[0]));
        } catch (IOException | IllegalArgumentException e) {
            return new WebResourceResponse("text/plain", "UTF-8", 502, "Unavailable", headers, new ByteArrayInputStream(new byte[0]));
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        if (showUnsupportedWebView()) return;
        EbookClient.setCacheDir(new File(getCacheDir(), "ebook-http"));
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
        settings.setUserAgentString(settings.getUserAgentString() + " " + AppInfo.UA_PREFIX);
        CookieManager.getInstance().setAcceptThirdPartyCookies(reader, false);
        reader.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                ready = false;
                if (translation != null) { translation.close(); translation = null; }
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!HOME.equals(url) || !HOME.equals(view.getUrl()) || ready) return;
                translation = new TranslationChannel(view, Uri.parse("https://" + HOST));
                ready = true;
                deliverShare();
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getAuthority()) || !"GET".equals(request.getMethod())) return unavailable();
                if (!request.isForMainFrame() && uri.getPath() != null && uri.getPath().startsWith("/api/")) return remote(uri);
                return asset(uri.getPath());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (HOME.equals(uri.toString())) return false;
                if (request.isForMainFrame() && NasaClient.allowed(uri.toString(), false)) {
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
        if (bundle == null) receiveShare(getIntent());
        else sharedText = bundle.getString("pendingShare");
        reader.loadUrl(HOME);
    }
    private boolean showUnsupportedWebView() {
        PackageInfo webView = WebView.getCurrentWebViewPackage();
        int major = webView == null ? 0 : AppInfo.webViewMajor(webView.versionName);
        if (major >= AppInfo.MIN_WEBVIEW_MAJOR) return false;
        String version = webView == null || webView.versionName == null ? "未知版本" : webView.versionName;
        TextView hint = new TextView(this);
        hint.setText(getString(R.string.webview_too_old, version, AppInfo.MIN_WEBVIEW_MAJOR));
        hint.setTextSize(16);
        hint.setGravity(Gravity.CENTER);
        int space = Math.round(24 * getResources().getDisplayMetrics().density);
        hint.setPadding(space, space, space, space);
        hint.setBackgroundColor(Color.rgb(250, 249, 244));
        setContentView(hint);
        return true;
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
    @Override protected void onResume() {
        super.onResume();
        if (reader != null) {
            reader.onResume();
            reader.evaluateJavascript("window.jianduResume && window.jianduResume()", null);
        }
    }
    @Override protected void onDestroy() {
        completePicker(null);
        if (translation != null) translation.close();
        if(reader!=null){((FrameLayout)reader.getParent()).removeView(reader);reader.destroy();reader=null;}
        super.onDestroy();
    }
}
