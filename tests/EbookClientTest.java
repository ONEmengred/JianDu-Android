package cn.jiandu.reader;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Stream;

/** Run with the JDK, independently of Android. Only --live contacts GitHub. */
public final class EbookClientTest {
    private static final String ECONOMIST_EPUB = "01_economist/te_2026.12.12/TheEconomist.2026.12.12.epub";
    private static final String ECONOMIST_PDF = "01_economist/te_2026.12.12/TheEconomist.2026.12.12.pdf";
    private static final String WIRED_EPUB = "05_wired/2026.12.02/wired_2026.12.02.epub";
    private static void check(boolean value, String subject) {
        if (!value) throw new AssertionError(subject);
    }
    public static void main(String[] args) throws Exception {
        check(EbookClient.CATALOG_PREFIX.endsWith("awesome-english-ebooks/contents/"), "Catalog prefix");
        check(EbookClient.RAW_PREFIX.endsWith("awesome-english-ebooks/master/"), "Raw prefix");
        check(EbookClient.fileApiUrl(ECONOMIST_EPUB).equals(
                EbookClient.CATALOG_PREFIX + ECONOMIST_EPUB + EbookClient.FILE_REF), "API file URL");
        check(EbookClient.fileApiUrl("01_economist/te_2026.12.12/other.epub") == null, "Invalid API file path");
        for (String path : new String[]{"01_economist", "01_economist/te_2026.12.12", "02_new_yorker",
                "02_new_yorker/2026.12.14", "04_atlantic", "04_atlantic/2026.09.02",
                "05_wired", "05_wired/2026.12.02"}) {
            check(EbookClient.catalogUrl(path) != null, "Catalog path " + path);
            check(!EbookClient.validFile(path), "Catalog is not a file: " + path);
        }
        for (String path : new String[]{null, "", "00_other", "01_economist/te_2026.12", "01_economist/../secret",
                "02_new_yorker/te_2026.12.14", "05_wired/files", "01_economist/te_2026.12.12/"}) {
            check(EbookClient.catalogUrl(path) == null, "Invalid catalog path: " + path);
        }
        check(EbookClient.fileUrl(ECONOMIST_EPUB) != null, "Economist EPUB");
        check(EbookClient.fileUrl(ECONOMIST_PDF) != null, "Economist PDF");
        check(EbookClient.fileUrl(WIRED_EPUB) != null, "Wired EPUB");
        check(EbookClient.fileUrl("02_new_yorker/2026.12.14/new_yorker.2026.12.14.pdf") != null, "New Yorker PDF");
        check(EbookClient.fileUrl("04_atlantic/2026.09.02/Atlantic_2026.09.02.epub") != null, "Atlantic EPUB");
        for (String path : new String[]{null, "", "01_economist/te_2026.12.12/TheEconomist.2026.12.05.epub",
                "01_economist/te_2026.12.12/TheEconomist.2026.12.12.mobi", "01_economist/te_2026.12.12/other.epub",
                "02_new_yorker/2026.12.14/new_yorker.2026.12.13.epub", "04_atlantic/2026.09.02/Atlantic_2026.09.02.mobi",
                "05_wired/2026.12.02/wired_2026.12.02.pdf", "05_wired/2026.12.02/../wired_2026.12.02.epub",
                "https://raw.githubusercontent.com/hehonghui/awesome-english-ebooks/master/" + ECONOMIST_EPUB}) {
            check(EbookClient.fileUrl(path) == null, "Invalid file path: " + path);
        }
        check(EbookClient.catalogType("application/json; charset=utf-8"), "Catalog JSON type");
        check(EbookClient.catalogType("application/vnd.github+json"), "GitHub JSON type");
        check(!EbookClient.catalogType("text/html") && !EbookClient.catalogType(null), "Wrong catalog type");
        check(EbookClient.fileType("application/epub+zip") && EbookClient.fileType("application/pdf")
                && EbookClient.fileType("application/octet-stream")
                && EbookClient.fileType("application/vnd.github.raw+json; charset=utf-8"), "File types");
        check(!EbookClient.fileType("text/html") && !EbookClient.fileType("application/json")
                && !EbookClient.fileType("application/vnd.github+json"), "Wrong file type");
        check(EbookClient.validMagic(ECONOMIST_EPUB, new byte[]{'P', 'K', 3, 4, 0}), "EPUB magic");
        check(EbookClient.validMagic(ECONOMIST_PDF, "%PDF-1.7".getBytes(StandardCharsets.US_ASCII)), "PDF magic");
        check(!EbookClient.validMagic(ECONOMIST_PDF, "<html>".getBytes(StandardCharsets.US_ASCII)), "Wrong magic");
        check(!EbookClient.validMagic(WIRED_EPUB, new byte[]{'P', 'K', 1, 2, 3}), "Wrong archive magic");
        byte[] max = new byte[EbookClient.MAX_CATALOG_BYTES];
        check(EbookClient.readBody(new ByteArrayInputStream(max), System.nanoTime() + 5_000_000_000L,
                EbookClient.MAX_CATALOG_BYTES).length == max.length, "Catalog size boundary");
        try {
            EbookClient.readBody(new ByteArrayInputStream(new byte[max.length + 1]),
                    System.nanoTime() + 5_000_000_000L, EbookClient.MAX_CATALOG_BYTES);
            throw new AssertionError("Expected catalog size error");
        } catch (IOException expected) {
            check(!(expected instanceof EbookClient.TimeoutError), "Catalog size error");
            check("Response limit".equals(expected.getMessage()), "Catalog size error");
        }
        try {
            EbookClient.readBody(new ByteArrayInputStream(new byte[10]),
                    System.nanoTime() - 1, 10);
            throw new AssertionError("Expected timeout error");
        } catch (EbookClient.TimeoutError expected) {
            check("Timeout".equals(expected.getMessage()), "Timeout error");
        }
        byte[] exact = EbookClient.readBody(new ByteArrayInputStream(new byte[100]),
                System.nanoTime() + 5_000_000_000L, 100, 100);
        check(exact.length == 100, "Known-length body is allocated exactly");
        try {
            EbookClient.readBody(new ByteArrayInputStream(new byte[50]),
                    System.nanoTime() + 5_000_000_000L, 100, 100);
            throw new AssertionError("Expected incomplete body error");
        } catch (IOException expected) {
            check("Incomplete response".equals(expected.getMessage()), "Incomplete body error");
        }
        System.out.println("PASS Java ebook paths, types, magic bytes and catalog size limit");
        catalogCacheTests();
        if (args.length == 1 && "--live".equals(args[0])) {
            EbookClient.Result catalog = EbookClient.getCatalog("01_economist");
            check(catalog.data.length > 0 && catalog.data[0] == '[', "Live catalog JSON");
            EbookClient.getCatalog("01_economist/te_2026.12.12");
            EbookClient.Result epub = EbookClient.getFile(ECONOMIST_EPUB);
            check(epub.data.length > 1000 && EbookClient.validMagic(ECONOMIST_EPUB, epub.data), "Live EPUB");
            System.out.println("PASS live GET " + ECONOMIST_EPUB + " (" + epub.data.length + " bytes)");
        }
    }

