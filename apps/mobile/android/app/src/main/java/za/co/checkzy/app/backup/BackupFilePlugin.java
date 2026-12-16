package za.co.checkzy.app.backup;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;
import android.util.Log;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Saves an encrypted backup where the user chooses (Storage Access Framework): no storage permission, never logs contents. */
@CapacitorPlugin(name = "BackupFile")
public class BackupFilePlugin extends Plugin {

    private static final String TAG = "BackupFile";

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override
    protected void handleOnDestroy() {
        io.shutdownNow();
        super.handleOnDestroy();
    }

    /** Opens the system "Save to" dialog; resolves { saved: true } once written, { saved: false } if the user backs out. */
    @PluginMethod
    public void save(PluginCall call) {
        String fileName = call.getString("fileName");
        String data = call.getString("data");
        if (!BackupFilePolicy.isValidFileName(fileName)) {
            call.reject("A valid backup file name is required", "INVALID_ARGUMENT");
            return;
        }
        if (data == null || data.isEmpty()) {
            call.reject("Backup data is required", "INVALID_ARGUMENT");
            return;
        }
        if (BackupFilePolicy.isTooLarge(BackupFilePolicy.decodedLength(data.length()))) {
            call.reject("The backup is too large", "TOO_LARGE");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(BackupFilePolicy.MIME_TYPE)
            .putExtra(Intent.EXTRA_TITLE, fileName);
        startActivityForResult(call, intent, "onDocumentChosen");
    }

    @ActivityCallback
    private void onDocumentChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent intent = result.getData();
        Uri uri = intent == null ? null : intent.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            call.resolve(saved(false));
            return;
        }
        String data = call.getString("data");
        io.execute(() -> write(call, uri, data));
    }

    private void write(PluginCall call, Uri uri, String data) {
        ContentResolver resolver = getContext().getContentResolver();
        byte[] bytes = null;
        try {
            bytes = Base64.decode(data, Base64.NO_WRAP);
            try (OutputStream out = open(resolver, uri)) {
                out.write(bytes);
            }
            call.resolve(saved(true));
        } catch (IllegalArgumentException e) {
            warn(e);
            deleteQuietly(resolver, uri);
            call.reject("Backup data is not valid", "INVALID_ARGUMENT");
        } catch (IOException | SecurityException e) {
            warn(e);
            deleteQuietly(resolver, uri);
            call.reject("Could not write the backup", "WRITE_FAILED");
        } finally {
            if (bytes != null) Arrays.fill(bytes, (byte) 0);
        }
    }

    /** "wt" truncates a file being replaced; a provider without it gets plain "w". */
    private static OutputStream open(ContentResolver resolver, Uri uri) throws IOException {
        OutputStream out;
        try {
            out = resolver.openOutputStream(uri, "wt");
        } catch (FileNotFoundException | IllegalArgumentException e) {
            out = resolver.openOutputStream(uri, "w");
        }
        if (out == null) throw new IOException("No output stream");
        return out;
    }

    /** A half-written backup is worse than none: remove the document the dialog created. */
    private static void deleteQuietly(ContentResolver resolver, Uri uri) {
        try {
            DocumentsContract.deleteDocument(resolver, uri);
        } catch (Exception e) {
            warn(e);
        }
    }

    private static JSObject saved(boolean saved) {
        JSObject result = new JSObject();
        result.put("saved", saved);
        return result;
    }

    /** Only the exception type: never the URI, the name or the contents. */
    private static void warn(Exception e) {
        Log.w(TAG, "save failed: " + e.getClass().getSimpleName());
    }
}
