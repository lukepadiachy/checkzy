package za.co.checkzy.app;

import android.content.Intent;
import android.content.res.Configuration;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import za.co.checkzy.app.backup.BackupFilePlugin;
import za.co.checkzy.app.share.StatementSharePlugin;
import za.co.checkzy.app.theme.SystemBarIcons;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // A restored activity (or one opened from Recents) still carries the share that first started it, and its
        // read grant has expired: never import it again.
        boolean fromHistory = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (savedInstanceState != null || fromHistory) setIntent(new Intent(Intent.ACTION_MAIN));
        // In-app plugins are registered before the bridge starts.
        registerPlugin(StatementSharePlugin.class);
        registerPlugin(BackupFilePlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        // super lets the plugins react first (SystemBars re-applies its launch-time icon colour), then this corrects it.
        super.onConfigurationChanged(newConfig);
        SystemBarIcons.apply(this, newConfig);
    }
}
