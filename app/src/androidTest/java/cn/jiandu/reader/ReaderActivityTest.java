package cn.jiandu.reader;

import android.app.Instrumentation;
import android.content.Intent;
import android.net.Uri;
import android.os.SystemClock;
import android.test.ActivityInstrumentationTestCase2;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Device-level smoke tests for the single-WebView reader shell.
 * These run only on a device/emulator via `gradlew :app:connectedDebugAndroidTest`;
 * compilation (`:app:assembleDebugAndroidTest`) is verified in local builds.
 */
public class ReaderActivityTest extends ActivityInstrumentationTestCase2<ReaderActivity> {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";

    public ReaderActivityTest() {
        super(ReaderActivity.class);
    }

    private WebView webView() {
        ReaderActivity activity = getActivity();
        View root = activity.findViewById(android.R.id.content);
        return findWebView(root);
    }

    private static WebView findWebView(View view) {
        if (view instanceof WebView) return (WebView) view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) {
                WebView found = findWebView(group.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
    }

    private String evaluate(final WebView web, final String script) throws Throwable {
        final AtomicReference<String> result = new AtomicReference<>();
        final CountDownLatch latch = new CountDownLatch(1);
        runTestOnUiThread(() -> web.evaluateJavascript(script, value -> {
            result.set(value);
            latch.countDown();
        }));
        assertTrue("JavaScript evaluation timed out", latch.await(15, TimeUnit.SECONDS));
        return result.get();
    }

    private String waitFor(final WebView web, final String script) throws Throwable {
        long deadline = SystemClock.uptimeMillis() + 20000;
        String value = null;
        while (SystemClock.uptimeMillis() < deadline) {
            value = evaluate(web, script);
            if (value != null && value.contains("true")) return value;
            SystemClock.sleep(200);
        }
        return value;
    }

    public void testShellLoadsBundledIndexWithHardenedSettings() throws Throwable {
        getActivity();
        WebView web = webView();
        assertNotNull("ReaderActivity must host exactly one WebView", web);
        WebSettings settings = web.getSettings();
        assertTrue(settings.getJavaScriptEnabled());
        assertTrue(settings.getDomStorageEnabled());
        assertFalse(settings.getAllowFileAccess());
        assertFalse(settings.getAllowContentAccess());
        assertFalse(settings.getJavaScriptCanOpenWindowsAutomatically());
        assertEquals(WebSettings.MIXED_CONTENT_NEVER_ALLOW, settings.getMixedContentMode());
        assertEquals(100, settings.getTextZoom());
        assertTrue("User-Agent must carry the current version", settings.getUserAgentString().contains(" " + AppInfo.UA_PREFIX));
        assertEquals(HOME, web.getUrl());
    }

    public void testBundledAppBecomesReadyAndAcceptsShare() throws Throwable {
        final ReaderActivity activity = getActivity();
        final WebView web = webView();
        assertNotNull(web);
        String ready = waitFor(web, "document.readyState === 'complete' && typeof window.jianduShare === 'function' && !!document.querySelector('#library')");
        assertEquals("Bundled web app did not finish loading", "true", ready);
        // Intercept the share bridge so the test does not depend on the discovery UI.
        evaluate(web, "window.__jdShare = null; window.jianduShare = function (text) { window.__jdShare = text; };");
        final Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, "https://www.nasa.gov/missions/2024/example-story/");
        runTestOnUiThread(() -> activity.onNewIntent(share));
        String received = waitFor(web, "window.__jdShare === 'https://www.nasa.gov/missions/2024/example-story/'");
        assertEquals("true", received);
    }

    public void testBlockedAssetPathIsNotServed() throws Throwable {
        final WebView web = webView();
        assertNotNull(web);
        final AtomicReference<String> status = new AtomicReference<>();
        // A path WebView normalizes normally; the Java regex must still reject traversal.
        String probe = "fetch('/../secret.js').then(r => { window.__jdProbe = r.status; }).catch(() => { window.__jdProbe = 'rejected'; })";
        evaluate(web, probe);
        long deadline = SystemClock.uptimeMillis() + 10000;
        while (SystemClock.uptimeMillis() < deadline) {
            String value = evaluate(web, "String(window.__jdProbe)");
            if (value != null && !value.equals("null")) { status.set(value); break; }
            SystemClock.sleep(200);
        }
        // Either the WebView normalizes/steps outside and blocks it, or it reaches the local
        // host and returns 404; in both cases the asset must not be a 200 response.
        assertNotNull("probe produced no result", status.get());
        assertFalse("traversal asset must not be served with 200", status.get().contains("200"));
    }

    private String fetchStatus(final WebView web, final String url) throws Throwable {
        evaluate(web, "window.__jdProbe = null; fetch(" + org.json.JSONObject.quote(url) + ")"
                + ".then(r => { window.__jdProbe = String(r.status); }).catch(() => { window.__jdProbe = 'rejected'; })");
        long deadline = SystemClock.uptimeMillis() + 10000;
        while (SystemClock.uptimeMillis() < deadline) {
            String value = evaluate(web, "window.__jdProbe");
            if (value != null && !value.equals("null")) return value;
            SystemClock.sleep(200);
        }
        return null;
    }

    public void testAllowedStaticAssetsAndRejectedEndpoints() throws Throwable {
        final WebView web = webView();
        assertNotNull(web);
        assertTrue("bundled index must be served", fetchStatus(web, "/index.html").contains("200"));
        assertTrue("bundled script must be served", fetchStatus(web, "/app.js").contains("200"));
        assertTrue("unknown API endpoint must return 404", fetchStatus(web, "/api/unknown").contains("404"));
        assertTrue("unknown feed source must return 404", fetchStatus(web, "/api/feed?source=evil").contains("404"));
        assertTrue("non-allowlisted article URL must return 404",
                fetchStatus(web, "/api/article?url=https://evil.example/story/").contains("404"));
        assertTrue("eBook catalog path traversal must return 404",
                fetchStatus(web, "/api/ebooks?path=../secret").contains("404"));
        assertTrue("eBook file path traversal must return 404",
                fetchStatus(web, "/api/ebook?path=../secret").contains("404"));
    }

    public void testUnrelatedIntentDoesNotReplaceHome() throws Throwable {
        final ReaderActivity activity = getActivity();
        final WebView web = webView();
        assertNotNull(web);
        runTestOnUiThread(() -> activity.onNewIntent(new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.org/"))));
        assertEquals(HOME, web.getUrl());
    }

    public void testVersionAndWebViewFloorConstants() {
        assertEquals("0.4.6", AppInfo.VERSION_NAME);
        assertEquals(10, AppInfo.VERSION_CODE);
        assertEquals(92, AppInfo.MIN_WEBVIEW_MAJOR);
        assertEquals("JianDu/0.4.6", AppInfo.UA_PREFIX);
    }
}
