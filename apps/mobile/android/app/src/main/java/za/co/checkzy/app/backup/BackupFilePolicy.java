package za.co.checkzy.app.backup;

import java.util.regex.Pattern;

/** Checks what JavaScript asks BackupFilePlugin to save. Pure Java, so it is unit-tested without Android. */
public final class BackupFilePolicy {

    /** The file is opaque ciphertext; a generic type keeps every document provider willing to store it. */
    public static final String MIME_TYPE = "application/octet-stream";

    /** Far above a 25,000-row backup (a few MB); stops a runaway payload from filling the user's storage. */
    public static final long MAX_BYTES = 64L * 1024 * 1024;

    private static final Pattern FILE_NAME = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9._-]{0,79}\\.checkzy$");

    private BackupFilePolicy() {}

    /** Only names the app makes ("checkzy-backup-2026-12-16.checkzy"): no paths, no other extensions. */
    public static boolean isValidFileName(String name) {
        return name != null && FILE_NAME.matcher(name).matches() && !name.contains("..");
    }

    /** Bytes a base64 string of this length decodes to, at most. */
    public static long decodedLength(long base64Length) {
        return (base64Length / 4) * 3 + 3;
    }

    public static boolean isTooLarge(long bytes) {
        return bytes > MAX_BYTES;
    }
}