    /**
     * Offline catalog-resilience checks against a loopback GitHub stub: fresh cache hit,
     * ETag/304 revalidation, request coalescing, retry backoff, fast rate-limit failure
     * and disk persistence. No external network is used.
     */
    private static void catalogCacheTests() throws Exception {
        Path cacheDir = Files.createTempDirectory("jiandu-ebook-cache");
        GitHubStub stub = new GitHubStub();
        try {
            EbookClient.resetForTests();
            EbookClient.setCacheDir(null);
            EbookClient.setCatalogBaseForTests(stub.base());
            AtomicLong clock = new AtomicLong(1_800_000_000_000L);
            EbookClient.setWallClockForTests(clock::get);

            // 1) First request stores body and ETag.
            String economist = "01_economist";
            String economistBody = "[{\"name\":\"te_2026.12.12\",\"type\":\"dir\"}]";
            stub.bodies.put(economist, economistBody);
            stub.etags.put(economist, "\"eco-v1\"");
            EbookClient.Result first = EbookClient.getCatalog(economist);
            check(new String(first.data, StandardCharsets.UTF_8).equals(economistBody), "First catalog body");
            check(!first.cached, "First catalog is a network miss");
            check(stub.hits(economist) == 1, "First catalog hits network once");
            String status = EbookClient.cacheStatus(economist);
            check(status.contains("\"hasCache\":true") && status.contains("\"cachedAt\":1800000000000"),
                    "Cache status reports timestamp: " + status);
            check(EbookClient.cacheStatus("00_other") == null, "Cache status rejects invalid path");

            // 2) Fresh window: repeated request served locally without network.
            EbookClient.Result second = EbookClient.getCatalog(economist);
            check(second.cached && stub.hits(economist) == 1, "Fresh catalog hits cache");
            check(new String(second.data, StandardCharsets.UTF_8).equals(economistBody), "Cached catalog body");
            check(second.cachedAtMillis == 1_800_000_000_000L, "Cached timestamp returned");
            check(stub.ifNoneMatch(economist).isEmpty(), "Fresh hit sends no conditional request");

            // 3) After the fresh window: If-None-Match -> 304 returns the cached body and refreshes the window.
            clock.addAndGet(EbookClient.CATALOG_FRESH_MILLIS + 1000);
            EbookClient.Result revalidated = EbookClient.getCatalog(economist);
            check(stub.hits(economist) == 2, "Stale catalog revalidates once");
            check(stub.ifNoneMatch(economist).size() == 1
                    && "\"eco-v1\"".equals(stub.ifNoneMatch(economist).get(0)),
                    "Sends If-None-Match with stored ETag");
            check(revalidated.cached && new String(revalidated.data, StandardCharsets.UTF_8).equals(economistBody),
                    "304 returns cached body");
            EbookClient.Result after304 = EbookClient.getCatalog(economist);
            check(after304.cached && stub.hits(economist) == 2, "304 refreshes freshness window");

            // 4) force=true bypasses the fresh window but still revalidates through ETag (304).
            EbookClient.Result forced = EbookClient.getCatalog(economist, true);
            check(stub.hits(economist) == 3, "Force revalidates");
            check(new String(forced.data, StandardCharsets.UTF_8).equals(economistBody), "Forced 304 returns cached body");

            // 5) Concurrent requests for one path coalesce into a single network call.
            String newYorker = "02_new_yorker";
            String nyBody = "[{\"name\":\"2026.12.14\",\"type\":\"dir\"}]";
            stub.bodies.put(newYorker, nyBody);
            stub.delays.put(newYorker, 500L);
            CountDownLatch started = new CountDownLatch(1);
            stub.started.put(newYorker, started);
            ExecutorService callers = Executors.newFixedThreadPool(2);
            try {
                Future<EbookClient.Result> a = callers.submit(() -> EbookClient.getCatalog(newYorker));
                check(started.await(5, TimeUnit.SECONDS), "Concurrent first call started");
                Future<EbookClient.Result> b = callers.submit(() -> EbookClient.getCatalog(newYorker));
                EbookClient.Result ra = a.get(10, TimeUnit.SECONDS);
                EbookClient.Result rb = b.get(10, TimeUnit.SECONDS);
                check(stub.hits(newYorker) == 1, "Concurrent catalog calls share one request");
                check(new String(ra.data, StandardCharsets.UTF_8).equals(nyBody)
                        && new String(rb.data, StandardCharsets.UTF_8).equals(nyBody), "Coalesced callers get same body");
            } finally {
                callers.shutdownNow();
            }

            // 6) 5xx is retried with 300ms + 900ms backoff and succeeds.
            String atlantic = "04_atlantic";
            String atlanticBody = "[{\"name\":\"2026.09.02\",\"type\":\"dir\"}]";
            stub.bodies.put(atlantic, atlanticBody);
            stub.failuresRemaining.put(atlantic, new AtomicInteger(2));
            stub.failureStatus.put(atlantic, 503);
            long retryStart = System.nanoTime();
            EbookClient.Result retried = EbookClient.getCatalog(atlantic);
            long retryMs = (System.nanoTime() - retryStart) / 1_000_000L;
            check(new String(retried.data, StandardCharsets.UTF_8).equals(atlanticBody), "Retried catalog body");
            check(stub.hits(atlantic) == 3, "Two 503 responses then success");
            check(retryMs >= 1100, "Retry backoff waits 300ms + 900ms, took " + retryMs + "ms");

            // 7) A truncated body (network-style failure) is retried and succeeds.
            String wiredIssue = "05_wired/2026.12.02";
            String wiredBody = "[{\"name\":\"wired_2026.12.02.epub\",\"type\":\"file\",\"size\":123}]";
            stub.bodies.put(wiredIssue, wiredBody);
            stub.truncatedRemaining.put(wiredIssue, new AtomicInteger(1));
            EbookClient.Result recovered = EbookClient.getCatalog(wiredIssue);
            check(new String(recovered.data, StandardCharsets.UTF_8).equals(wiredBody), "Truncated response retried");
            check(stub.hits(wiredIssue) == 2, "Truncated response retried once");

            // 8) 429 fails fast without retry or backoff and exposes Retry-After.
            String wired = "05_wired";
            stub.rateStatus.put(wired, 429);
            long limitedStart = System.nanoTime();
            try {
                EbookClient.getCatalog(wired);
                throw new AssertionError("Expected 429");
            } catch (EbookClient.HttpError expected) {
                check(expected.status == 429, "429 status");
                check(expected.rateLimited, "429 is a rate limit");
                check(expected.retryAfterSeconds == 30, "Retry-After parsed");
            }
            long limitedMs = (System.nanoTime() - limitedStart) / 1_000_000L;
            check(stub.hits(wired) == 1, "429 is not retried");
            check(limitedMs < 1000, "429 fails fast, took " + limitedMs + "ms");

            // 9) 403 with X-RateLimit-Remaining: 0 is treated as rate limiting too.
            String wiredOld = "05_wired/2026.11.25";
            stub.rateStatus.put(wiredOld, 403);
            try {
                EbookClient.getCatalog(wiredOld);
                throw new AssertionError("Expected 403");
            } catch (EbookClient.HttpError expected) {
                check(expected.status == 403 && expected.rateLimited, "403 with zero remaining is rate limited");
            }
            check(stub.hits(wiredOld) == 1, "403 rate limit is not retried");

            // 10) Disk cache survives a cleared memory cache: fresh hit without network,
            //     then ETag 304 after the fresh window expires.
            EbookClient.setCacheDir(cacheDir.toFile());
            EbookClient.resetForTests();
            EbookClient.setCatalogBaseForTests(stub.base());
            AtomicLong diskClock = new AtomicLong(1_900_000_000_000L);
            EbookClient.setWallClockForTests(diskClock::get);
            String diskPath = "01_economist/te_2026.12.12";
            String diskBody = "[{\"name\":\"TheEconomist.2026.12.12.epub\",\"type\":\"file\",\"size\":42}]";
            stub.bodies.put(diskPath, diskBody);
            stub.etags.put(diskPath, "\"issue-v1\"");
            EbookClient.Result written = EbookClient.getCatalog(diskPath);
            check(stub.hits(diskPath) == 1 && !written.cached, "Disk cache seed request");
            EbookClient.resetForTests();
            EbookClient.setCatalogBaseForTests(stub.base());
            EbookClient.setWallClockForTests(diskClock::get);
            EbookClient.Result fromDisk = EbookClient.getCatalog(diskPath);
            check(fromDisk.cached && new String(fromDisk.data, StandardCharsets.UTF_8).equals(diskBody),
                    "Fresh disk cache hit");
            check(stub.hits(diskPath) == 1, "Fresh disk cache avoids network");
            diskClock.addAndGet(EbookClient.CATALOG_FRESH_MILLIS + 1000);
            EbookClient.resetForTests();
            EbookClient.setCatalogBaseForTests(stub.base());
            EbookClient.setWallClockForTests(diskClock::get);
            EbookClient.Result disk304 = EbookClient.getCatalog(diskPath);
            check(stub.hits(diskPath) == 2, "Expired disk cache revalidates");
            check(stub.ifNoneMatch(diskPath).size() == 1
                    && "\"issue-v1\"".equals(stub.ifNoneMatch(diskPath).get(0)),
                    "Disk cache persists ETag");
            check(disk304.cached && new String(disk304.data, StandardCharsets.UTF_8).equals(diskBody),
                    "Disk 304 returns stored body");
        } finally {
            EbookClient.resetForTests();
            EbookClient.setCacheDir(null);
            stub.close();
            deleteTree(cacheDir);
        }
        System.out.println("PASS Java catalog cache: fresh hit, ETag 304, coalescing, retry backoff, rate limit, disk persistence");
    }

