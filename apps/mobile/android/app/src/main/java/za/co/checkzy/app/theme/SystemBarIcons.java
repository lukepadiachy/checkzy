package za.co.checkzy.app.theme;

import android.app.Activity;
import android.content.res.Configuration;
import android.view.View;
import android.view.Window;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import za.co.checkzy.app.R;

/**
 * Keeps the status and navigation bar icons readable when the phone's theme changes while Checkzy is open (CHE-15).
 *
 * <p>Capacitor's built-in SystemBars plugin picks the icon colour at launch, but on a theme change it re-applies the
 * colour it picked then: it stores the resolved LIGHT/DARK instead of DEFAULT. The activity handles uiMode itself
 * (AndroidManifest configChanges, so the WebView and the user's place survive), so nothing else updates them.
 */
public final class SystemBarIcons {

    private SystemBarIcons() {}

    /** Dark icons on the light theme, light icons on the dark one. Unknown night mode means Android draws light. */
    public static boolean darkIcons(int uiMode) {
        return (uiMode & Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_YES;
    }

    /** Matches the bars and the window background (shown through the transparent WebView) to the current theme. */
    public static void apply(Activity activity, Configuration config) {
        Window window = activity.getWindow();
        View decor = window.getDecorView();
        boolean dark = darkIcons(config.uiMode);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
        controller.setAppearanceLightStatusBars(dark);
        controller.setAppearanceLightNavigationBars(dark);
        // SystemBars also resets this from the launch theme; the resources already hold the new values-night colour.
        decor.setBackgroundColor(ContextCompat.getColor(activity, R.color.window_background));
    }
}
