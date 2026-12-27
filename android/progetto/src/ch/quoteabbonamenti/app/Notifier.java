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

import java.util.ArrayList;
import java.util.Set;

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
    /** Vero quando il blocco dell'app è attivo (lo scrive Bridge.setPrivacy): le notifiche non mostrano nomi né importi sullo schermo bloccato. */
    static final String PREF_PRIVACY = "privacy";
    /** Notifiche già scadute da meno di così vengono mostrate una volta dopo un riavvio/aggiornamento. */
    static final long GRACE_MS = 48L * 60 * 60 * 1000;
    static final String PREF_FIRED = "fired";
    /** Le notifiche mostrate restano sotto "p_<id>" per questo tempo: "Ricordamelo domani" prende di lì il testo aggiornato. */
    static final long SHOWN_MS = 30L * 24 * 60 * 60 * 1000;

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
                    .newInstance(CHANNEL, Texts.get(c, R.string.notif_channel_name), 4 /* IMPORTANCE_HIGH */);
            chCls.getMethod("setDescription", String.class).invoke(ch, Texts.get(c, R.string.notif_channel_desc));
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
    static void scheduleAll(Context c, String json) {
        scheduleAll(c, json, false);
    }

    /**
     * Con catchUp (solo dopo riavvio/aggiornamento) le voci scadute da meno di 48 ore e non ancora mostrate
     * non si perdono: partono tra pochi secondi, una volta sola.
     */
    static synchronized void scheduleAll(Context c, String json, boolean catchUp) {
        SharedPreferences p = prefs(c);
        forgetOldShown(p); // anche qui: dopo una cancellazione show() può non partire più
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        int old = p.getInt("count", 0);
        SharedPreferences.Editor e = p.edit();
        for (int i = 0; i < old; i++) {
            if (am != null) am.cancel(alarmIntent(c, i));
            e.remove("n_" + i);
        }
        int count = 0;
        try {
            JSONArray list = new JSONArray(json), keep = new JSONArray();
            long now = System.currentTimeMillis();
            JSONArray fired = new JSONArray(p.getString(PREF_FIRED, "[]"));
            Set<String> paid = pendingKeys(p);
            int late = 0;
            for (int i = 0; i < list.length(); i++) {
                JSONObject orig = list.getJSONObject(i);
                boolean shown = wasFired(fired, orig);
                // Pagamenti segnati dalla notifica e non ancora nei dati della pagina: non si richiedono più.
                JSONObject n = NotifLogic.stripPaid(orig, paid);
                if (n == null) continue;
                keep.put(n);
                if (shown) keepFired(fired, n);
                if (count >= MAX) continue;
                long at = n.getLong("at");
                long fireAt = at;
                if (at <= now) {
                    if (!catchUp || at < now - GRACE_MS || shown) continue;
                    fireAt = now + 5000 + 2000L * late++; // scaglionate, per non fare un'unica raffica
                }
                e.putString("n_" + count, n.toString());
                setAlarm(c, fireAt, alarmIntent(c, count));
                count++;
            }
            e.putString(PREF_FIRED, fired.toString());
            json = keep.toString(); // così un riavvio non riporta le quote già pagate
        } catch (Exception ignored) { }
        e.putInt("count", count);
        e.putString("schedule", json);
        e.apply();
    }

    /** "Già mostrata" va per identificativo, non per testo: una voce con il testo ridotto non riparte. */
    private static boolean wasFired(JSONArray fired, JSONObject n) {
        String id = "i" + NotifLogic.id(n);
        String old = String.valueOf(n.toString().hashCode()); // segni lasciati dalla 4.0.3
        for (int i = 0; i < fired.length(); i++) {
            String f = fired.optString(i);
            if (id.equals(f) || old.equals(f)) return true;
        }
        return false;
    }

    /** Una voce già mostrata resta tale anche dopo essere stata ridotta (quelle della 4.0.3 cambiano identificativo). */
    private static void keepFired(JSONArray fired, JSONObject n) {
        if (!wasFired(fired, n)) fired.put("i" + NotifLogic.id(n));
    }

    private static void markFired(Context c, JSONObject n) {
        try {
            SharedPreferences p = prefs(c);
            JSONArray old = new JSONArray(p.getString(PREF_FIRED, "[]"));
            JSONArray now = new JSONArray();
            // Tiene al massimo gli ultimi 200 identificativi.
            for (int i = Math.max(0, old.length() - 199); i < old.length(); i++) now.put(old.getString(i));
            now.put("i" + NotifLogic.id(n));
            p.edit().putString(PREF_FIRED, now.toString()).apply();
        } catch (Exception ignored) { }
    }

    /** Dopo un riavvio del telefono (o un aggiornamento) le sveglie vanno riprogrammate, anche i "Ricordamelo domani". */
    static synchronized void reschedule(Context c) {
        SharedPreferences p = prefs(c);
        scheduleAll(c, p.getString("schedule", "[]"), true);
        long now = System.currentTimeMillis();
        int late = 0;
        for (String key : new java.util.ArrayList<>(p.getAll().keySet())) {
            if (!key.startsWith("s_")) continue;
            try {
                long at = Long.parseLong(key.substring(2));
                if (at < now - 7L * 24 * 60 * 60 * 1000) { p.edit().remove(key).apply(); continue; }
                setAlarm(c, at > now ? at : now + 5000 + 2000L * late++, snoozeIntent(c, key, at));
            } catch (Exception ignored) { }
        }
    }

    /** Mostra la notifica salvata sotto la chiave indicata. */
    static synchronized void show(Context c, String key) {
        SharedPreferences p = prefs(c);
        String json = p.getString(key, null);
        if (json == null) return;
        try {
            JSONObject n = new JSONObject(json);
            int id = NotifLogic.id(n);
            post(c, n, id);
            if (key.startsWith("n_")) markFired(c, n);
            forgetOldShown(p);
            JSONArray actions = n.optJSONArray("actions");
            if (actions != null && actions.length() > 0) p.edit().putString("p_" + id, json).apply();
        } catch (Exception ignored) { }
        if (key.startsWith("s_")) p.edit().remove(key).apply();
    }

    private static void forgetOldShown(SharedPreferences p) {
        long old = System.currentTimeMillis() - SHOWN_MS;
        SharedPreferences.Editor e = p.edit();
        for (String key : new ArrayList<>(p.getAll().keySet())) {
            if (!key.startsWith("p_")) continue;
            try {
                if (new JSONObject(p.getString(key, "")).getLong("at") < old) e.remove(key);
            } catch (Exception ignored) { e.remove(key); }
        }
        e.apply();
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
        String title = n.optString("title", "Remabo");
        // Senza testo: voce di una versione precedente con quote già pagate (non aveva "alt").
        String body = n.has("body") ? n.optString("body", "") : Texts.get(c, R.string.notif_private_text);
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
                b.addAction(action(c, a.optString("title", Texts.get(c, R.string.notif_action_paid)), pi, true));
            }
        }
        // "Ricordamelo domani" solo per promemoria e solleciti (quelli con chi deve pagare).
        if (actions != null && actions.length() > 0) {
            Intent snooze = new Intent(c, ActionReceiver.class).setAction(ACTION_SNOOZE + "." + id);
            snooze.putExtra("json", n.toString());
            snooze.putExtra("nid", id);
            PendingIntent spi = PendingIntent.getBroadcast(c, id * 10 + 9, snooze, FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE);
            // L'etichetta arriva dalla pagina (lingua scelta nell'app). Se manca, è null o è vuota (notifiche già in coda
            // da una versione precedente) si usa quella del telefono: mai "null" né un pulsante senza testo.
            String snoozeLabel = n.isNull("snooze") ? "" : n.optString("snooze", "").trim();
            if (snoozeLabel.isEmpty()) snoozeLabel = Texts.get(c, R.string.notif_action_snooze);
            b.addAction(action(c, snoozeLabel, spi, false));
        }

        if (prefs(c).getBoolean(PREF_PRIVACY, false)) {
            // Blocco attivo: sullo schermo bloccato si vede solo un avviso generico, senza nomi né importi.
            Notification pub = builder(c)
                    .setSmallIcon(R.drawable.ic_stat)
                    .setColor(0xFF0F8A7A)
                    .setContentTitle("Remabo")
                    .setContentText(Texts.get(c, R.string.notif_private_text))
                    .build();
            b.setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(pub);
        }

        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(id, b.build());
    }

    /** Ripropone la stessa notifica tra 24 ore, con il testo di adesso ("p_<id>": pagamenti e ripianificazioni arrivate dopo che è comparsa). */
    static synchronized void snooze(Context c, String json, int nid) {
        try {
            SharedPreferences p = prefs(c);
            JSONObject n = new JSONObject(p.getString("p_" + nid, json));
            if (n.optBoolean("gone")) return; // non c'è più niente da ricordare
            n = NotifLogic.stripPaid(n, pendingKeys(p));
            if (n == null) return;
            long at = System.currentTimeMillis() + 24L * 60 * 60 * 1000;
            n.put("at", at);
            String key = "s_" + at;
            p.edit().putString(key, n.toString()).remove("p_" + nid).apply();
            setAlarm(c, at, snoozeIntent(c, key, at));
        } catch (Exception ignored) { }
    }

    // ---- "Ricordamelo domani" e notifiche mostrate, ricalcolate dalla pagina a ogni ripianificazione

    private static boolean isLater(String key) {
        return key.startsWith("s_") || key.startsWith("p_");
    }

    /** Le voci rimandate o mostrate (che si possono ancora rimandare), per la pagina. */
    static synchronized String snoozed(Context c) {
        SharedPreferences p = prefs(c);
        JSONArray out = new JSONArray();
        for (String key : new ArrayList<>(p.getAll().keySet())) {
            if (!isLater(key)) continue;
            try { out.put(NotifLogic.describe(key, new JSONObject(p.getString(key, "")))); }
            catch (Exception ignored) { }
        }
        return out.toString();
    }

    /** Aggiorna o toglie le voci indicate dalla pagina; l'ora del rinvio non cambia. Solo chiavi "s_" e "p_" già salvate. */
    static synchronized void updateSnoozed(Context c, String json) {
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor e = p.edit();
        Set<String> paid = pendingKeys(p);
        try {
            JSONArray list = new JSONArray(json);
            for (int i = 0; i < list.length(); i++) {
                JSONObject u = list.getJSONObject(i);
                String key = u.optString("key");
                String old = isLater(key) ? p.getString(key, "") : "";
                if (old.isEmpty()) continue;
                JSONObject n = NotifLogic.update(new JSONObject(old), u);
                if (n != null) n = NotifLogic.stripPaid(n, paid);
                put(c, e, key, n);
            }
        } catch (Exception ignored) { }
        e.apply();
    }

    /** Salva una voce ridotta o aggiornata; null = va tolta, con la sua sveglia. */
    private static void put(Context c, SharedPreferences.Editor e, String key, JSONObject n) {
        if (n != null) {
            e.putString(key, n.toString());
            return;
        }
        if (key.startsWith("p_")) {
            // Resta solo il segno che non va riproposta; torna buona se la pagina la ricalcola (dati ripristinati).
            try { e.putString(key, NotifLogic.gone(new JSONObject(prefs(c).getString(key, "{}"))).toString()); }
            catch (Exception ignored) { e.remove(key); }
            return;
        }
        e.remove(key);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            if (key.startsWith("n_")) am.cancel(alarmIntent(c, Integer.parseInt(key.substring(2))));
            else am.cancel(snoozeIntent(c, key, Long.parseLong(key.substring(2))));
        } catch (NumberFormatException ignored) { }
    }

    /** Sveglia di un "Ricordamelo domani": la voce resta salvata sotto "s_<ora>" finché non scatta, così sopravvive al riavvio. */
    private static PendingIntent snoozeIntent(Context c, String key, long at) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(ACTION_NOTIFY + "." + key);
        i.putExtra("key", key);
        return PendingIntent.getBroadcast(c, (int) (at / 1000 % 1_000_000) + 500_000, i, FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE);
    }

    // ---- pagamenti segnati dalla notifica, in attesa che l'app li salvi

    static synchronized void addPending(Context c, String itemsJson) {
        try {
            SharedPreferences p = prefs(c);
            JSONArray pending = new JSONArray(p.getString("pending", "[]"));
            JSONArray items = new JSONArray(itemsJson);
            if (pending.length() + items.length() > 500) return;
            long now = System.currentTimeMillis();
            for (int i = 0; i < items.length(); i++) {
                JSONObject it = items.getJSONObject(i);
                it.put("at", now);
                pending.put(it);
            }
            p.edit().putString("pending", pending.toString()).apply();
            stripStored(c, p);
        } catch (Exception ignored) { }
    }

    /** Toglie le quote appena pagate da tutto ciò che è salvato: a app chiusa non partono solleciti a chi ha già pagato. */
    private static void stripStored(Context c, SharedPreferences p) throws Exception {
        Set<String> paid = pendingKeys(p);
        JSONArray fired = new JSONArray(p.getString(PREF_FIRED, "[]"));
        SharedPreferences.Editor e = p.edit();
        for (String key : new ArrayList<>(p.getAll().keySet())) {
            if (!key.startsWith("n_") && !isLater(key)) continue;
            try {
                JSONObject n = new JSONObject(p.getString(key, "")), left = NotifLogic.stripPaid(n, paid);
                if (left != n) put(c, e, key, left);
            } catch (Exception ignored) { }
        }
        // Anche l'elenco completo, da cui si riparte dopo un riavvio.
        JSONArray list = new JSONArray(p.getString("schedule", "[]")), keep = new JSONArray();
        for (int i = 0; i < list.length(); i++) {
            JSONObject n = list.getJSONObject(i);
            boolean shown = wasFired(fired, n);
            JSONObject left = NotifLogic.stripPaid(n, paid);
            if (left == null) continue;
            keep.put(left);
            if (shown) keepFired(fired, left);
        }
        e.putString("schedule", keep.toString()).putString(PREF_FIRED, fired.toString()).apply();
    }

    /** Quote pagate dalla notifica che la pagina non ha ancora salvato. */
    private static Set<String> pendingKeys(SharedPreferences p) {
        Set<String> out = NotifLogic.paidKeys(p.getString("pending", "[]"));
        out.addAll(NotifLogic.paidKeys(p.getString(PREF_PENDING_TAKEN, "[]")));
        return out;
    }

    /** Pagamenti consegnati al JS ma non ancora confermati dal salvataggio dei dati (vedi takePending/consumeAwaitingAck). */
    static final String PREF_PENDING_TAKEN = "pending_taken";
    private static volatile boolean awaitingAck = false;

    /**
     * Consegna i pagamenti in attesa. Non li cancella: li sposta in "pending_taken", che resta finché Bridge.saveData
     * non salva i dati (consumeAwaitingAck). Se l'app viene chiusa tra la consegna e il salvataggio, alla prossima
     * apertura vengono riconsegnati (il JS ignora quelli già segnati, quindi nessun doppione).
     */
    static synchronized String takePending(Context c) {
        SharedPreferences p = prefs(c);
        JSONArray all = new JSONArray();
        try {
            JSONArray taken = new JSONArray(p.getString(PREF_PENDING_TAKEN, "[]"));
            JSONArray fresh = new JSONArray(p.getString("pending", "[]"));
            for (int i = 0; i < taken.length(); i++) all.put(taken.get(i));
            for (int i = 0; i < fresh.length(); i++) all.put(fresh.get(i));
        } catch (Exception ignored) { }
        if (all.length() == 0) return "[]";
        // commit(): scrittura subito su disco, prima di restituire l'elenco.
        p.edit().putString(PREF_PENDING_TAKEN, all.toString()).remove("pending").commit();
        awaitingAck = true;
        return all.toString();
    }

    /** Vero (una sola volta) se dopo l'ultimo takePending i dati non sono ancora stati salvati: il chiamante cancella pending_taken. */
    static synchronized boolean consumeAwaitingAck() {
        boolean r = awaitingAck;
        awaitingAck = false;
        return r;
    }
}