    private static void deleteTree(Path root) throws IOException {
        if (!Files.exists(root)) return;
        try (Stream<Path> walk = Files.walk(root)) {
            walk.sorted(Comparator.reverseOrder()).forEach(path -> {
                try { Files.deleteIfExists(path); } catch (IOException ignored) { }
            });
        }
    }

    /** Minimal loopback GitHub Contents stub for offline catalog tests. */
    private static final class GitHubStub implements AutoCloseable {
        final HttpServer server;
        final ExecutorService pool = Executors.newCachedThreadPool();
        final Map<String, AtomicInteger> hits = new ConcurrentHashMap<>();
        final Map<String, List<String>> ifNoneMatch = new ConcurrentHashMap<>();
        final Map<String, String> bodies = new ConcurrentHashMap<>();
        final Map<String, String> etags = new ConcurrentHashMap<>();
        final Map<String, AtomicInteger> failuresRemaining = new ConcurrentHashMap<>();
        final Map<String, Integer> failureStatus = new ConcurrentHashMap<>();
        final Map<String, AtomicInteger> truncatedRemaining = new ConcurrentHashMap<>();
        final Map<String, Integer> rateStatus = new ConcurrentHashMap<>();
        final Map<String, Long> delays = new ConcurrentHashMap<>();
        final Map<String, CountDownLatch> started = new ConcurrentHashMap<>();

