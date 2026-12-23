package cn.jiandu.reader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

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
        if (args.length == 1 && "--live".equals(args[0])) {
            EbookClient.Result catalog = EbookClient.getCatalog("01_economist");
            check(catalog.data.length > 0 && catalog.data[0] == '[', "Live catalog JSON");
            EbookClient.getCatalog("01_economist/te_2026.12.12");
            EbookClient.Result epub = EbookClient.getFile(ECONOMIST_EPUB);
            check(epub.data.length > 1000 && EbookClient.validMagic(ECONOMIST_EPUB, epub.data), "Live EPUB");
            System.out.println("PASS live GET " + ECONOMIST_EPUB + " (" + epub.data.length + " bytes)");
        }
    }
}
