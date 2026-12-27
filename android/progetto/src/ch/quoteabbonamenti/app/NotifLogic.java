package ch.quoteabbonamenti.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Regole delle notifiche senza niente di Android (solo org.json e Java): le prova test/android/notif-logic.sh.
 * Una "voce" è quella calcolata dalla pagina (buildSchedule): at, title, body, actions[{title, items[{s, m, p, a}]}],
 * e per chi ha i pulsanti ref (da quali dati ricalcolarla) e alt (testo senza nomi né importi).
 */
public final class NotifLogic {
    private NotifLogic() { }

    /**
     * Identificativo della notifica: diverso per voci diverse alla stessa ora e, per le voci con "ref", uguale anche con il
     * testo ridotto o aggiornato. Sempre 0 < id < 200 000 000: id * 10 + 9 (codice dei pulsanti) sta in un int.
     */
    public static int id(JSONObject n) {
        StringBuilder k = new StringBuilder().append(n.optLong("at"));
        JSONObject ref = n.optJSONObject("ref");
        if (ref != null) {
            List<String> subs = new ArrayList<String>();
            JSONArray a = ref.optJSONArray("subs");
            for (int i = 0; a != null && i < a.length(); i++) subs.add(a.optString(i));
            Collections.sort(subs);
            k.append('|').append(ref.optString("k")).append('|').append(ref.optInt("y")).append('|').append(ref.optInt("m"))
                    .append('|').append(ref.optString("label"));
            for (String s : subs) k.append('|').append(s);
        } else {
            // Rinnovi e prove ("sid" = abbonamento: con gli importi nascosti i testi di due abbonamenti coincidono) e voci senza ref.
            k.append('|').append(n.optString("sid")).append('|').append(n.optString("title")).append('|').append(n.optString("body"));
            // Le quote dei pulsanti: due voci della 4.0.3 pagate in parte non hanno più titolo né testo che le distinguano.
            List<String> quote = new ArrayList<String>();
            JSONArray actions = n.optJSONArray("actions");
            for (int i = 0; actions != null && i < actions.length(); i++) {
                JSONObject a = actions.optJSONObject(i);
                JSONArray items = a == null ? null : a.optJSONArray("items");
                for (int j = 0; items != null && j < items.length(); j++) {
                    JSONObject it = items.optJSONObject(j);
                    if (it != null && !quote.contains(key(it))) quote.add(key(it));
                }
            }
            Collections.sort(quote);
            for (String q : quote) k.append('|').append(q);
        }
        return (k.toString().hashCode() & 0x7fffffff) % 199_999_999 + 1;
    }

    /**
     * Il segno che resta di una voce mostrata da non riproporre: niente titolo, testo, nomi né importi. Il "ref" (senza il
     * titolo scritto dall'utente) serve a ricalcolarla se i dati tornano ("Annulla").
     */
    public static JSONObject gone(JSONObject n) throws JSONException {
        JSONObject out = new JSONObject().put("at", n.optLong("at")).put("gone", true);
        JSONObject ref = n.optJSONObject("ref");
        if (ref != null) {
            JSONObject r = new JSONObject(ref.toString());
            r.remove("label");
            out.put("ref", r);
        }
        return out;
    }

    /** Chiave di una quota: abbonamento|mese|persona. */
    private static String key(JSONObject item) {
        return item.optString("s") + "|" + item.optString("m") + "|" + item.optString("p");
    }

    /** Chiavi delle quote segnate come pagate (l'elenco salvato in "pending" / "pending_taken"). */
    public static Set<String> paidKeys(String json) {
        Set<String> out = new HashSet<String>();
        if (json == null) return out;
        try {
            JSONArray a = new JSONArray(json);
            for (int i = 0; i < a.length(); i++) {
                JSONObject it = a.optJSONObject(i);
                if (it != null) out.add(key(it));
            }
        } catch (JSONException ignored) { }
        return out;
    }

    /**
     * Toglie dalla voce le quote già pagate. Nessuna toccata (o voce senza pulsanti, come i rinnovi): la stessa voce.
     * Qualcuna pagata: una copia con i pulsanti filtrati (via quelli vuoti o diventati uguali a un altro) e il testo di "alt".
     * Tutte pagate: null. Le voci di una versione precedente non hanno "alt": restano senza titolo né testo (decide chi la mostra).
     */
    public static JSONObject stripPaid(JSONObject n, Set<String> paidKeys) throws JSONException {
        JSONArray actions = n.optJSONArray("actions");
        if (actions == null || actions.length() == 0 || paidKeys.isEmpty()) return n;
        boolean touched = false;
        JSONArray kept = new JSONArray();
        Set<String> seen = new HashSet<String>();
        for (int k = 0; k < actions.length(); k++) {
            JSONObject a = actions.getJSONObject(k);
            JSONArray items = a.getJSONArray("items"), open = new JSONArray();
            List<String> keys = new ArrayList<String>();
            for (int i = 0; i < items.length(); i++) {
                JSONObject it = items.getJSONObject(i);
                if (paidKeys.contains(key(it))) { touched = true; continue; }
                open.put(it);
                keys.add(key(it));
            }
            Collections.sort(keys);
            if (open.length() == 0 || !seen.add(keys.toString())) continue;
            kept.put(new JSONObject(a.toString()).put("items", open));
        }
        if (!touched) return n;
        if (kept.length() == 0) return null;
        JSONObject out = new JSONObject(n.toString()).put("actions", kept);
        JSONObject alt = out.optJSONObject("alt");
        if (alt != null) {
            out.put("title", alt.optString("title"));
            out.put("body", alt.optString("body"));
        } else {
            out.remove("title");
            out.remove("body");
        }
        return out;
    }

    /** Una voce in attesa di "Ricordamelo domani", per la pagina: chiave, ora, ref (se c'è) e le quote dei suoi pulsanti. */
    public static JSONObject describe(String key, JSONObject n) throws JSONException {
        JSONArray items = new JSONArray(), actions = n.optJSONArray("actions");
        Set<String> seen = new HashSet<String>();
        for (int k = 0; actions != null && k < actions.length(); k++) {
            JSONArray a = actions.getJSONObject(k).getJSONArray("items");
            for (int i = 0; i < a.length(); i++) if (seen.add(key(a.getJSONObject(i)))) items.put(a.getJSONObject(i));
        }
        JSONObject out = new JSONObject().put("key", key).put("at", n.optLong("at")).put("items", items);
        if (n.has("ref")) out.put("ref", n.getJSONObject("ref"));
        return out;
    }

    /**
     * La voce ricalcolata dalla pagina: testo, pulsanti, "alt" ed etichetta nuovi; ora e ref restano.
     * null se va tolta ("remove", o non c'è più niente da segnare).
     */
    public static JSONObject update(JSONObject n, JSONObject u) throws JSONException {
        JSONArray actions = u.optJSONArray("actions");
        if (u.optBoolean("remove") || actions == null || actions.length() == 0) return null;
        JSONObject out = new JSONObject(n.toString()).put("actions", actions);
        out.remove("gone");
        for (String f : new String[] { "title", "body", "alt", "snooze" }) if (u.has(f)) out.put(f, u.get(f));
        return out;
    }
}
