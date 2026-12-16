package za.co.checkzy.app.share;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/** Imports a PDF shared (SEND) or opened (VIEW) into Checkzy: checked, copied to private cache off the main thread, never logged. */
@CapacitorPlugin(name = "StatementShare")
public class StatementSharePlugin extends Plugin {

    static final String EVENT = "statementShared";
    private static final String TAG = "StatementShare";
    private static final String DIR = "shared-statements";
    private static final Pattern ID = Pattern.compile("^[0-9a-f-]{36}$");
    private static final int BUFFER = 64 * 1024;

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override
    public void load() {
        // Copies left by an earlier run are stale: JavaScript deletes each one after reading it.
        io.execute(this::deleteAllCopies);
        // A relaunched task replays the share that first opened it; its read grant is gone, so a denied read stays silent.
        Intent launch = getActivity().getIntent();
        if (handle(launch, true)) getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        handle(intent, false);
    }

    @Override
    protected void handleOnDestroy() {
        io.shutdownNow();
        super.handleOnDestroy();
    }

    /** Deletes the app-private copy once JavaScript has read it. */
    @PluginMethod
    public void release(PluginCall call) {
        String id = call.getString("id");
        if (id == null || !ID.matcher(id).matches()) {
            call.reject("A valid id is required", "INVALID_ARGUMENT");
            return;
        }
        io.execute(() -> {
            File copy = new File(directory(), id + ".pdf");
            if (copy.exists() && !copy.delete()) {
                call.reject("Could not delete the copy", "DELETE_FAILED");
                return;
            }
            call.resolve();
        });
    }

    /** "Delete all data": removes every app-private copy still waiting (normally none). */
    @PluginMethod
    public void releaseAll(PluginCall call) {
        io.execute(() -> {
            deleteAllCopies();
            call.resolve();
        });
    }

    private boolean handle(Intent intent, boolean silentIfDenied) {
        if (intent == null) return false;
        String action = intent.getAction();
        Uri uri;
        if (Intent.ACTION_SEND.equals(action)) uri = streamOf(intent);
        else if (Intent.ACTION_VIEW.equals(action)) uri = intent.getData();
        else return false;
        io.execute(() -> receive(uri, silentIfDenied));
        return true;
    }

    /** EXTRA_STREAM, else the ClipData or data URI (a replayed launch intent can lose its extras). */
    @SuppressWarnings("deprecation")
    private static Uri streamOf(Intent intent) {
        Uri stream = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class)
            : intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if (stream != null) return stream;
        ClipData clip = intent.getClipData();
        if (clip != null && clip.getItemCount() > 0 && clip.getItemAt(0).getUri() != null) return clip.getItemAt(0).getUri();
        return intent.getData();
    }

    private void receive(Uri uri, boolean silentIfDenied) {
        if (uri == null && silentIfDenied) return;
        if (uri == null || !SharedPdfPolicy.isAllowedSource(uri.getScheme(), uri.getAuthority(), getContext().getPackageName())) {
            reject(SharedPdfPolicy.Rejection.UNREADABLE);
            return;
        }
        ContentResolver resolver = getContext().getContentResolver();
        String name = null;
        long size = -1;
        try (Cursor cursor = resolver.query(uri, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                if (!cursor.isNull(0)) name = cursor.getString(0);
                if (!cursor.isNull(1)) size = cursor.getLong(1);
            }
        } catch (SecurityException e) {
            warn("query", e);
            if (!silentIfDenied) reject(SharedPdfPolicy.Rejection.UNREADABLE);
            return;
        } catch (RuntimeException e) {
            warn("query", e);
            reject(SharedPdfPolicy.Rejection.UNREADABLE);
            return;
        }
        if (!SharedPdfPolicy.isPdf(resolver.getType(uri), name)) {
            reject(SharedPdfPolicy.Rejection.NOT_PDF);
            return;
        }
        if (SharedPdfPolicy.isTooLarge(size)) {
            reject(SharedPdfPolicy.Rejection.TOO_LARGE);
            return;
        }
        String id = UUID.randomUUID().toString();
        File copy = new File(directory(), id + ".pdf");
        try {
            long copied = copyAtMost(resolver, uri, copy);
            if (copied > SharedPdfPolicy.MAX_BYTES) {
                deleteQuietly(copy);
                reject(SharedPdfPolicy.Rejection.TOO_LARGE);
                return;
            }
            JSObject event = new JSObject();
            event.put("status", "ok");
            event.put("id", id);
            event.put("name", SharedPdfPolicy.safeName(name));
            event.put("sizeBytes", copied);
            event.put("path", copy.getAbsolutePath());
            // Retained until JavaScript listens: a cold start delivers it once the app is ready.
            notifyListeners(EVENT, event, true);
        } catch (SecurityException e) {
            warn("copy", e);
            deleteQuietly(copy);
            if (!silentIfDenied) reject(SharedPdfPolicy.Rejection.UNREADABLE);
        } catch (IOException e) {
            warn("copy", e);
            deleteQuietly(copy);
            reject(SharedPdfPolicy.Rejection.UNREADABLE);
        }
    }

    /** Copies up to MAX_BYTES + 1 bytes, so an oversized stream is caught without reading all of it. */
    private static long copyAtMost(ContentResolver resolver, Uri uri, File target) throws IOException {
        try (InputStream in = resolver.openInputStream(uri); OutputStream out = new FileOutputStream(target)) {
            if (in == null) throw new IOException("No stream");
            byte[] buffer = new byte[BUFFER];
            long total = 0;
            int read;
            while ((read = in.read(buffer)) != -1) {
                total += read;
                if (total > SharedPdfPolicy.MAX_BYTES) return total;
                out.write(buffer, 0, read);
            }
            return total;
        }
    }

    /** Only the exception type: never the URI, name or contents. */
    private static void warn(String step, Exception e) {
        Log.w(TAG, step + " failed: " + e.getClass().getSimpleName());
    }

    private void reject(SharedPdfPolicy.Rejection reason) {
        JSObject event = new JSObject();
        event.put("status", "rejected");
        event.put("reason", reason.code);
        notifyListeners(EVENT, event, true);
    }

    private File directory() {
        File dir = new File(getContext().getCacheDir(), DIR);
        if (!dir.isDirectory()) dir.mkdirs();
        return dir;
    }

    private void deleteAllCopies() {
        File[] files = directory().listFiles();
        if (files == null) return;
        for (File file : files) deleteQuietly(file);
    }

    private static void deleteQuietly(File file) {
        if (file.exists() && !file.delete()) file.deleteOnExit();
    }
}