        GitHubStub() throws IOException {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.setExecutor(pool);
            server.createContext("/contents/", this::handle);
            server.start();
        }

        String base() {
            return "http://127.0.0.1:" + server.getAddress().getPort() + "/contents/";
        }

        int hits(String path) {
            AtomicInteger count = hits.get(path);
            return count == null ? 0 : count.get();
        }

        List<String> ifNoneMatch(String path) {
            List<String> seen = ifNoneMatch.get(path);
            return seen == null ? java.util.Collections.emptyList() : seen;
        }

        private void handle(HttpExchange exchange) throws IOException {
            try {
                String path = exchange.getRequestURI().getPath();
                String rel = path.startsWith("/contents/") ? path.substring("/contents/".length()) : path;
                if (rel.endsWith("/")) rel = rel.substring(0, rel.length() - 1);
                hits.computeIfAbsent(rel, key -> new AtomicInteger()).incrementAndGet();
                String header = exchange.getRequestHeaders().getFirst("If-None-Match");
                if (header != null) {
                    ifNoneMatch.computeIfAbsent(rel, key -> new CopyOnWriteArrayList<>()).add(header);
                }
                CountDownLatch latch = started.get(rel);
                if (latch != null) latch.countDown();
                Long delay = delays.get(rel);
                if (delay != null) {
                    try { Thread.sleep(delay); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); }
                }
                Integer rate = rateStatus.get(rel);
                if (rate != null) {
                    exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
                    exchange.getResponseHeaders().set("X-RateLimit-Remaining", "0");
                    if (rate == 429) exchange.getResponseHeaders().set("Retry-After", "30");
                    byte[] body = "{\"message\":\"rate limited\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.sendResponseHeaders(rate, body.length);
                    try (OutputStream out = exchange.getResponseBody()) { out.write(body); }
                    return;
                }
                AtomicInteger truncated = truncatedRemaining.get(rel);
                if (truncated != null && truncated.getAndDecrement() > 0) {
                    exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
                    exchange.sendResponseHeaders(200, 100);
                    try (OutputStream out = exchange.getResponseBody()) {
                        out.write("[]".getBytes(StandardCharsets.UTF_8));
                        out.flush();
                    }
                    return;
                }
                AtomicInteger failures = failuresRemaining.get(rel);
                if (failures != null && failures.getAndDecrement() > 0) {
                    int status = failureStatus.getOrDefault(rel, 503);
                    exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
                    byte[] body = "{\"message\":\"unavailable\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.sendResponseHeaders(status, body.length);
                    try (OutputStream out = exchange.getResponseBody()) { out.write(body); }
                    return;
                }
                String etag = etags.get(rel);
                if (etag != null) {
                    exchange.getResponseHeaders().set("ETag", etag);
                    if (etag.equals(header)) {
                        exchange.sendResponseHeaders(304, -1);
                        return;
                    }
                }
                byte[] body = bodies.getOrDefault(rel, "[]").getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
                exchange.sendResponseHeaders(200, body.length);
                try (OutputStream out = exchange.getResponseBody()) { out.write(body); }
            } catch (IOException ignored) {
                // The truncated-body case aborts the connection on purpose.
            } finally {
                exchange.close();
            }
        }

        @Override public void close() {
            server.stop(0);
            pool.shutdownNow();
        }
    }
}
