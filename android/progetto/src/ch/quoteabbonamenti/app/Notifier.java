package ch.quoteabbonamenti.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Notifiche programmate. L'interfaccia calcola l'elenco (promemoria, solleciti, rinnovi) e lo passa qui;
 * ogni voce diventa una sveglia di sistema che, all'ora giusta, mostra la notifica con i pulsanti
 * "… ha pagato", "Hanno pagato tutti" e "Ricordamelo domani".
 */
public final class Notifier {
    static final String CHANNEL = "quote";
    static final String POST_NOTIFICATIONS = "android.permission.POST_NOTIFICATIONS";
    static final String ACTION_NOTIFY = "ch.quoteabbonamenti.app.NOTIFY";
    static final String ACTION_PAID = "ch.quoteabbonamenti.app.PAID";
    static final String ACTION_SNOOZE = "ch.quoteabbonamenti.app.SNOOZE";

    // Valori delle costanti più recenti di Android (l'app è compilata con le API 23).
    static final int FLAG_IMMUTABLE = 0x04000000;
    static final int FLAG_UPDATE_CURRENT = PendingIntent.FLAG_UPDATE_CURRENT;
    static final int MAX = 64;

    private Notifier() { }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("quote", Context.MODE_PRIVATE);
    }

    /** Canale delle notifiche (obbligatorio da Android 8). */
    static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            Class<?> chCls = Class.forName("android.app.NotificationChannel");
            Object ch = chCls.getConstructor(String.class, CharSequence.class, int.class)
                    .newInstance(CHANNEL, "Promemoria quote", 4 /* IMPORTANCE_HIGH */);
            chCls.getMethod("setDescription", String.class).invoke(ch, "Promemoria, solleciti e avvisi di rinnovo");
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationManager.class.getMethod("createNotificationChannel", chCls).invoke(nm, ch);
        } catch (Exception ignored) { }
    }

    private static PendingIntent alarmIntent(Context c, int index) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(ACTION_NOTIFY);
        i.putExtra("key", "n_" + index);
        return PendingIntent.getBroadcast(c, index, i, FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE);
    }

    private static void setAlarm(Context c, long at, PendingIntent pi) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) {
            // Senza il permesso per le sveglie esatte: la notifica può arrivare qualche minuto dopo.
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    /** Sostituisce tutte le notifiche programmate con quelle dell'elenco (JSON dall'interfaccia). */
    static synchronized void scheduleAll(Context c, String json) {
        SharedPreferences p = prefs(c);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        int old = p.getInt("count", 0);
        SharedPreferences.Editor e = p.edit();
        for (int i = 0; i < old; i++) {
            if (am != null) am.cancel(alarmIntent(c, i));
            e.remove("n_" + i);
        }
        int count = 0;
        try {
            JSONArray list = new JSONArray(json);
            long now = System.currentTimeMillis();
            for (int i = 0; i < list.length() && count < MAX; i++) {
                JSONObject n = list.getJSONObject(i);
                long at = n.getLong("at");
                if (at <= now) continue;
                e.putString("n_" + count, n.toString());
                setAlarm(c, at, alarmIntent(c, count));
                count++;
            }
        } catch (Exception ignored) { }
        e.putInt("count", count);
        e.putString("schedule", json);
        e.apply();
    }

    /** Dopo un riavvio del telefono le sveglie vanno riprogrammate. */
    static void reschedule(Context c) {
        scheduleAll(c, prefs(c).getString("schedule", "[]"));
    }

    /** Mostra la notifica salvata sotto la chiave indicata. */
    static void show(Context c, String key) {
        String json = prefs(c).getString(key, null);
        if (json == null) return;
        try {
            JSONObject n = new JSONObject(json);
            post(c, n, (int) (n.getLong("at") / 1000 % 1_000_000));
        } catch (Exception ignored) { }
        if (key.startsWith("s_")) prefs(c).edit().remove(key).apply();
    }

    private static Notification.Builder builder(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                return (Notification.Builder) Notification.Builder.class
                        .getConstructor(Context.class, String.class).newInstance(c, CHANNEL);
            } catch (Exception ignored) { }
        }
        return new Notification.Builder(c);
    }

    private static Notification.Action action(Context c, String title, PendingIntent pi, boolean needsUnlock) {
        Notification.Action.Builder b = new Notification.Action.Builder(R.drawable.ic_stat, title, pi);
        if (needsUnlock && Build.VERSION.SDK_INT >= 31) {
            // Android 12+: per segnare un pagamento bisogna sbloccare il telefono.
            try { Notification.Action.Builder.class.getMethod("setAuthenticationRequired", boolean.class).invoke(b, true); }
            catch (Exception ignored) { }
        }
        return b.build();
    }

    static void post(Context c, JSONObject n, int id) throws Exception {
        String title = n.optString("title", "Quote Abbonamenti");
        String body = n.optString("body", "");
        String firstLine = body.contains("\n") ? body.substring(0, body.indexOf('\n')) : body;

        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(c, 0, open, FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE);

        Notification.Builder b = builder(c)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(0xFF0F8A7A)
                .setContentTitle(title)
                .setContentText(firstLine)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(openPi)
                .setPriority(Notification.PRIORITY_HIGH)
                .setDefaults(Notification.DEFAULT_ALL);

        JSONArray actions = n.optJSONArray("actions");
        if (actions != null) {
            for (int k = 0; k < actions.length() && k < 2; k++) {
                JSONObject a = actions.getJSONObject(k);
                Intent paid = new Intent(c, ActionReceiver.class).setAction(ACTION_PAID + "." + id + "." + k);
                paid.putExtra("items", a.getJSONArray("items").toString());
                paid.putExtra("nid", id);
                PendingIntent pi = PendingIntent.getBroadcast(c, id * 10 + k, paid, FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE);
                b.addAction(action(c, a.optString("title", "Pagato"), pi, true));
            }
        }
        // "Ricordamelo domani" solo per promemoria e solleciti (quelli con chi deve pagare).
        if (actions != null && actions.length() > 0) {
            Intent snooze = new Intent(c, ActionReceiver.class).setAction(ACTION_SNOOZE + "." + id);
            snooze.putExtra("json", n.toString());
            snooze.putExtra("nid", id);
            PendingIntent spi = PendingIntent.getBroadcast(c, id * 10 + 9, snooze, FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE);
            b.addAction(action(c, "Ricordamelo domani", spi, false));
        }

        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(id, b.build());
    }

    /** Ripropone la stessa notifica tra 24 ore. */
    static void snooze(Context c, String json) {
        try {
            JSONObject n = new JSONObject(json);
            long at = System.currentTimeMillis() + 24L * 60 * 60 * 1000;
            n.put("at", at);
            String key = "s_" + at;
            prefs(c).edit().putString(key, n.toString()).apply();
            Intent i = new Intent(c, AlarmReceiver.class).setAction(ACTION_NOTIFY + "." + key);
            i.putExtra("key", key);
            setAlarm(c, at, PendingIntent.getBroadcast(c, (int) (at / 1000 % 1_000_000) + 500_000, i, FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE));
        } catch (Exception ignored) { }
    }

    // ---- pagamenti segnati dalla notifica, in attesa che l'app li salvi

    static synchronized void addPending(Context c, String itemsJson) {
        try {
            SharedPreferences p = prefs(c);
            JSONArray pending = new JSONArray(p.getString("pending", "[]"));
            JSONArray items = new JSONArray(itemsJson);
            long now = System.currentTimeMillis();
            for (int i = 0; i < items.length(); i++) {
                JSONObject it = items.getJSONObject(i);
                it.put("at", now);
                pending.put(it);
            }
            p.edit().putString("pending", pending.toString()).apply();
        } catch (Exception ignored) { }
    }

    static synchronized String takePending(Context c) {
        SharedPreferences p = prefs(c);
        String s = p.getString("pending", "[]");
        p.edit().remove("pending").apply();
        return s;
    }
}
