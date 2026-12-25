package ch.quoteabbonamenti.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.util.regex.Pattern;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.lang.ref.WeakReference;

/**
 * Finestra unica dell'app: mostra l'interfaccia (assets/www/index.html) in una WebView
 * e le dà accesso alle funzioni del telefono tramite {@link Bridge}.
 */
public class MainActivity extends Activity {
    static final int REQ_AUTH = 1, REQ_SAVE = 2, REQ_OPEN = 3, REQ_PERM = 4, REQ_FILE = 5;

    private static WeakReference<MainActivity> current = new WeakReference<>(null);

    /** Le uniche pagine di cui ci fidiamo: l'interfaccia incorporata nell'app. */
    static final String APP_PREFIX = "file:///android_asset/www/";
    /** Limite dei file di backup letti (caratteri). Un backup vero pesa pochi KB. */
    static final int MAX_IMPORT = 10_000_000;

    WebView web;
    private FrameLayout root;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private Object backCallback;
    /**
     * Vero se la pagina corrente della WebView è l'interfaccia locale. Si scrive solo sul thread dell'interfaccia
     * (onPageStarted/shouldOverrideUrlLoading); lo leggono i metodi del Bridge, che girano su un altro thread.
     */
    private volatile boolean pageTrusted = false;
    private long pausedAt = 0;
    private boolean firstResume = true;
    /** Vero quando siamo usciti per una schermata nostra (sblocco, file, permesso, WhatsApp). */
    private boolean internalLeave = false;
    private String pendingSaveContent;
    /** La risposta che la pagina aspetta dal selettore di file (<input type=file>): va data sempre, anche se si annulla. */
    private ValueCallback<Uri[]> fileCallback;
    private static long lastRenderGone = -100_000;

