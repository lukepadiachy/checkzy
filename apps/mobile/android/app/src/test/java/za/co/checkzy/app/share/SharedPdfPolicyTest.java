package za.co.checkzy.app.share;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class SharedPdfPolicyTest {

    private static final String OWN = "za.co.checkzy.app";

    @Test
    public void acceptsContentFromAnotherApp() {
        assertTrue(SharedPdfPolicy.isAllowedSource("content", "com.android.externalstorage.documents", OWN));
        assertTrue(SharedPdfPolicy.isAllowedSource("content", "media", OWN));
    }

    @Test
    public void rejectsFileUrisAndOurOwnProviders() {
        assertFalse(SharedPdfPolicy.isAllowedSource("file", null, OWN));
        assertFalse(SharedPdfPolicy.isAllowedSource("content", "za.co.checkzy.app.fileprovider", OWN));
        assertFalse(SharedPdfPolicy.isAllowedSource("content", OWN, OWN));
        assertFalse(SharedPdfPolicy.isAllowedSource("content", null, OWN));
        assertFalse(SharedPdfPolicy.isAllowedSource(null, "media", OWN));
    }

    @Test
    public void trustsTheProvidersTypeAndOnlyFallsBackToTheNameWhenUntyped() {
        assertTrue(SharedPdfPolicy.isPdf("application/pdf", "anything"));
        assertTrue(SharedPdfPolicy.isPdf("APPLICATION/PDF", null));
        assertFalse(SharedPdfPolicy.isPdf("image/jpeg", "statement.pdf"));
        assertTrue(SharedPdfPolicy.isPdf("application/octet-stream", "Statement.PDF"));
        assertTrue(SharedPdfPolicy.isPdf(null, "statement.pdf"));
        assertFalse(SharedPdfPolicy.isPdf(null, "statement.docx"));
        assertFalse(SharedPdfPolicy.isPdf(null, null));
    }

    @Test
    public void limitsTheSize() {
        assertFalse(SharedPdfPolicy.isTooLarge(-1));
        assertFalse(SharedPdfPolicy.isTooLarge(SharedPdfPolicy.MAX_BYTES));
        assertTrue(SharedPdfPolicy.isTooLarge(SharedPdfPolicy.MAX_BYTES + 1));
    }

    @Test
    public void makesTheDisplayNameSafe() {
        assertEquals("statement.pdf", SharedPdfPolicy.safeName(null));
        assertEquals("statement.pdf", SharedPdfPolicy.safeName("  "));
        assertEquals("evil.pdf", SharedPdfPolicy.safeName("../../evil.pdf"));
        assertEquals("ab.pdf", SharedPdfPolicy.safeName("a\u0000b.pdf"));
        assertEquals(120, SharedPdfPolicy.safeName("x".repeat(300)).length());
    }

    @Test
    public void sendsStableCodes() {
        assertEquals("not-pdf", SharedPdfPolicy.Rejection.NOT_PDF.code);
        assertEquals("too-large", SharedPdfPolicy.Rejection.TOO_LARGE.code);
        assertEquals("unreadable", SharedPdfPolicy.Rejection.UNREADABLE.code);
    }
}
