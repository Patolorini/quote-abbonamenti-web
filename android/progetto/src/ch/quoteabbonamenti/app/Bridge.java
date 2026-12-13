package ch.quoteabbonamenti.app;

import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Vibrator;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;

/**
 * Funzioni del telefono a disposizione dell'interfaccia (window.Android nel JavaScript).
 * I metodi vengono chiamati da un thread della WebView: ciò che tocca l'interfaccia passa da runOnUiThread.
 */
public class Bridge {
    private final MainActivity activity;
    private final SharedPreferences prefs;

    Bridge(MainActivity activity) {
        this.activity = activity;
        this.prefs = activity.getSharedPreferences("quote", Context.MODE_PRIVATE);
    }

    // ---- dati

    @JavascriptInterface
    public void saveData(String json) {
        prefs.edit().putString("data", json).apply();
    }

    /** Con il blocco attivo, l'anteprima nelle app recenti non mostra i dati. */
    @JavascriptInterface
    public void setPrivacy(final boolean on) {
        // Salvato anche per le notifiche: dopo un riavvio l'interfaccia non c'è, ma il blocco resta attivo.
        prefs.edit().putBoolean(Notifier.PREF_PRIVACY, on).apply();
        activity.setPrivacy(on);
    }

    @JavascriptInterface
    public String loadData() {
        return prefs.getString("data", null);
    }

    // ---- notifiche

    @JavascriptInterface
    public void scheduleAll(String json) {
        Notifier.scheduleAll(activity, json);
    }

    @JavascriptInterface
    public String takePending() {
        return Notifier.takePending(activity);
    }

    @JavascriptInterface
    public boolean notificationsAllowed() {
        if (Build.VERSION.SDK_INT >= 33
                && activity.checkSelfPermission(Notifier.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= 24) {
            try {
                NotificationManager nm = (NotificationManager) activity.getSystemService(Context.NOTIFICATION_SERVICE);
                return (Boolean) NotificationManager.class.getMethod("areNotificationsEnabled").invoke(nm);
            } catch (Exception ignored) { }
        }
        return true;
    }

    @JavascriptInterface
    public void requestNotifications() {
        activity.askNotificationPermission();
    }

    // ---- sblocco

    @JavascriptInterface
    public boolean hasLock() {
        KeyguardManager km = (KeyguardManager) activity.getSystemService(Context.KEYGUARD_SERVICE);
        return km != null && km.isDeviceSecure();
    }

    @JavascriptInterface
    public void authenticate() {
        activity.startAuth();
    }

    // ---- link, appunti, file

    @JavascriptInterface
    public void openUrl(String url) {
        activity.openExternal(url);
    }

    @JavascriptInterface
    public void copy(final String text) {
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                ClipboardManager cm = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Quote Abbonamenti", text));
            }
        });
    }

    @JavascriptInterface
    public void saveFile(String name, String mime, String content) {
        activity.startSave(name, mime, content);
    }

    @JavascriptInterface
    public void openFile() {
        activity.startOpen();
    }

    // ---- aspetto

    @JavascriptInterface
    public boolean isNightMode() {
        return activity.isNightMode();
    }

    /** Colora barra di stato e barra di navigazione come lo sfondo dell'app. */
    @JavascriptInterface
    public void setBars(final String statusHex, final String navHex, final boolean lightBackground) {
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    Window w = activity.getWindow();
                    w.setStatusBarColor(Color.parseColor(statusHex));
                    View decor = w.getDecorView();
                    int flags = decor.getSystemUiVisibility();
                    final int LIGHT_STATUS = 0x00002000; // View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                    final int LIGHT_NAV = 0x00000010;    // View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR (Android 8+)
                    flags = lightBackground ? (flags | LIGHT_STATUS) : (flags & ~LIGHT_STATUS);
                    if (Build.VERSION.SDK_INT >= 26) {
                        w.setNavigationBarColor(Color.parseColor(navHex));
                        flags = lightBackground ? (flags | LIGHT_NAV) : (flags & ~LIGHT_NAV);
                    }
                    decor.setSystemUiVisibility(flags);
                } catch (Exception ignored) { }
            }
        });
    }

    @JavascriptInterface
    public void vibrate() {
        try {
            Vibrator v = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null) v.vibrate(12);
        } catch (Exception ignored) { }
    }
}
