// Prova di NotifLogic (le regole delle notifiche senza Android). La lancia test/android/notif-logic.sh.
import ch.quoteabbonamenti.app.NotifLogic;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class NotifLogicTest {
    static int fails = 0;

    static void ck(String name, boolean ok, Object extra) {
        System.out.println((ok ? "PASS  " : "FAIL  ") + name + (ok ? "" : "   -> " + extra));
        if (!ok) fails++;
    }

    static final long AT = 1781938800000L; // 20.06.2026 09:00 a Zurigo

    static JSONObject item(String s, String m, String p) throws Exception {
        return new JSONObject().put("s", s).put("m", m).put("p", p).put("a", 10);
    }

    static JSONObject act(String title, JSONObject... items) throws Exception {
        JSONArray a = new JSONArray();
        for (JSONObject i : items) a.put(i);
        return new JSONObject().put("title", title).put("items", a);
    }

    static JSONObject ref(String k, int m, String... subs) throws Exception {
        JSONArray a = new JSONArray();
        for (String s : subs) a.put(s);
        return new JSONObject().put("k", k).put("y", 2026).put("m", m).put("subs", a);
    }

    /** Promemoria con tre persone: i due pulsanti dei debiti più alti e "Hanno pagato tutti". */
    static JSONObject entry() throws Exception {
        JSONObject mg = item("n", "2026-06", "marco"), ms = item("s", "2026-06", "marco"), g = item("n", "2026-06", "giulia"), u = item("s", "2026-06", "ugo");
        return new JSONObject().put("at", AT).put("title", "Da incassare: CHF 40.00").put("body", "Marco: CHF 20.00").put("snooze", "Domani")
                .put("actions", new JSONArray().put(act("Marco ha pagato", mg, ms)).put(act("Giulia ha pagato", g)).put(act("Hanno pagato tutti", mg, ms, g, u)))
                .put("ref", ref("rem", 5, "n", "s"))
                .put("alt", new JSONObject().put("title", "Quote da incassare").put("body", "Apri l'app per vedere chi deve pagare."));
    }

    static Set<String> keys(String... k) { return new HashSet<String>(Arrays.asList(k)); }

    static String titles(JSONObject n) throws Exception {
        if (n == null) return "null";
        JSONArray a = n.getJSONArray("actions");
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < a.length(); i++) b.append(i > 0 ? " | " : "").append(a.getJSONObject(i).getString("title"))
                .append('=').append(a.getJSONObject(i).getJSONArray("items").length());
        return b.toString();
    }

    static void ids() throws Exception {
        JSONObject a = entry();
        int ida = NotifLogic.id(a);
        ck("id: nel campo 0 < id < 200000000", ida > 0 && ida < 200000000, ida);
        ck("id: la stessa voce (riletta) ha lo stesso id", ida == NotifLogic.id(new JSONObject(a.toString())), ida);
        ck("id: testo e pulsanti ridotti: stesso id", ida == NotifLogic.id(entry().put("title", "altro").put("body", "altro").put("actions", new JSONArray())), ida);
        ck("id: subs in altro ordine: stesso id", ida == NotifLogic.id(entry().put("ref", ref("rem", 5, "s", "n"))), ida);
        ck("id: promemoria e sollecito nello stesso minuto", ida != NotifLogic.id(entry().put("ref", ref("fu", 5, "n", "s"))), ida);
        ck("id: stessi minuto e tipo, abbonamenti diversi", ida != NotifLogic.id(entry().put("ref", ref("rem", 5, "n"))), ida);
        ck("id: stessi minuto e abbonamenti, mese diverso", ida != NotifLogic.id(entry().put("ref", ref("rem", 4, "n", "s"))), ida);
        ck("id: due promemoria con titoli propri diversi", ida != NotifLogic.id(entry().put("ref", ref("rem", 5, "n", "s").put("label", "Affitto"))), ida);
        JSONObject r1 = new JSONObject().put("at", AT).put("title", "Netflix si rinnova il 25.06").put("body", "Costo CHF 20.00.").put("actions", new JSONArray()).put("sid", "n");
        JSONObject r2 = new JSONObject().put("at", AT).put("title", "Spotify si rinnova il 25.06").put("body", "Costo CHF 20.00.").put("actions", new JSONArray()).put("sid", "s");
        ck("id: due rinnovi nello stesso minuto", NotifLogic.id(r1) != NotifLogic.id(r2), NotifLogic.id(r1));
        r1.put("title", "Un abbonamento si rinnova il 25.06");
        r2.put("title", "Un abbonamento si rinnova il 25.06");
        ck("id: due rinnovi con importi nascosti (testi uguali)", NotifLogic.id(r1) != NotifLogic.id(r2), NotifLogic.id(r1));
        // voci della 4.0.3 (senza ref) allo stesso minuto, pagate in parte: titolo e testo non ci sono più
        JSONObject v1 = entry(), v2 = entry();
        v1.remove("ref"); v1.remove("alt"); v2.remove("ref"); v2.remove("alt");
        v2.put("actions", new JSONArray().put(act("Marco ha pagato", item("x", "2026-06", "marco"))).put(act("Giulia ha pagato", item("x", "2026-06", "giulia"))));
        JSONObject p1 = NotifLogic.stripPaid(v1, keys("n|2026-06|giulia", "x|2026-06|giulia")), p2 = NotifLogic.stripPaid(v2, keys("n|2026-06|giulia", "x|2026-06|giulia"));
        ck("id: due voci senza ref pagate in parte alla stessa ora", NotifLogic.id(p1) != NotifLogic.id(p2), NotifLogic.id(p1));
        ck("id: ogni 11,6 giorni non si ripete", ida != NotifLogic.id(entry().put("at", AT + 1000000000L)), ida);
    }

    static void strip() throws Exception {
        // 1. nessuna voce toccata
        JSONObject n = entry();
        String before = n.toString();
        JSONObject r = NotifLogic.stripPaid(n, keys("n|2026-05|marco", "x|2026-06|marco"));
        ck("stripPaid: nessuna voce toccata: la stessa, invariata", r == n && n.toString().equals(before), r);

        // 2. qualcuna pagata
        n = entry();
        r = NotifLogic.stripPaid(n, keys("n|2026-06|giulia"));
        ck("stripPaid: pagata Giulia: il suo pulsante sparisce, 'tutti' perde la sua quota", "Marco ha pagato=2 | Hanno pagato tutti=3".equals(titles(r)), titles(r));
        ck("stripPaid: titolo e testo presi da alt", r != null && "Quote da incassare".equals(r.getString("title")) && "Apri l'app per vedere chi deve pagare.".equals(r.getString("body")), r);
        ck("stripPaid: ora, ref, alt e snooze restano", r != null && r.getLong("at") == AT && r.has("ref") && r.has("alt") && "Domani".equals(r.getString("snooze")), r);
        ck("stripPaid: l'originale non viene toccato", before.length() == n.toString().length(), n);

        // pagato tutto Marco (due quote): resta Giulia, e 'tutti' (Giulia + Ugo)
        r = NotifLogic.stripPaid(entry(), keys("n|2026-06|marco", "s|2026-06|marco"));
        ck("stripPaid: pagato Marco: il secondo sale al primo posto", "Giulia ha pagato=1 | Hanno pagato tutti=2".equals(titles(r)), titles(r));

        // pulsanti diventati identici
        r = NotifLogic.stripPaid(entry(), keys("n|2026-06|marco", "s|2026-06|marco", "s|2026-06|ugo"));
        ck("stripPaid: 'X ha pagato' uguale a 'Hanno pagato tutti': ne resta uno", "Giulia ha pagato=1".equals(titles(r)), titles(r));
        ck("stripPaid: applicata due volte non cambia più", r != null && NotifLogic.stripPaid(r, keys("n|2026-06|marco")) == r, r);

        // 3. tutte pagate
        r = NotifLogic.stripPaid(entry(), keys("n|2026-06|marco", "s|2026-06|marco", "n|2026-06|giulia", "s|2026-06|ugo"));
        ck("stripPaid: tutte pagate: null", r == null, r);

        // 4. senza pulsanti (rinnovi)
        JSONObject ren = new JSONObject().put("at", AT).put("title", "Netflix si rinnova").put("body", "Costo").put("actions", new JSONArray());
        ck("stripPaid: voce senza pulsanti: invariata", NotifLogic.stripPaid(ren, keys("n|2026-06|marco")) == ren, ren);
        JSONObject nudo = new JSONObject().put("at", AT).put("title", "t").put("body", "b");
        ck("stripPaid: voce senza 'actions': invariata", NotifLogic.stripPaid(nudo, keys("n|2026-06|marco")) == nudo, nudo);

        // voce in coda da una versione precedente: senza alt non si tiene il testo vecchio
        JSONObject old = entry();
        old.remove("alt");
        old.remove("ref");
        r = NotifLogic.stripPaid(old, keys("n|2026-06|giulia"));
        ck("stripPaid: voce senza alt (4.0.3): niente titolo né testo vecchi", r != null && !r.has("title") && !r.has("body"), r);
    }

    static void keysAndSnoozed() throws Exception {
        JSONArray pending = new JSONArray().put(item("n", "2026-06", "giulia").put("at", 1));
        Set<String> k = NotifLogic.paidKeys(pending.toString());
        ck("paidKeys: chiave s|m|p", k.equals(keys("n|2026-06|giulia")), k);
        ck("paidKeys: testo rotto o mancante: nessuna chiave", NotifLogic.paidKeys("non json{").isEmpty() && NotifLogic.paidKeys(null).isEmpty(), "");

        JSONObject s = NotifLogic.describe("s_1", entry());
        ck("describe: chiave, ref, ora e le quote senza doppioni", "s_1".equals(s.getString("key")) && s.has("ref") && s.getLong("at") == AT && s.getJSONArray("items").length() == 4, s);
        JSONObject old = entry();
        old.remove("ref");
        ck("describe: voce senza ref: solo le quote", !NotifLogic.describe("s_2", old).has("ref"), old);

        JSONObject u = new JSONObject().put("key", "s_1").put("title", "Da incassare: CHF 10.00").put("body", "Giulia: CHF 10.00").put("snooze", "Morgen")
                .put("actions", new JSONArray().put(act("Giulia ha pagato", item("n", "2026-06", "giulia"))))
                .put("alt", new JSONObject().put("title", "a").put("body", "b"));
        JSONObject r = NotifLogic.update(entry(), u);
        ck("update: testo, pulsanti, alt e snooze nuovi", r != null && "Da incassare: CHF 10.00".equals(r.getString("title")) && "Giulia: CHF 10.00".equals(r.getString("body"))
                && "Giulia ha pagato=1".equals(titles(r)) && "a".equals(r.getJSONObject("alt").getString("title")) && "Morgen".equals(r.getString("snooze")), r);
        ck("update: l'ora del rinvio e il ref non cambiano", r != null && r.getLong("at") == AT && r.has("ref"), r);
        r = NotifLogic.update(entry().put("gone", true), u);
        ck("update: una voce tolta torna buona (dati ripristinati)", r != null && !r.has("gone"), r);
        ck("update: remove: null", NotifLogic.update(entry(), new JSONObject().put("key", "s_1").put("remove", true)) == null, "");
        ck("update: senza pulsanti: null", NotifLogic.update(entry(), u.put("actions", new JSONArray())) == null, "");
    }

    static void gone() throws Exception {
        JSONObject full = entry().put("ref", ref("rem", 5, "n", "s").put("label", "Affitto").put("last", true));
        String before = full.toString();
        JSONObject g = NotifLogic.gone(full);
        ck("gone: solo at, gone e ref", g.length() == 3 && g.getBoolean("gone") && g.getLong("at") == AT && g.has("ref"), g);
        ck("gone: il ref resta, senza il titolo scritto dall'utente", g.has("ref") && !g.getJSONObject("ref").has("label") && g.getJSONObject("ref").getBoolean("last") && g.getJSONObject("ref").getJSONArray("subs").length() == 2, g);
        ck("gone: l'originale non viene toccato", before.length() == full.toString().length(), full);
        JSONObject old = entry();
        old.remove("ref");
        g = NotifLogic.gone(old);
        ck("gone: voce senza ref: solo at e gone", g.length() == 2 && g.getBoolean("gone") && g.getLong("at") == AT, g);
        ck("gone: due volte non cambia", NotifLogic.gone(g).toString().length() == g.toString().length(), g);
    }

    public static void main(String[] args) throws Exception {
        ids();
        gone();
        strip();
        keysAndSnoozed();
        System.out.println("\n== notif-logic: " + (fails == 0 ? "tutto a posto" : fails + " FAIL") + " ==");
        System.exit(fails == 0 ? 0 : 1);
    }
}
