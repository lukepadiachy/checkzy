package za.co.checkzy.app.theme;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.content.res.Configuration;
import org.junit.Test;

public class SystemBarIconsTest {

    @Test
    public void darkIconsOnTheLightTheme() {
        assertTrue(SystemBarIcons.darkIcons(Configuration.UI_MODE_TYPE_NORMAL | Configuration.UI_MODE_NIGHT_NO));
    }

    @Test
    public void lightIconsOnTheDarkTheme() {
        assertFalse(SystemBarIcons.darkIcons(Configuration.UI_MODE_TYPE_NORMAL | Configuration.UI_MODE_NIGHT_YES));
    }

    @Test
    public void darkIconsWhenTheNightModeIsUnknown() {
        // Android draws the light theme when it does not know, so the icons must match it.
        assertTrue(SystemBarIcons.darkIcons(Configuration.UI_MODE_TYPE_NORMAL | Configuration.UI_MODE_NIGHT_UNDEFINED));
    }

    @Test
    public void onlyTheNightBitsDecide() {
        assertFalse(SystemBarIcons.darkIcons(Configuration.UI_MODE_TYPE_CAR | Configuration.UI_MODE_NIGHT_YES));
        assertTrue(SystemBarIcons.darkIcons(Configuration.UI_MODE_TYPE_TELEVISION | Configuration.UI_MODE_NIGHT_NO));
    }
}
