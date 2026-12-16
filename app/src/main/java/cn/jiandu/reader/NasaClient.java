package cn.jiandu.reader;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** Fetches only catalog and article data. All response bodies are returned as inert data. */
final class NasaClient {
    static final String FEED = "https://www.nasa.gov/feed/";
    private static final Map<String,String> FEEDS;
    static {
        Map<String,String> feeds = new LinkedHashMap<>();
        feeds.put("nasa", FEED);
        feeds.put("owid", "https://ourworldindata.org/atom.xml");
        feeds.put("mit", "https://news.mit.edu/rss/feed");
        feeds.put("jstor", "https://daily.jstor.org/feed/");
        feeds.put("loc", "https://blogs.loc.gov/loc/feed/");
        feeds.put("teachers", "https://blogs.loc.gov/teachers/feed/");
        FEEDS = Collections.unmodifiableMap(feeds);
    }
    static String feedUrl(String source) {
        return source == null ? FEED : FEEDS.get(source);
    }
    static final int MAX_BYTES = 4 * 1024 * 1024;
    static final class Result {
        final byte[] data;
        final String url;
        Result(byte[] data, String url) { this.data = data; this.url = url; }
    }

    /** The WebView selects a fixed feed by ID or requests a public article. */
    static boolean allowed(String address, boolean feed) {
        if (address == null || address.length() > 2048) return false;
        if (feed) return FEEDS.containsValue(address);
        if (address.matches("https://(?:ourworldindata\\.org|daily\\.jstor\\.org)/[a-z0-9]+(?:-[a-z0-9]+)+/?")) return true;
        if (address.matches("https://news\\.mit\\.edu/[0-9]{4}/[a-zA-Z0-9][a-zA-Z0-9_-]*/?")) return true;
        if (address.matches("https://blogs\\.loc\\.gov/(?:loc|teachers)/[0-9]{4}/(?:0[1-9]|1[0-2])/[a-z0-9][a-z0-9-]*/?")) return true;
        // Accept public article permalinks only, including the slashless form before a redirect.
        if (!address.matches("https://(?:www|science)\\.nasa\\.gov/[A-Za-z0-9_~.-][A-Za-z0-9_~./-]*")) return false;
        String path = URI.create(address).getPath().toLowerCase(Locale.ROOT);
        return !path.contains("//") && !path.contains("/.") && !path.startsWith("/wp-")
                && !path.matches("/(?:feed|search|tag|category|author)(?:/.*)?");
    }
    static boolean validType(String type, boolean feed) {
        if (type == null) return false;
        String mime = type.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        return feed ? mime.equals("application/rss+xml") || mime.equals("application/atom+xml") || mime.equals("application/xml") || mime.equals("text/xml")
                : mime.equals("text/html") || mime.equals("application/xhtml+xml");
    }
    static byte[] readBody(InputStream stream, long deadline) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        int n;
        while ((n = stream.read(buffer)) != -1) {
            if (out.size() + n > MAX_BYTES || System.nanoTime() - deadline >= 0) throw new IOException("Response limit");
            out.write(buffer, 0, n);
        }
        return out.toByteArray();
    }
    static Result get(String address, boolean feed) throws IOException {
        long deadline = System.nanoTime() + 20_000_000_000L;
        for (int hop = 0; hop <= 4; hop++) {
            if (!allowed(address, feed) || System.nanoTime() - deadline >= 0) throw new IOException("Invalid destination");
            HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
            try {
                connection.setInstanceFollowRedirects(false);
                connection.setUseCaches(false);
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(10000);
                connection.setRequestProperty("User-Agent", "JianDu/0.4.4 (Android; offline reader)");
                connection.setRequestProperty("Accept", feed ? "application/rss+xml, application/atom+xml, application/xml, text/xml" : "text/html, application/xhtml+xml");
                connection.setRequestProperty("Accept-Encoding", "identity");
                int status = connection.getResponseCode();
                if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                    String location = connection.getHeaderField("Location");
                    if (location == null) throw new IOException("Missing location");
                    address = URI.create(address).resolve(location).toString();
                    continue; // The new destination must pass the same checks before it is opened.
                }
                long length = connection.getContentLengthLong();
                if (status != 200 || !validType(connection.getContentType(), feed) || length > MAX_BYTES)
                    throw new IOException("Unexpected response");
                try (InputStream stream = connection.getInputStream()) {
                    byte[] data = readBody(stream, deadline);
                    if (length >= 0 && data.length != length) throw new IOException("Incomplete response");
                    return new Result(data, address);
                }
            } finally { connection.disconnect(); }
        }
        throw new IOException("Redirect limit");
    }
}
