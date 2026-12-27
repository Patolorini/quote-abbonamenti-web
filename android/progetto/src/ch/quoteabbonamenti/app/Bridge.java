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

import org.json.JSONArray;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Funzioni del telefono a disposizione dell'interfaccia (window.Android nel JavaScript).
 * I metodi vengono chiamati da un thread della WebView: ciò che tocca l'interfaccia passa da runOnUiThread.
 */
public class Bridge {
    /** Limiti di lunghezza (in caratteri) dei dati che arrivano dalla pagina. Un archivio reale pesa pochi KB/MB. */
    static final int MAX_DATA = 10_000_000;      // saveData: tutto l'archivio
    static final int MAX_FILE = 10_000_000;      // saveFile: contenuto di backup/CSV
    static final int MAX_SCHEDULE = 1_000_000;   // scheduleAll: al massimo 64 notifiche
    static final int MAX_COPY = 100_000;         // copy: testo degli appunti
    static final int MAX_NAME = 100;             // saveFile: nome del file
    private static final Pattern BAD_NAME_CHARS = Pattern.compile("[^\\p{L}\\p{N} ._()\\-]");
    private static final Pattern COLOR = Pattern.compile("^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$");

    private final MainActivity activity;
    private final SharedPreferences prefs;

    Bridge(MainActivity activity) {
        this.activity = activity;
        this.prefs = activity.getSharedPreferences("quote", Context.MODE_PRIVATE);
    }

    /**
     * Vero solo se la pagina attualmente caricata è l'interfaccia locale (file:///android_asset/www/).
     * Il valore lo aggiorna la MainActivity sul thread dell'interfaccia (onPageStarted/shouldOverrideUrlLoading):
     * WebView.getUrl() non si può chiamare da questo thread. Ogni metodo esposto lo controlla per primo.
     */
    private boolean trusted() {
        return activity.isPageTrusted();
    }

    // ---- dati

    @JavascriptInterface
    public void saveData(String json) {
        try {
            if (!trusted() || json == null || json.length() > MAX_DATA) return;
            SharedPreferences.Editor e = prefs.edit().putString("data", json);
            // I pagamenti presi dalla notifica sono al sicuro nei dati solo ora: si può dimenticare la copia di riserva.
            if (Notifier.consumeAwaitingAck()) e.remove(Notifier.PREF_PENDING_TAKEN);
            e.apply();
        } catch (Exception ignored) { }
    }

    /** Con il blocco attivo, l'anteprima nelle app recenti non mostra i dati. */
    @JavascriptInterface
    public void setPrivacy(final boolean on) {
        if (!trusted()) return;
        // Salvato anche per le notifiche: dopo un riavvio l'interfaccia non c'è, ma il blocco resta attivo.
        prefs.edit().putBoolean(Notifier.PREF_PRIVACY, on).apply();
        activity.setPrivacy(on);
    }

    @JavascriptInterface
    public String loadData() {
        if (!trusted()) return null;
        try { return prefs.getString("data", null); } catch (Exception e) { return null; }
    }

    // ---- notifiche

    @JavascriptInterface
    public void scheduleAll(String json) {
        try {
            if (!trusted() || json == null || json.length() > MAX_SCHEDULE) return;
            new JSONArray(json); // JSON non valido: si tengono le notifiche già programmate
            Notifier.scheduleAll(activity, json);
        } catch (Exception ignored) { }
    }

    /** I "Ricordamelo domani" in attesa (e le notifiche ancora rimandabili): [{key, at, ref, items}]. */
    @JavascriptInterface
    public String snoozed() {
        if (!trusted()) return "[]";
        try { return Notifier.snoozed(activity); } catch (Exception e) { return "[]"; }
    }

    /** Le stesse voci ricalcolate con i dati di adesso: [{key, title, body, actions, alt, snooze} | {key, remove: true}]. */
    @JavascriptInterface
    public void updateSnoozed(String json) {
        try {
            // Può superare il limite di scheduleAll (ci sono anche le notifiche già mostrate) e tocca solo voci già salvate.
            if (!trusted() || json == null || json.length() > MAX_DATA) return;
            Notifier.updateSnoozed(activity, json);
        } catch (Exception ignored) { }
    }

