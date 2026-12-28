package cn.jiandu.reader;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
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
    // GitHub allows 60 anonymous API requests per hour per IP, while one catalog refresh costs 8
    // (4 publications x listDirs + fetchIssue). Within this window repeated catalog requests are
    // answered from the local cache; a manual refresh can bypass it with getCatalog(path, true)
    // (ReaderActivity: ?nocache=1), which still revalidates through ETag (304 costs no quota).
    static final long CATALOG_FRESH_MILLIS = 3 * 60 * 1000L;
    static final int MAX_CACHE_ENTRIES = 32;
    static final int MAX_CATALOG_RETRIES = 2;
    static final long[] CATALOG_RETRY_DELAYS_MILLIS = {300L, 900L};
    private static final int CACHE_MAGIC = 0x4A444342; // "JDCB"
    private static final int CACHE_VERSION = 1;
    private static final int MAX_ETAG_CHARS = 256;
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
        final String etag;
        final boolean cached;
        final boolean notModified;
        final long cachedAtMillis;
        Result(byte[] data) { this(data, null, false, false, 0); }
        Result(byte[] data, String etag, boolean cached, boolean notModified, long cachedAtMillis) {
            this.data = data;
            this.etag = etag;
            this.cached = cached;
            this.notModified = notModified;
            this.cachedAtMillis = cachedAtMillis;
        }
    }

    static final class HttpError extends IOException {
        final int status;
        // GitHub rate-limit metadata so callers can explain the wait without retrying blindly.
        final boolean rateLimited;
        final long retryAfterSeconds;
        final long rateLimitResetSeconds;
        HttpError(int status) { this(status, null, null, null); }
        HttpError(int status, String retryAfter, String rateLimitReset, String remaining) {
            super("HTTP " + status);
            this.status = status;
            this.retryAfterSeconds = parsePositiveLong(retryAfter);
            this.rateLimitResetSeconds = parsePositiveLong(rateLimitReset);
            boolean exhausted = remaining != null && "0".equals(remaining.trim());
            this.rateLimited = status == 429 || (status == 403 && exhausted);
        }
    }

    static final class TimeoutError extends IOException {
        TimeoutError() { super("Timeout"); }
    }

    /** Injectable wall clock (milliseconds) for cache freshness in pure JVM tests. */
    interface WallClock {
        long nowMillis();
    }

    private static final class CacheEntry {
        final byte[] body;
        final String etag;
        final long fetchedAtMillis;
        CacheEntry(byte[] body, String etag, long fetchedAtMillis) {
            this.body = body;
            this.etag = etag;
            this.fetchedAtMillis = fetchedAtMillis;
        }
    }

    private static final Map<String, CacheEntry> CATALOG_CACHE = new ConcurrentHashMap<>();
    private static final Map<String, CompletableFuture<Result>> INFLIGHT = new ConcurrentHashMap<>();
    private static volatile File cacheDir;
    private static volatile String catalogBase = CATALOG_PREFIX;
    private static volatile WallClock wallClock;

    private EbookClient() {}

    /** Directory for the persistent catalog cache; null keeps only the in-memory cache. */
    static void setCacheDir(File dir) {
        cacheDir = dir;
        if (dir != null && !dir.isDirectory()) dir.mkdirs();
    }

    /** Clears in-memory state between test cases. The configured cache directory is kept. */
    static void resetForTests() {
        CATALOG_CACHE.clear();
        INFLIGHT.clear();
        catalogBase = CATALOG_PREFIX;
        wallClock = null;
    }

    /** Redirects catalog requests to a local test server; never used by the app. */
    static void setCatalogBaseForTests(String base) {
        catalogBase = base == null ? CATALOG_PREFIX : base;
    }

    static void setWallClockForTests(WallClock clock) {
        wallClock = clock;
    }

    private static long nowMillis() {
        WallClock clock = wallClock;
        return clock == null ? System.currentTimeMillis() : clock.nowMillis();
    }

    private static long parsePositiveLong(String value) {
        if (value == null) return -1;
        try {
            long parsed = Long.parseLong(value.trim());
            return parsed > 0 ? parsed : -1;
        } catch (NumberFormatException ignored) {
            return -1;
        }
    }

    static String catalogUrl(String path) {
        if (path == null || !CATALOG_PATH.matcher(path).matches()) return null;
        return catalogBase + path;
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

    private static boolean isRedirect(int status) {
        return status == 301 || status == 302 || status == 303 || status == 307 || status == 308;
    }

    private static HttpError httpError(HttpURLConnection connection, int status) {
        return new HttpError(status, connection.getHeaderField("Retry-After"),
                connection.getHeaderField("X-RateLimit-Reset"),
                connection.getHeaderField("X-RateLimit-Remaining"));
    }

    private static boolean looksLikeCatalog(byte[] data) {
        int first = 0;
        while (first < data.length && (data[first] == ' ' || data[first] == '\n'
                || data[first] == '\r' || data[first] == '\t')) first++;
        return first < data.length && (data[first] == '[' || data[first] == '{');
    }

    private static Result fetchFile(String address, String path, String prefix,
            String query, String accept, long deadline) throws IOException {
        String expected = prefix + path + query;
        for (int hop = 0; hop <= 4; hop++) {
            if (System.nanoTime() - deadline >= 0) throw new TimeoutError();
            HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
            DownloadProgress progress = null;
            try {
                connection.setInstanceFollowRedirects(false);
                connection.setUseCaches(false);
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(30000);
                connection.setRequestProperty("User-Agent", AppInfo.USER_AGENT);
                connection.setRequestProperty("Accept", accept);
                connection.setRequestProperty("Accept-Encoding", "identity");
                int status = connection.getResponseCode();
                if (isRedirect(status)) {
                    String location = connection.getHeaderField("Location");
                    if (location == null) throw new IOException("Missing location");
                    String next = URI.create(address).resolve(location).toString();
                    // Redirects must remain on the same repository path; API fetches keep ref=master.
                    if (!next.equals(expected)) throw new IOException("Invalid redirect");
                    address = next;
                    continue;
                }
                if (status != 200) throw httpError(connection, status);
                if (!fileType(connection.getContentType())) throw new IOException("Unexpected type");
                long length = connection.getContentLengthLong();
                if (length > MAX_FILE_BYTES) throw new IOException("Too large");
                progress = new DownloadProgress();
                progress.total = length;
                DOWNLOADS.put(path, progress);
                try (InputStream stream = connection.getInputStream()) {
                    byte[] data = readBody(new ProgressInputStream(stream, progress),
                            deadline, MAX_FILE_BYTES, length);
                    if (length >= 0 && data.length != length) throw new IOException("Incomplete response");
                    if (!validMagic(path, data)) throw new IOException("Unexpected file");
                    return new Result(data);
                }
            } finally {
                if (progress != null) DOWNLOADS.remove(path, progress);
                connection.disconnect();
            }
        }
        throw new IOException("Redirect limit");
    }

    /**
     * One catalog request. Sends If-None-Match when a cached ETag exists and reports
     * {@code notModified} for 304 so the caller can reuse the cached body (304 is free of quota).
     */
    private static Result fetchCatalog(String path, CacheEntry cached, long deadline) throws IOException {
        String expected = catalogBase + path;
        String address = expected;
        for (int hop = 0; hop <= 4; hop++) {
            if (System.nanoTime() - deadline >= 0) throw new TimeoutError();
            HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
            try {
                connection.setInstanceFollowRedirects(false);
                connection.setUseCaches(false);
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(10000);
                connection.setRequestProperty("User-Agent", AppInfo.USER_AGENT);
                connection.setRequestProperty("Accept", "application/vnd.github+json");
                connection.setRequestProperty("Accept-Encoding", "identity");
                if (cached != null && cached.etag != null) {
                    connection.setRequestProperty("If-None-Match", cached.etag);
                }
                int status = connection.getResponseCode();
                if (isRedirect(status)) {
                    String location = connection.getHeaderField("Location");
                    if (location == null) throw new IOException("Missing location");
                    String next = URI.create(address).resolve(location).toString();
                    if (!next.equals(expected)) throw new IOException("Invalid redirect");
                    address = next;
                    continue;
                }
                if (status == 304) {
                    if (cached == null) throw new IOException("Unexpected 304");
                    return new Result(cached.body, cached.etag, true, true, 0);
                }
                if (status != 200) throw httpError(connection, status);
                if (!catalogType(connection.getContentType())) throw new IOException("Unexpected type");
                long length = connection.getContentLengthLong();
                if (length > MAX_CATALOG_BYTES) throw new IOException("Too large");
                try (InputStream stream = connection.getInputStream()) {
                    byte[] data = readBody(stream, deadline, MAX_CATALOG_BYTES, length);
                    if (length >= 0 && data.length != length) throw new IOException("Incomplete response");
                    if (!looksLikeCatalog(data)) throw new IOException("Invalid catalog");
                    String etag = connection.getHeaderField("ETag");
                    if (etag != null && (etag.isEmpty() || etag.length() > MAX_ETAG_CHARS)) etag = null;
                    return new Result(data, etag, false, false, 0);
                }
            } finally {
                connection.disconnect();
            }
        }
        throw new IOException("Redirect limit");
    }

    private static boolean isFresh(CacheEntry entry, long nowMillis) {
        long age = nowMillis - entry.fetchedAtMillis;
        return age >= 0 && age < CATALOG_FRESH_MILLIS;
    }

    private static boolean retryable(IOException failure) {
        if (failure instanceof HttpError) {
            int status = ((HttpError) failure).status;
            return status >= 500 && status <= 599;
        }
        // Timeouts, resets, truncated bodies and proxy error pages are treated as transient.
        return true;
    }

    private static Result loadCatalog(String path, CacheEntry cached) throws IOException {
        long deadline = System.nanoTime() + CATALOG_TIMEOUT_NANOS;
        IOException last = null;
        for (int attempt = 0; attempt <= MAX_CATALOG_RETRIES; attempt++) {
            if (attempt > 0) {
                long delay = CATALOG_RETRY_DELAYS_MILLIS[
                        Math.min(attempt - 1, CATALOG_RETRY_DELAYS_MILLIS.length - 1)];
                if (System.nanoTime() + delay * 1_000_000L >= deadline) break;
                try {
                    Thread.sleep(delay);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw new IOException("Interrupted");
                }
            }
            try {
                Result result = fetchCatalog(path, cached, deadline);
                if (result.notModified) {
                    long refreshedAt = nowMillis();
                    CacheEntry refreshed = new CacheEntry(cached.body, cached.etag, refreshedAt);
                    cachePut(path, refreshed);
                    return new Result(refreshed.body, refreshed.etag, true, false, refreshedAt);
                }
                long fetchedAt = nowMillis();
                CacheEntry entry = new CacheEntry(result.data, result.etag, fetchedAt);
                cachePut(path, entry);
                return new Result(entry.body, entry.etag, false, false, fetchedAt);
            } catch (IOException failure) {
                last = failure;
                if (!retryable(failure)) throw failure;
            }
        }
        if (last != null) throw last;
        throw new TimeoutError();
    }

    static Result getCatalog(String path) throws IOException {
        return getCatalog(path, false);
    }

    /**
     * Catalog with local cache, ETag revalidation, request coalescing and bounded retry.
     * {@code force} skips the fresh window (still revalidating via ETag) for manual refresh.
     */
    static Result getCatalog(String path, boolean force) throws IOException {
        String url = catalogUrl(path);
        if (url == null) throw new IOException("Invalid catalog path");
        CacheEntry cached = cacheGet(path);
        if (!force && cached != null && isFresh(cached, nowMillis())) {
            return new Result(cached.body, cached.etag, true, false, cached.fetchedAtMillis);
        }
        CompletableFuture<Result> mine = new CompletableFuture<>();
        CompletableFuture<Result> running = INFLIGHT.putIfAbsent(path, mine);
        if (running != null) return awaitCatalog(running);
        try {
            Result result = loadCatalog(path, cached);
            mine.complete(result);
            return result;
        } catch (IOException | RuntimeException | Error failure) {
            mine.completeExceptionally(failure);
            throw failure;
        } finally {
            INFLIGHT.remove(path, mine);
        }
    }

    private static Result awaitCatalog(CompletableFuture<Result> future) throws IOException {
        try {
            return future.get();
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted");
        } catch (ExecutionException failed) {
            Throwable cause = failed.getCause();
            if (cause instanceof IOException) throw (IOException) cause;
            if (cause instanceof RuntimeException) throw (RuntimeException) cause;
            if (cause instanceof Error) throw (Error) cause;
            throw new IOException("Catalog request failed", cause);
        }
    }

    private static CacheEntry cacheGet(String path) {
        CacheEntry entry = CATALOG_CACHE.get(path);
        if (entry != null) return entry;
        entry = readDisk(path);
        if (entry != null) CATALOG_CACHE.put(path, entry);
        return entry;
    }

    private static void cachePut(String path, CacheEntry entry) {
        CATALOG_CACHE.put(path, entry);
        synchronized (CATALOG_CACHE) {
            if (CATALOG_CACHE.size() > MAX_CACHE_ENTRIES) {
                String oldest = null;
                long oldestAt = Long.MAX_VALUE;
                for (Map.Entry<String, CacheEntry> e : CATALOG_CACHE.entrySet()) {
                    if (e.getValue().fetchedAtMillis < oldestAt) {
                        oldestAt = e.getValue().fetchedAtMillis;
                        oldest = e.getKey();
                    }
                }
                if (oldest != null) CATALOG_CACHE.remove(oldest);
            }
        }
        writeDisk(path, entry);
    }

    private static File cacheFile(String path) {
        File dir = cacheDir;
        if (dir == null) return null;
        return new File(dir, "catalog-" + path.replace('/', '_') + ".bin");
    }

    private static CacheEntry readDisk(String path) {
        File file = cacheFile(path);
        if (file == null || !file.isFile()) return null;
        if (file.length() > MAX_CATALOG_BYTES + 1024L) {
            file.delete();
            return null;
        }
        try (DataInputStream in = new DataInputStream(new BufferedInputStream(new FileInputStream(file)))) {
            if (in.readInt() != CACHE_MAGIC || in.readInt() != CACHE_VERSION) throw new IOException("Cache header");
            String etag = in.readUTF();
            long fetchedAt = in.readLong();
            int length = in.readInt();
            if (length <= 0 || length > MAX_CATALOG_BYTES) throw new IOException("Cache length");
            byte[] body = new byte[length];
            in.readFully(body);
            if (!looksLikeCatalog(body)) throw new IOException("Cache body");
            if (etag.isEmpty()) etag = null;
            if (etag != null && etag.length() > MAX_ETAG_CHARS) throw new IOException("Cache etag");
            return new CacheEntry(body, etag, Math.max(0L, fetchedAt));
        } catch (IOException invalid) {
            file.delete();
            return null;
        }
    }

    private static void writeDisk(String path, CacheEntry entry) {
        File file = cacheFile(path);
        if (file == null) return;
        File dir = file.getParentFile();
        if (dir == null) return;
        if (!dir.isDirectory() && !dir.mkdirs()) return;
        File temp = new File(dir, file.getName() + ".tmp");
        try (DataOutputStream out = new DataOutputStream(new BufferedOutputStream(new FileOutputStream(temp)))) {
            out.writeInt(CACHE_MAGIC);
            out.writeInt(CACHE_VERSION);
            out.writeUTF(entry.etag == null ? "" : entry.etag);
            out.writeLong(entry.fetchedAtMillis);
            out.writeInt(entry.body.length);
            out.write(entry.body);
            out.flush();
        } catch (IOException failure) {
            temp.delete();
            return;
        }
        if (!temp.renameTo(file)) {
            file.delete();
            if (!temp.renameTo(file)) {
                temp.delete();
                return;
            }
        }
        pruneDisk(dir);
    }

    private static void pruneDisk(File dir) {
        File[] files = dir.listFiles();
        if (files == null) return;
        List<File> cached = new ArrayList<>();
        for (File file : files) {
            String name = file.getName();
            if (file.isFile() && name.startsWith("catalog-") && name.endsWith(".bin")) cached.add(file);
        }
        if (cached.size() <= MAX_CACHE_ENTRIES) return;
        cached.sort((a, b) -> Long.compare(a.lastModified(), b.lastModified()));
        for (int i = 0; i < cached.size() - MAX_CACHE_ENTRIES; i++) cached.get(i).delete();
    }

    /** Local catalog cache metadata as JSON, or null for an invalid catalog path. Read-only. */
    static String cacheStatus(String path) {
        if (catalogUrl(path) == null) return null;
        CacheEntry entry = cacheGet(path);
        long now = nowMillis();
        if (entry == null) {
            return "{\"hasCache\":false,\"cachedAt\":0,\"ageMs\":-1,\"stale\":true,\"etag\":\"\"}";
        }
        long age = now - entry.fetchedAtMillis;
        return "{\"hasCache\":true,\"cachedAt\":" + entry.fetchedAtMillis
                + ",\"ageMs\":" + Math.max(0L, age)
                + ",\"stale\":" + !isFresh(entry, now)
                + ",\"etag\":" + jsonString(entry.etag) + "}";
    }

    private static String jsonString(String value) {
        if (value == null) return "\"\"";
        StringBuilder out = new StringBuilder(value.length() + 2).append('"');
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c == '"' || c == '\\') out.append('\\').append(c);
            else if (c < 0x20) out.append(String.format(Locale.ROOT, "\\u%04x", (int) c));
            else out.append(c);
        }
        return out.append('"').toString();
    }

    static Result getFile(String path) throws IOException {
        String api = fileApiUrl(path), raw = fileUrl(path);
        if (api == null || raw == null) throw new IOException("Invalid file path");
        long deadline = System.nanoTime() + FILE_TIMEOUT_NANOS;
        try {
            return fetchFile(api, path, CATALOG_PREFIX, FILE_REF, "application/vnd.github.raw+json", deadline);
        } catch (IOException primary) {
            // API raw media shares the anonymous API quota; raw.githubusercontent.com is the fallback.
            try {
                return fetchFile(raw, path, RAW_PREFIX, "", "*/*", deadline);
            } catch (IOException fallback) {
                if (primary instanceof HttpError || primary instanceof TimeoutError) throw primary;
                throw fallback;
            }
        }
    }
}