    /**
     * Segna che usciamo per una schermata nostra (sblocco, file, permesso, WhatsApp). Se entro 3 secondi l'activity non
     * è andata in pausa (es. il sistema non ha mostrato il permesso) il segno viene tolto: così non salta il blocco dell'app.
     */
    private void markInternalLeave() {
        internalLeave = true;
        final long t = SystemClock.elapsedRealtime();
        ui.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (internalLeave && pausedAt < t) internalLeave = false;
            }
        }, 3000);
    }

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
                if (url.startsWith("file:///android_asset/www/")) { pageTrusted = true; return false; }
                if (isAllowedExternal(url)) openExternal(url);
                return true; // la pagina resta quella di prima: pageTrusted non cambia
            }

            /** Una nuova pagina sta per essere caricata: il Bridge risponde solo se è l'interfaccia locale. */
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                pageTrusted = url != null && url.startsWith(APP_PREFIX);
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
                pageTrusted = false;
                // L'interfaccia riparte dallo sblocco: i dati sono salvati nelle preferenze, non nella WebView.
                if (loop) finish(); else recreate();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /** <input type=file> della pagina (foto o PDF di una ricevuta): senza questo la WebView non apre niente. */
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                chooseFile(callback, params.getAcceptTypes());
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(this), "Android");
        root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        setupEdgeToEdge();
        registerBackCallback();
        web.loadUrl("file:///android_asset/www/index.html");
    }

    boolean isPageTrusted() { return pageTrusted; }

    // ---------------------------------------------------------------- bordo a bordo e tasto Indietro

    /**
     * Android 15 (targetSdk 35) disegna l'app sotto le barre di sistema e sotto la tastiera: lasciamo uno spazio
     * pari agli insets, così l'interfaccia non finisce coperta. Prima di Android 15 se ne occupa già il sistema.
     */
    private void setupEdgeToEdge() {
        if (Build.VERSION.SDK_INT < 35) return;
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                android.graphics.Insets b = in.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            }
        });
        root.requestApplyInsets();
    }

    /** Sfondo dietro le barre di sistema (Android 15+: le barre sono trasparenti); lo chiama Bridge.setBars. */
    void setEdgeColor(int color) {
        if (root != null) root.setBackgroundColor(color);
    }

    /** Android 13+: gesto Indietro tramite OnBackInvokedCallback (obbligatorio da targetSdk 36); prima onBackPressed. */
    private void registerBackCallback() {
        if (Build.VERSION.SDK_INT < 33) return;
        OnBackInvokedCallback cb = new OnBackInvokedCallback() {
            @Override
            public void onBackInvoked() { handleBack(); }
        };
        backCallback = cb;
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
    }

    private void unregisterBackCallback() {
        if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
            try { getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCallback); }
            catch (Exception ignored) { }
            backCallback = null;
        }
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
        unregisterBackCallback();
        ui.removeCallbacksAndMessages(null);
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // Dichiarate nel manifest (configChanges): l'activity non si ricrea e l'interfaccia non ripassa dal blocco.
        js("window.onNightModeChanged && window.onNightModeChanged()");
    }

    /** Android 12 e precedenti (e targetSdk < 36 senza callback). */
    @Override
    public void onBackPressed() {
        handleBack();
    }

    /** Il JS decide in modo asincrono se chiudere un foglio o tornare a "Questo mese"; altrimenti si esce. */
    private void handleBack() {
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

    /** Forma esatta dei link che costruisce index.html: https://wa.me/<cifre>?text=<testo codificato> e sms:<numero>?body=<testo codificato>. */
    private static final Pattern WA_URL = Pattern.compile("^https://wa\\.me/[0-9]{0,20}(\\?text=[A-Za-z0-9%._~!*'()-]*)?$");
    private static final Pattern SMS_URL = Pattern.compile("^sms:\\+?[0-9]{0,20}([?&]body=[A-Za-z0-9%._~!*'()-]*)?$");

    /**
     * Solo i link che l'app costruisce da sé: WhatsApp e SMS. Il controllo è sul testo intero (non sull'host letto da
     * android.net.Uri, che con backslash o user@host può differire dal browser): ogni carattere fuori dalla forma attesa
     * (\\, @, spazi, controlli, schemi misti) respinge il link.
     */
    static boolean isAllowedExternal(String url) {
        if (url == null || url.length() > 8192) return false;
        return WA_URL.matcher(url).matches() || SMS_URL.matcher(url).matches();
    }

    void openExternal(final String url) {
        if (!isAllowedExternal(url)) { js("window.toast && window.toast('Link non consentito')"); return; }
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    markInternalLeave();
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
                Intent i = km.createConfirmDeviceCredentialIntent(Texts.get(MainActivity.this, R.string.app_name),
                        Texts.get(MainActivity.this, R.string.auth_prompt));
                if (i == null) { authResult(true); return; }
                markInternalLeave();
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
                markInternalLeave();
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
                markInternalLeave();
                try { startActivityForResult(i, REQ_OPEN); }
                catch (Exception e) { internalLeave = false; }
            }
        });
    }

    /** Selettore di sistema (nessun permesso: l'utente dà accesso solo al file scelto). Sul thread dell'interfaccia. */
    private void chooseFile(ValueCallback<Uri[]> callback, String[] accept) {
        answerFileChooser(null); // una scelta rimasta aperta: senza risposta il selettore non si aprirebbe più
        if (!pageTrusted) { callback.onReceiveValue(null); return; }
        String types = accept == null ? "" : android.text.TextUtils.join(",", accept).toLowerCase(java.util.Locale.ROOT);
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        if (types.contains("image") || types.contains("pdf")) {
            i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "application/pdf"});
        }
        fileCallback = callback;
        markInternalLeave();
        try { startActivityForResult(i, REQ_FILE); }
        catch (Exception e) {
            internalLeave = false;
            answerFileChooser(null);
            js("window.toast && window.toast('Nessuna app per scegliere un file')");
        }
    }

    private void answerFileChooser(Uri[] chosen) {
        ValueCallback<Uri[]> callback = fileCallback;
        fileCallback = null;
        if (callback != null) callback.onReceiveValue(chosen);
    }

    void askNotificationPermission() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Notifier.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    markInternalLeave();
                    requestPermissions(new String[]{Notifier.POST_NOTIFICATIONS}, REQ_PERM);
                } else {
                    // Notifiche spente a mano: apriamo le impostazioni dell'app.
                    try {
                        Intent i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS");
                        i.putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
                        markInternalLeave();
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
        if (requestCode == REQ_FILE) {
            Uri u = resultCode == RESULT_OK && data != null ? data.getData() : null;
            // solo content:// (mai un percorso file:// suggerito da un'altra app, che potrebbe puntare ai nostri dati)
            answerFileChooser(u != null && "content".equals(u.getScheme()) ? new Uri[]{u} : null);
        } else if (requestCode == REQ_AUTH) {
            authResult(resultCode == RESULT_OK);
        } else if (requestCode == REQ_SAVE) {
            boolean ok = false;
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingSaveContent != null) {
                try {
                    OutputStream out = openTruncated(data.getData());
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
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                // Scelta annullata: l'interfaccia non riceve altro, quindi diamo noi il feedback.
                js("window.toast && window.toast('Importazione annullata')");
                return;
            }
            final Uri uri = data.getData();
            // Lettura fuori dal thread dell'interfaccia: un file lento (Drive) o grosso non blocca la schermata.
            new Thread(new Runnable() {
                @Override
                public void run() {
                    try {
                        InputStream in = getContentResolver().openInputStream(uri);
                        if (in == null) { importFailed("Impossibile leggere il file"); return; }
                        BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
                        StringBuilder sb = new StringBuilder();
                        char[] buf = new char[8192];
                        int n;
                        boolean tooBig = false;
                        while ((n = r.read(buf)) > 0) {
                            if (sb.length() + n > MAX_IMPORT) { tooBig = true; break; }
                            sb.append(buf, 0, n);
                        }
                        r.close();
                        if (tooBig) { importFailed("File troppo grande (massimo 10 MB): non è un backup di Remabo"); return; }
                        js("window.onFileOpened && window.onFileOpened(" + JSONObject.quote(sb.toString()) + ")");
                    } catch (Exception e) {
                        importFailed("Impossibile leggere il file");
                    }
                }
            }, "import-backup").start();
        }
    }

    /** Il file scelto, sempre svuotato: con il solo "w" alcuni archivi lasciano in coda un pezzo del file vecchio e il backup non si apre più. */
    private OutputStream openTruncated(Uri uri) throws java.io.IOException {
        try {
            return getContentResolver().openOutputStream(uri, "wt");
        } catch (Exception e) {
            return getContentResolver().openOutputStream(uri, "rwt"); // archivi che non conoscono "wt"
        }
    }

    private void importFailed(String message) {
        js("window.toast && window.toast(" + JSONObject.quote(message) + ")");
    }
}