    @JavascriptInterface
    public String takePending() {
        if (!trusted()) return "[]";
        try { return Notifier.takePending(activity); } catch (Exception e) { return "[]"; }
    }

    @JavascriptInterface
    public boolean notificationsAllowed() {
        if (!trusted()) return false;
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
        if (!trusted()) return;
        activity.askNotificationPermission();
    }

    // ---- sblocco

    @JavascriptInterface
    public boolean hasLock() {
        if (!trusted()) return false;
        try {
            KeyguardManager km = (KeyguardManager) activity.getSystemService(Context.KEYGUARD_SERVICE);
            return km != null && km.isDeviceSecure();
        } catch (Exception e) { return false; }
    }

    @JavascriptInterface
    public void authenticate() {
        if (!trusted()) return;
        activity.startAuth();
    }

    // ---- link, appunti, file

    @JavascriptInterface
    public void openUrl(String url) {
        if (!trusted()) return;
        activity.openExternal(url);
    }

    @JavascriptInterface
    public void copy(final String text) {
        if (!trusted() || text == null || text.length() > MAX_COPY) return;
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    ClipboardManager cm = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Remabo", text));
                } catch (Exception ignored) { }
            }
        });
    }

    /** Solo application/json (.json) e text/csv (.csv); nome ripulito da percorsi e caratteri strani, al massimo 100 caratteri. */
    @JavascriptInterface
    public void saveFile(String name, String mime, String content) {
        if (!trusted()) return;
        try {
            String m = mime == null ? "" : mime.trim().toLowerCase(Locale.ROOT);
            String ext = m.equals("application/json") ? ".json" : m.equals("text/csv") ? ".csv" : null;
            if (ext == null || content == null || content.length() > MAX_FILE) {
                activity.js("window.onFileSaved && window.onFileSaved(false)");
                return;
            }
            activity.startSave(safeFileName(name, ext), m, content);
        } catch (Exception e) {
            activity.js("window.onFileSaved && window.onFileSaved(false)");
        }
    }

    /** Ultimo tratto del percorso, solo lettere/cifre/spazio/._()- , niente punti iniziali, estensione forzata a quella del tipo. */
    static String safeFileName(String name, String ext) {
        String n = name == null ? "" : name;
        int cut = Math.max(n.lastIndexOf('/'), n.lastIndexOf('\\'));
        if (cut >= 0) n = n.substring(cut + 1);
        n = BAD_NAME_CHARS.matcher(n).replaceAll("_").trim();
        while (n.startsWith(".")) n = n.substring(1);
        if (n.toLowerCase(Locale.ROOT).endsWith(ext)) n = n.substring(0, n.length() - ext.length());
        if (n.length() > MAX_NAME - ext.length()) n = n.substring(0, MAX_NAME - ext.length());
        if (n.isEmpty()) n = "Remabo";
        return n + ext;
    }

    @JavascriptInterface
    public void openFile() {
        if (!trusted()) return;
        activity.startOpen();
    }

    // ---- aspetto

    @JavascriptInterface
    public boolean isNightMode() {
        if (!trusted()) return false;
        return activity.isNightMode();
    }

    /** Colora barra di stato e barra di navigazione come lo sfondo dell'app. */
    @JavascriptInterface
    public void setBars(final String statusHex, final String navHex, final boolean lightBackground) {
        if (!trusted() || statusHex == null || navHex == null
                || !COLOR.matcher(statusHex).matches() || !COLOR.matcher(navHex).matches()) return;
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    if (Build.VERSION.SDK_INT >= 35) activity.setEdgeColor(Color.parseColor(statusHex)); // da Android 15 le barre sono trasparenti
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
        if (!trusted()) return;
        try {
            Vibrator v = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null) v.vibrate(12);
        } catch (Exception ignored) { }
    }
}
