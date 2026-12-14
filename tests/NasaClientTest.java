package cn.jiandu.reader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Run with the JDK, independently of Android. Only --live contacts the two publishers. */
public final class NasaClientTest {
    private static final String ARTICLE = "https://www.nasa.gov/aeronautics/aeronautics-stem/bga/basic-object-motion/";
    private static final String SCIENCE = "https://science.nasa.gov/image-article/apod-2026-december-13-geminid-meteors-over-magic-telescopes/";

    private static final String OWID = "https://ourworldindata.org/how-much-development-aid-is-spent-on-climate-change";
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
        check(!NasaClient.allowed(ARTICLE, true), "Only the configured feed is allowed");
        check(NasaClient.allowed(ARTICLE, false) && NasaClient.allowed(SCIENCE, false), "NASA article links");
        check(NasaClient.allowed(OWID, false) && NasaClient.allowed(OWID + "/", false) && !NasaClient.allowed(OWID, true), "OWID articles");
        for (String invalid : new String[]{null, "", "http://www.nasa.gov/story/", "https://example.org/story/",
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
            fetch(NasaClient.FEED, true, "<item>");
            fetch(ARTICLE, false, "does not rotate.");
            fetch(SCIENCE, false, "Geminid Meteors over MAGIC Telescopes");
            fetch(OWID, false, "article-block__text");
        }
    }
}
