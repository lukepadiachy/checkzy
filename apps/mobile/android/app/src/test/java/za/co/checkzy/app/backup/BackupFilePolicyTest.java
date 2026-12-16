package za.co.checkzy.app.backup;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class BackupFilePolicyTest {

    @Test
    public void acceptsTheNamesTheAppMakes() {
        assertTrue(BackupFilePolicy.isValidFileName("checkzy-backup-2026-12-16.checkzy"));
    }

    @Test
    public void rejectsPathsOtherExtensionsAndEmptyNames() {
        assertFalse(BackupFilePolicy.isValidFileName(null));
        assertFalse(BackupFilePolicy.isValidFileName(""));
        assertFalse(BackupFilePolicy.isValidFileName(".checkzy"));
        assertFalse(BackupFilePolicy.isValidFileName("../secret.checkzy"));
        assertFalse(BackupFilePolicy.isValidFileName("a/b.checkzy"));
        assertFalse(BackupFilePolicy.isValidFileName("backup.pdf"));
        assertFalse(BackupFilePolicy.isValidFileName("back..up.checkzy"));
    }

    @Test
    public void rejectsOverlongNames() {
        assertFalse(BackupFilePolicy.isValidFileName("a".repeat(81) + ".checkzy"));
    }

    @Test
    public void estimatesTheDecodedSizeFromBase64() {
        assertEquals(6, BackupFilePolicy.decodedLength(4));
        assertTrue(BackupFilePolicy.decodedLength(8) >= 6);
    }

    @Test
    public void capsTheSizeAt64Megabytes() {
        assertFalse(BackupFilePolicy.isTooLarge(BackupFilePolicy.MAX_BYTES));
        assertTrue(BackupFilePolicy.isTooLarge(BackupFilePolicy.MAX_BYTES + 1));
    }
}
