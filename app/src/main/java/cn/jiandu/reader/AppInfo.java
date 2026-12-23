package cn.jiandu.reader;

/** Single source of app version metadata for Java code; keep in sync with app/build.gradle and package.json. */
final class AppInfo {
    static final int VERSION_CODE = 11;
    static final String VERSION_NAME = "0.4.7";
    static final String UA_PREFIX = "JianDu/" + VERSION_NAME;
    static final String USER_AGENT = UA_PREFIX + " (Android; offline reader)";
    // The page uses String.prototype.at (Chrome/WebView 92+) and other modern syntax.
    static final int MIN_WEBVIEW_MAJOR = 92;

    static int webViewMajor(String versionName) {
        if (versionName == null) return 0;
        int end = 0;
        while (end < versionName.length() && Character.isDigit(versionName.charAt(end))) end++;
        if (end == 0) return 0;
        try { return Integer.parseInt(versionName.substring(0, end)); }
        catch (NumberFormatException ignored) { return 0; }
    }

    private AppInfo() {}
}
