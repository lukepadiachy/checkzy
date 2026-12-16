package za.co.checkzy.app.share;

import java.util.Locale;

/** Decides whether a shared or opened file may be imported. Pure Java, so it is unit-tested without Android. */
public final class SharedPdfPolicy {

    /** Real statements are a few hundred KB; matches MAX_STATEMENT_BYTES in @checkzy/core. */
    public static final long MAX_BYTES = 20L * 1024 * 1024;

    static final String PDF = "application/pdf";
    private static final String UNKNOWN_TYPE = "application/octet-stream";
    private static final int MAX_NAME_LENGTH = 120;
    private static final String FALLBACK_NAME = "statement.pdf";

    /** Stable codes sent to JavaScript. */
    public enum Rejection {
        NOT_PDF("not-pdf"),
        TOO_LARGE("too-large"),
        UNREADABLE("unreadable");

        public final String code;

        Rejection(String code) {
            this.code = code;
        }
    }

    private SharedPdfPolicy() {}

    /** Only content:// from another app: never file:// and never our own providers (no reading our private files). */
    public static boolean isAllowedSource(String scheme, String authority, String ownPackage) {
        if (!"content".equals(scheme) || authority == null) return false;
        return !(authority.equals(ownPackage) || authority.startsWith(ownPackage + "."));
    }

    /** The provider's own type decides; an untyped file passes only with a .pdf name (the bytes are checked again later). */
    public static boolean isPdf(String resolvedType, String displayName) {
        if (resolvedType != null && !UNKNOWN_TYPE.equals(resolvedType)) {
            return PDF.equals(resolvedType.toLowerCase(Locale.ROOT));
        }
        return displayName != null && displayName.toLowerCase(Locale.ROOT).endsWith(".pdf");
    }

    /** Size as the provider reports it; -1 when unknown (then the copy enforces the limit). */
    public static boolean isTooLarge(long reportedSize) {
        return reportedSize > MAX_BYTES;
    }

    /** A display name safe to show: no path, no control characters, bounded length. */
    public static String safeName(String displayName) {
        if (displayName == null) return FALLBACK_NAME;
        String name = displayName.substring(Math.max(displayName.lastIndexOf('/'), displayName.lastIndexOf('\\')) + 1);
        name = name.replaceAll("\\p{Cntrl}", "").trim();
        if (name.isEmpty()) return FALLBACK_NAME;
        return name.length() > MAX_NAME_LENGTH ? name.substring(0, MAX_NAME_LENGTH) : name;
    }
}
