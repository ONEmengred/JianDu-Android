package cn.jiandu.reader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Run with the JDK, independently of Android. Only --live contacts the publishers. */
public final class NasaClientTest {
    private static final String ARTICLE = "https://www.nasa.gov/aeronautics/aeronautics-stem/bga/basic-object-motion/";
    private static final String SCIENCE = "https://science.nasa.gov/image-article/apod-2026-december-13-geminid-meteors-over-magic-telescopes/";

    private static final String OWID = "https://ourworldindata.org/how-much-development-aid-is-spent-on-climate-change";
    private static final String[][] SOURCES = {
        {"nasa", "https://www.nasa.gov/feed/", ARTICLE, "does not rotate."},
        {"owid", "https://ourworldindata.org/atom.xml", OWID, "article-block__text"},
        {"mit", "https://news.mit.edu/rss/feed", "https://news.mit.edu/2026/from-earth-new-view-of-universe-1211", "news-article--content--body"},
        {"jstor", "https://daily.jstor.org/feed/", "https://daily.jstor.org/six-short-stories-for-a-complicated-christmas/", "entry-content"},
        {"loc", "https://blogs.loc.gov/loc/feed/", "https://blogs.loc.gov/loc/2026/12/what-shades-of-blue-is-ulysses/", "entry-content"},
        {"teachers", "https://blogs.loc.gov/teachers/feed/", "https://blogs.loc.gov/teachers/2026/11/biomimicry-engineering-designs-inspired-by-nature/", "entry-content"}
    };
    private static void check(boolean value, String subject) {
        if (!value) throw new AssertionError(subject);
    }
    private static void expectFailure(byte[] bytes, long deadline) throws Exception {
        try {
            NasaClient.readBody(new ByteArrayInputStream(bytes), deadline);
            throw new AssertionError("Expected a response limit error");
        } catch (IOException expected) {
            check("Response limit".equals(expected.getMessage()), "Unexpected IO error");
        }
    }
    private static void fetch(String url, boolean feed, String marker) throws IOException {
        NasaClient.Result result = NasaClient.get(url, feed);
        String body = new String(result.data, StandardCharsets.UTF_8);
        check(NasaClient.allowed(result.url, feed) && body.contains(marker), "Unexpected response from " + url);
        System.out.println("PASS live GET " + result.url + " (" + result.data.length + " bytes)");
    }
    public static void main(String[] args) throws Exception {
        check(NasaClient.allowed(NasaClient.FEED, true) && !NasaClient.allowed(NasaClient.FEED, false), "RSS endpoint");
        check(NasaClient.allowed("https://www.nasa.gov/feed/?utm_source=web", true)
                && NasaClient.allowed("https://www.nasa.gov/feed", true)
                && NasaClient.allowed("https://ourworldindata.org/atom.xml?x=1", true), "Feed redirect keeps host and path");
        for (String invalidFeed : new String[]{null, "", "http://www.nasa.gov/feed/", "https://www.nasa.gov/feed/extra",
                "https://www.nasa.gov/feed//", "https://www.nasa.gov/feed/?x=1#frag", "https://user@www.nasa.gov/feed/",
                "https://www.nasa.gov:8443/feed/", "https://example.org/feed/", "https://www.nasa.gov/",
                "https://www.nasa.gov/feed/../article", "https://news.mit.edu/rss/other"}) {
            check(!NasaClient.allowed(invalidFeed, true), "Not a feed redirect: " + invalidFeed);
        }
        check(AppInfo.webViewMajor("131.0.6778.200") == 131 && AppInfo.webViewMajor("92") == 92
                && AppInfo.webViewMajor("") == 0 && AppInfo.webViewMajor(null) == 0
                && AppInfo.webViewMajor("beta") == 0 && AppInfo.webViewMajor("99999999999.0") == 0, "WebView version parser");
        check(AppInfo.USER_AGENT.equals("JianDu/" + AppInfo.VERSION_NAME + " (Android; offline reader)"), "App user agent");
        check(!NasaClient.allowed(ARTICLE, true), "Only the configured feed is allowed");
        check(NasaClient.allowed(ARTICLE, false) && NasaClient.allowed(SCIENCE, false), "NASA article links");
        check(NasaClient.allowed(OWID, false) && NasaClient.allowed(OWID + "/", false) && !NasaClient.allowed(OWID, true), "OWID articles");
        check(NasaClient.FEED.equals(NasaClient.feedUrl(null)), "Original default feed");
        check(NasaClient.feedUrl("unknown") == null && NasaClient.feedUrl(ARTICLE) == null, "Unknown feed");
        for (String[] source : SOURCES) {
            check(source[1].equals(NasaClient.feedUrl(source[0])), "Feed ID " + source[0]);
            check(NasaClient.allowed(source[1], true) && !NasaClient.allowed(source[1], false), "Feed " + source[0]);
            check(NasaClient.allowed(source[2], false) && !NasaClient.allowed(source[2], true), "Article " + source[0]);
        }
        check(NasaClient.validType("application/atom+xml; charset=utf-8", true), "Atom type");
        for (String invalid : new String[]{null, "", "http://www.nasa.gov/story/", "https://example.org/story/",
                "https://news.mit.edu/topic/mathematics", "https://daily.jstor.org/tag/music/",
                "https://blogs.loc.gov/loc/2026/12/", "https://blogs.loc.gov/other/2026/12/post/",
                "https://ourworldindata.org/", "https://ourworldindata.org/atom.xml", "https://ourworldindata.org/grapher/data-series",
                "https://www.nasa.gov/", "https://www.nasa.gov/search/", "https://www.nasa.gov/wp-content/file.txt"}) {
            check(!NasaClient.allowed(invalid, false), "Not an article link: " + invalid);
        }
        check(NasaClient.validType("Application/RSS+XML; charset=UTF-8", true), "RSS type");
        check(NasaClient.validType("text/html; charset=utf-8", false), "HTML type");
        check(!NasaClient.validType("text/html", true) && !NasaClient.validType("application/pdf", false)
                && !NasaClient.validType(null, false), "Wrong content types");
        byte[] max = new byte[NasaClient.MAX_BYTES];
        check(NasaClient.readBody(new ByteArrayInputStream(max), System.nanoTime()+5_000_000_000L).length == max.length, "4 MiB boundary");
        expectFailure(new byte[max.length + 1], System.nanoTime()+5_000_000_000L);
        expectFailure(new byte[10], System.nanoTime()-1);
        System.out.println("PASS Java feed and article destinations, media types, size limit and deadline");
        if (args.length == 1 && "--live".equals(args[0])) {
            int failures = 0;
            for (String[] source : SOURCES) {
                try {
                    fetch(source[1], true, source[0].equals("owid") ? "<entry" : "<item");
                    fetch(source[2], false, source[3]);
                } catch (IOException e) {
                    System.err.println(source[0] + ": " + e);
                    failures++;
                }
            }
            fetch(SCIENCE, false, "Geminid Meteors over MAGIC Telescopes");
            check(failures == 0, failures + " publisher requests failed");
        }
    }
}
