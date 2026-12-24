package cn.jiandu.reader;

import java.io.ByteArrayOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/** Fetches the public awesome-english-ebooks catalog and ebook files for the WebView. */
final class EbookClient {
    static final String CATALOG_PREFIX = "https://api.github.com/repos/hehonghui/awesome-english-ebooks/contents/";
    static final String RAW_PREFIX = "https://raw.githubusercontent.com/hehonghui/awesome-english-ebooks/master/";
    static final String FILE_REF = "?ref=master";
    static final int MAX_CATALOG_BYTES = 1024 * 1024;
    static final int MAX_FILE_BYTES = 64 * 1024 * 1024;
    static final long CATALOG_TIMEOUT_NANOS = 25_000_000_000L;
    // Slightly longer than the WebView request timeout so the page can report its own timeout.
    static final long FILE_TIMEOUT_NANOS = 255_000_000_000L;
    // Publication directories and issue directories only. File paths are validated separately.
    private static final Pattern CATALOG_PATH = Pattern.compile(
            "^(?:01_economist(?:/te_[0-9]{4}\\.[0-9]{2}\\.[0-9]{2})?"
            + "|02_new_yorker(?:/[0-9]{4}\\.[0-9]{2}\\.[0-9]{2})?"
            + "|04_atlantic(?:/[0-9]{4}\\.[0-9]{2}\\.[0-9]{2})?"
            + "|05_wired(?:/[0-9]{4}\\.[0-9]{2}\\.[0-9]{2})?)$");
    // Each issue path must match its publication prefix, issue date and file name.
    private static final Pattern[] FILE_PATHS = {
        Pattern.compile("^01_economist/te_([0-9]{4}\\.[0-9]{2}\\.[0-9]{2})/TheEconomist\\.\\1\\.(epub|pdf)$"),
        Pattern.compile("^02_new_yorker/([0-9]{4}\\.[0-9]{2}\\.[0-9]{2})/new_yorker\\.\\1\\.(epub|pdf)$"),
        Pattern.compile("^04_atlantic/([0-9]{4}\\.[0-9]{2}\\.[0-9]{2})/Atlantic_\\1\\.(epub|pdf)$"),
        Pattern.compile("^05_wired/([0-9]{4}\\.[0-9]{2}\\.[0-9]{2})/wired_\\1\\.epub$")
    };

    static final class Result {
        final byte[] data;
        Result(byte[] data) { this.data = data; }
    }

    static final class HttpError extends IOException {
        final int status;
        HttpError(int status) { super("HTTP " + status); this.status = status; }
    }

    static final class TimeoutError extends IOException {
        TimeoutError() { super("Timeout"); }
    }

    private EbookClient() {}

    static String catalogUrl(String path) {
        if (path == null || !CATALOG_PATH.matcher(path).matches()) return null;
        return CATALOG_PREFIX + path;
    }

    static boolean validFile(String path) {
        if (path == null) return false;
        for (Pattern pattern : FILE_PATHS) {
            if (pattern.matcher(path).matches()) return true;
        }
        return false;
    }

    static String fileApiUrl(String path) {
        return validFile(path) ? CATALOG_PREFIX + path + FILE_REF : null;
    }

    static String fileUrl(String path) {
        return validFile(path) ? RAW_PREFIX + path : null;
    }

    static boolean catalogType(String type) {
        if (type == null) return false;
        String mime = type.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        return mime.equals("application/json") || mime.equals("application/vnd.github+json");
    }

    static boolean fileType(String type) {
        if (type == null) return false;
        String mime = type.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        return mime.equals("application/epub+zip") || mime.equals("application/pdf")
                || mime.equals("application/zip") || mime.equals("application/x-zip-compressed")
                || mime.equals("application/octet-stream") || mime.equals("binary/octet-stream")
                || mime.equals("application/vnd.github.raw+json");
    }

    static boolean validMagic(String path, byte[] data) {
        if (path == null || data == null || data.length < 5) return false;
        if (path.endsWith(".pdf")) {
            return data[0] == '%' && data[1] == 'P' && data[2] == 'D' && data[3] == 'F' && data[4] == '-';
        }
        if (path.endsWith(".epub")) {
            return data[0] == 'P' && data[1] == 'K' && data[2] == 3 && data[3] == 4;
        }
        return false;
    }

    private static final Map<String, DownloadProgress> DOWNLOADS = new ConcurrentHashMap<>();

    static final class DownloadProgress {
        volatile long loaded;
        volatile long total;
    }

