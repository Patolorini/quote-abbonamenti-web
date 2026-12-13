package ch.quoteabbonamenti.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.lang.ref.WeakReference;

/**
 * Finestra unica dell'app: mostra l'interfaccia (assets/www/index.html) in una WebView
 * e le dà accesso alle funzioni del telefono tramite {@link Bridge}.
 */
public class MainActivity extends Activity {
    static final int REQ_AUTH = 1, REQ_SAVE = 2, REQ_OPEN = 3, REQ_PERM = 4;

    private static WeakReference<MainActivity> current = new WeakReference<>(null);

    WebView web;
    private long pausedAt = 0;
    private boolean firstResume = true;
    /** Vero quando siamo usciti per una schermata nostra (sblocco, file, permesso, WhatsApp). */
    private boolean internalLeave = false;
    private String pendingSaveContent;
    private static long lastRenderGone = -100_000;

    static MainActivity current() { return current.get(); }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        current = new WeakReference<>(this);
        Notifier.createChannel(this);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); // gli asset (file:///android_asset/) restano leggibili comunque
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setAllowContentAccess(false);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("file:///android_asset/")) return false;
                if (isAllowedExternal(url)) openExternal(url);
                return true;
            }

            /** Il processo della WebView è morto (memoria o crash): senza questo l'app si chiuderebbe. Si ricrea la schermata. */
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                long nowMs = SystemClock.elapsedRealtime();
                boolean loop = nowMs - lastRenderGone < 30_000;
                lastRenderGone = nowMs;
                try {
                    android.view.ViewGroup parent = (android.view.ViewGroup) view.getParent();
                    if (parent != null) parent.removeView(view);
                    view.destroy();
                } catch (Exception ignored) { }
                web = null;
                // L'interfaccia riparte dallo sblocco: i dati sono salvati nelle preferenze, non nella WebView.
                if (loop) finish(); else recreate();
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(this), "Android");
        setContentView(web);
        web.loadUrl("file:///android_asset/www/index.html");
    }

    // ---------------------------------------------------------------- ciclo di vita

    @Override
    protected void onPause() {
        super.onPause();
        pausedAt = SystemClock.elapsedRealtime();
        if (!internalLeave) js("window.onAppPause && window.onAppPause()");
    }

    @Override
    protected void onResume() {
        super.onResume();
        current = new WeakReference<>(this);
        if (firstResume) { firstResume = false; return; }
        long away = SystemClock.elapsedRealtime() - pausedAt;
        // Tornando da una schermata nostra entro 5 minuti non chiediamo di nuovo lo sblocco.
        if (internalLeave && away < 5 * 60 * 1000) {
            internalLeave = false;
            js("window.onPendingPayments && window.onPendingPayments()");
            return;
        }
        internalLeave = false;
        js("window.onAppResume && window.onAppResume(" + away + ")");
    }

    @Override
    protected void onDestroy() {
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        js("window.onNightModeChanged && window.onNightModeChanged()");
    }

    @Override
    public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.onBack ? window.onBack() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (!"true".equals(value)) finish();
            }
        });
    }

    // ---------------------------------------------------------------- funzioni per il Bridge

    /** Nasconde l'anteprima nelle app recenti: Android 13+ con setRecentsScreenshotEnabled, prima con FLAG_SECURE. */
    void setPrivacy(final boolean on) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 33) {
                    try {
                        Activity.class.getMethod("setRecentsScreenshotEnabled", boolean.class).invoke(MainActivity.this, !on);
                        return;
                    } catch (Exception e) { /* passa a FLAG_SECURE */ }
                }
                if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            }
        });
    }

    void js(final String code) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript(code, null);
            }
        });
    }

    boolean isNightMode() {
        int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    /** Solo i link che l'app costruisce da sé: WhatsApp (https://wa.me/...) e SMS. */
    static boolean isAllowedExternal(String url) {
        if (url == null) return false;
        Uri u = Uri.parse(url);
        String sc = u.getScheme();
        if (sc == null) return false;
        sc = sc.toLowerCase(java.util.Locale.ROOT);
        if (sc.equals("sms")) return true;
        if (sc.equals("https")) return "wa.me".equals(u.getHost());
        return false;
    }

    void openExternal(final String url) {
        if (!isAllowedExternal(url)) { js("window.toast && window.toast('Link non consentito')"); return; }
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    internalLeave = true;
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    i.addCategory(Intent.CATEGORY_BROWSABLE);
                    startActivity(i);
                } catch (Exception e) {
                    internalLeave = false;
                    js("window.toast && window.toast('Nessuna app può aprire questo link')");
                }
            }
        });
    }

    void startAuth() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
                if (km == null || !km.isDeviceSecure()) { authResult(true); return; }
                Intent i = km.createConfirmDeviceCredentialIntent("Quote Abbonamenti",
                        "Sblocca per vedere i tuoi abbonamenti e i pagamenti");
                if (i == null) { authResult(true); return; }
                internalLeave = true;
                startActivityForResult(i, REQ_AUTH);
            }
        });
    }

    private void authResult(boolean ok) {
        js("window.onAuthResult && window.onAuthResult(" + ok + ")");
    }

    void startSave(final String name, final String mime, String content) {
        pendingSaveContent = content;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(mime);
                i.putExtra(Intent.EXTRA_TITLE, name);
                internalLeave = true;
                try { startActivityForResult(i, REQ_SAVE); }
                catch (Exception e) { internalLeave = false; js("window.onFileSaved && window.onFileSaved(false)"); }
            }
        });
    }

    void startOpen() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                internalLeave = true;
                try { startActivityForResult(i, REQ_OPEN); }
                catch (Exception e) { internalLeave = false; }
            }
        });
    }

    void askNotificationPermission() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Notifier.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    internalLeave = true;
                    requestPermissions(new String[]{Notifier.POST_NOTIFICATIONS}, REQ_PERM);
                } else {
                    // Notifiche spente a mano: apriamo le impostazioni dell'app.
                    try {
                        Intent i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS");
                        i.putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
                        internalLeave = true;
                        startActivity(i);
                    } catch (Exception e) {
                        internalLeave = false;
                    }
                }
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_PERM) js("window.onNotificationsChanged && window.onNotificationsChanged()");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_AUTH) {
            authResult(resultCode == RESULT_OK);
        } else if (requestCode == REQ_SAVE) {
            boolean ok = false;
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingSaveContent != null) {
                try {
                    OutputStream out = getContentResolver().openOutputStream(data.getData());
                    if (out != null) {
                        out.write(pendingSaveContent.getBytes("UTF-8"));
                        out.close();
                        ok = true;
                    }
                } catch (Exception ignored) { }
            }
            pendingSaveContent = null;
            js("window.onFileSaved && window.onFileSaved(" + ok + ")");
        } else if (requestCode == REQ_OPEN) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try {
                    InputStream in = getContentResolver().openInputStream(data.getData());
                    if (in == null) return;
                    BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
                    StringBuilder sb = new StringBuilder();
                    char[] buf = new char[8192];
                    int n;
                    while ((n = r.read(buf)) > 0 && sb.length() < 20_000_000) sb.append(buf, 0, n);
                    r.close();
                    js("window.onFileOpened && window.onFileOpened(" + JSONObject.quote(sb.toString()) + ")");
                } catch (Exception e) {
                    js("window.onFileOpened && window.onFileOpened('')");
                }
            }
        }
    }
}