    private static final class ProgressInputStream extends FilterInputStream {
        final DownloadProgress progress;
        ProgressInputStream(InputStream in, DownloadProgress progress) {
            super(in);
            this.progress = progress;
        }
        @Override public int read() throws IOException {
            int n = super.read();
            if (n >= 0) progress.loaded++;
            return n;
        }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            int n = super.read(b, off, len);
            if (n > 0) progress.loaded += n;
            return n;
        }
    }

    /** JSON progress for an in-flight file download, or null when nothing is downloading. */
    static String downloadProgress(String path) {
        if (path == null) return null;
        DownloadProgress p = DOWNLOADS.get(path);
        if (p == null) return null;
        long loaded = p.loaded, total = p.total;
        if (total >= 0 && loaded > total) loaded = total;
        return "{\"loaded\":" + loaded + ",\"total\":" + total + "}";
    }

    static byte[] readBody(InputStream stream, long deadline, int limit) throws IOException {
        return readBody(stream, deadline, limit, -1);
    }

    static byte[] readBody(InputStream stream, long deadline, int limit, long expected) throws IOException {
        // Avoid holding both the growing buffer and its final copy when Content-Length is known.
        if (expected >= 0 && expected <= limit && expected <= Integer.MAX_VALUE) {
            byte[] data = new byte[(int) expected];
            int offset = 0;
            while (offset < data.length) {
                if (System.nanoTime() - deadline >= 0) throw new TimeoutError();
                int n = stream.read(data, offset, data.length - offset);
                if (n < 0) throw new IOException("Incomplete response");
                if (n == 0) {
                    int b = stream.read();
                    if (b < 0) throw new IOException("Incomplete response");
                    data[offset++] = (byte) b;
                    continue;
                }
                offset += n;
            }
            return data;
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        int n;
        while ((n = stream.read(buffer)) != -1) {
            if (out.size() + n > limit) throw new IOException("Response limit");
            if (System.nanoTime() - deadline >= 0) throw new TimeoutError();
            out.write(buffer, 0, n);
        }
        return out.toByteArray();
    }

    private static Result fetch(String address, boolean catalog, String path, String prefix,
            String query, String accept, long deadline) throws IOException {
        int limit = catalog ? MAX_CATALOG_BYTES : MAX_FILE_BYTES;
        String expected = prefix + path + query;
        for (int hop = 0; hop <= 4; hop++) {
            if (System.nanoTime() - deadline >= 0) throw new TimeoutError();
            HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
            DownloadProgress progress = null;
            try {
                connection.setInstanceFollowRedirects(false);
                connection.setUseCaches(false);
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(catalog ? 10000 : 30000);
                connection.setRequestProperty("User-Agent", AppInfo.USER_AGENT);
                connection.setRequestProperty("Accept", accept);
                connection.setRequestProperty("Accept-Encoding", "identity");
                int status = connection.getResponseCode();
                if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                    String location = connection.getHeaderField("Location");
                    if (location == null) throw new IOException("Missing location");
                    String next = URI.create(address).resolve(location).toString();
                    // Redirects must remain on the same repository path; API fetches keep ref=master.
                    if (!next.equals(expected)) throw new IOException("Invalid redirect");
                    address = next;
                    continue;
                }
                if (status != 200) throw new HttpError(status);
                if (catalog ? !catalogType(connection.getContentType()) : !fileType(connection.getContentType())) {
                    throw new IOException("Unexpected type");
                }
                long length = connection.getContentLengthLong();
                if (length > limit) throw new IOException("Too large");
                if (!catalog) {
                    progress = new DownloadProgress();
                    progress.total = length;
                    DOWNLOADS.put(path, progress);
                }
                try (InputStream stream = connection.getInputStream()) {
                    InputStream counted = progress == null ? stream : new ProgressInputStream(stream, progress);
                    byte[] data = readBody(counted, deadline, limit, length);
                    if (length >= 0 && data.length != length) throw new IOException("Incomplete response");
                    if (catalog) {
                        int first = 0;
                        while (first < data.length && (data[first] == ' ' || data[first] == '\n'
                                || data[first] == '\r' || data[first] == '\t')) first++;
                        if (first >= data.length || (data[first] != '[' && data[first] != '{')) {
                            throw new IOException("Invalid catalog");
                        }
                    } else if (!validMagic(path, data)) {
                        throw new IOException("Unexpected file");
                    }
                    return new Result(data);
                }
            } finally {
                if (progress != null) DOWNLOADS.remove(path, progress);
                connection.disconnect();
            }
        }
        throw new IOException("Redirect limit");
    }

    static Result getCatalog(String path) throws IOException {
        String url = catalogUrl(path);
        if (url == null) throw new IOException("Invalid catalog path");
        return fetch(url, true, path, CATALOG_PREFIX, "", "application/vnd.github+json",
                System.nanoTime() + CATALOG_TIMEOUT_NANOS);
    }

    static Result getFile(String path) throws IOException {
        String api = fileApiUrl(path), raw = fileUrl(path);
        if (api == null || raw == null) throw new IOException("Invalid file path");
        long deadline = System.nanoTime() + FILE_TIMEOUT_NANOS;
        try {
            return fetch(api, false, path, CATALOG_PREFIX, FILE_REF, "application/vnd.github.raw+json", deadline);
        } catch (IOException primary) {
            // API raw media shares the anonymous API quota; raw.githubusercontent.com is the fallback.
            try {
                return fetch(raw, false, path, RAW_PREFIX, "", "*/*", deadline);
            } catch (IOException fallback) {
                if (primary instanceof HttpError || primary instanceof TimeoutError) throw primary;
                throw fallback;
            }
        }
    }
}
