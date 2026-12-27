// Notifier.java (quello vero) con le classi di Android finte di test/android/finto: niente emulatore. La lancia notif-logic.sh.
package ch.quoteabbonamenti.app;
import android.app.*; import android.content.*; import org.json.*; import java.util.*;
public class NotifierTest {
  static int fails = 0;
  static void ck(String n, boolean ok, Object x) { System.out.println((ok ? "PASS  " : "FAIL  ") + n + (ok ? "" : "   -> " + x)); if (!ok) fails++; }
  static final long DAY = 86400000L, NOW = System.currentTimeMillis();
  static JSONObject item(String s, String p) throws Exception { return new JSONObject().put("s", s).put("m", "2026-06").put("p", p).put("a", 5); }
  static JSONObject act(String t, JSONObject... i) throws Exception { JSONArray a = new JSONArray(); for (JSONObject x : i) a.put(x); return new JSONObject().put("title", t).put("items", a); }
  static JSONObject entry(String k, long at, String title) throws Exception {
    JSONObject m = item("n", "marco"), g = item("n", "giulia");
    return new JSONObject().put("at", at).put("title", title).put("body", "Marco, Giulia").put("snooze", "Domani")
      .put("actions", new JSONArray().put(act("Marco ha pagato", m)).put(act("Giulia ha pagato", g)).put(act("Hanno pagato tutti", m, g)))
      .put("ref", new JSONObject().put("k", k).put("y", 2026).put("m", 5).put("subs", new JSONArray().put("n")))
      .put("alt", new JSONObject().put("title", "Generico").put("body", "Apri"));
  }
  static String program() throws Exception {
    return new JSONArray().put(entry("rem", NOW + DAY, "Da incassare: CHF 10.00")).put(new JSONObject().put("at", NOW + DAY).put("title", "Rinnovo").put("body", "x").put("actions", new JSONArray()).put("sid", "n"))
      .put(entry("fu", NOW + 6 * DAY, "Ancora da incassare: CHF 10.00")).toString();
  }
  static void press(Context c, Notification n, int k) { Intent i = n.actions.get(k).pi.intent; new ActionReceiver().onReceive(c, i); }
  static List<JSONObject> alarms(Context c) throws Exception {
    List<JSONObject> out = new ArrayList<JSONObject>();
    for (Object[] a : c.am.set.values()) { String s = c.prefs.getString(((PendingIntent) a[1]).intent.getStringExtra("key"), null); if (s != null) out.add(new JSONObject(s)); }
    return out;
  }
  static void reboot(Context c) { c.am.set.clear(); c.nm.shown.clear(); Notifier.reschedule(c); }
  static String titles(Context c) throws Exception { List<String> t = new ArrayList<String>(); for (JSONObject n : alarms(c)) t.add(n.optString("title", "-")); Collections.sort(t); return t.toString(); }
  static String key(Context c, String prefix) { for (String k : c.prefs.getAll().keySet()) if (k.startsWith(prefix)) return k; return null; }

  public static void main(String[] a) throws Exception {
    Context c = new Context();
    Notifier.scheduleAll(c, program());
    Notifier.show(c, "n_0"); Notifier.show(c, "n_1");
    ck("due voci alla stessa ora: due notifiche", c.nm.shown.size() == 2, c.nm.shown.keySet());
    Notification first = c.nm.shown.values().iterator().next();
    press(c, first, 1); // Hanno... no: secondo pulsante = Giulia
    ck("Giulia ha pagato ad app chiusa: promemoria e sollecito ridotti", "[Generico, Generico, Rinnovo]".equals(titles(c)), titles(c));
    reboot(c);
    ck("riavvio: il sollecito resta ridotto e senza Giulia", titles(c).contains("Generico") && !titles(c).contains("CHF") && !alarms(c).toString().contains("giulia"), titles(c));
    press2(c, "n");
    ck("tutti pagati ad app chiusa: nessun sollecito in coda", "[Rinnovo]".equals(titles(c)), titles(c));
    reboot(c);
    ck("... nemmeno dopo il riavvio", "[Rinnovo]".equals(titles(c)) && !c.prefs.getString("schedule", "").contains("Ancora"), titles(c));
    Notifier.scheduleAll(c, program());
    ck("ripianificazione con i pagamenti non ancora salvati dalla pagina: restano tolti", "[Rinnovo]".equals(titles(c)), titles(c));

    // "Ricordamelo domani"
    c = new Context();
    Notifier.scheduleAll(c, program()); Notifier.show(c, "n_0");
    Notification n = c.nm.shown.values().iterator().next();
    ck("tre pulsanti nella voce: due mostrati più il rinvio", n.actions.size() == 3, n.actions.size());
    press(c, n, 2);
    String s = key(c, "s_");
    ck("rinvio salvato", s != null && c.am.set.size() == 4, c.prefs.getAll().keySet());
    long at = new JSONObject(c.prefs.getString(s, "")).getLong("at");
    JSONArray info = new JSONArray(Notifier.snoozed(c));
    ck("snoozed(): la voce rimandata con ref e quote", info.length() == 1 && info.getJSONObject(0).getString("key").equals(s) && info.getJSONObject(0).has("ref") && info.getJSONObject(0).getJSONArray("items").length() == 2, info);
    JSONObject u = new JSONObject().put("key", s).put("title", "NUOVO").put("body", "b").put("actions", new JSONArray().put(act("Segna tutto pagato", item("n", "marco")))).put("alt", new JSONObject().put("title", "a").put("body", "b"));
    Notifier.updateSnoozed(c, new JSONArray().put(u).put(new JSONObject().put("key", "schedule").put("remove", true)).put(new JSONObject().put("key", "data").put("title", "x")).toString());
    JSONObject st = new JSONObject(c.prefs.getString(s, ""));
    ck("updateSnoozed: testo nuovo, ora invariata, altre chiavi intatte", "NUOVO".equals(st.getString("title")) && st.getLong("at") == at && c.prefs.getString("schedule", null) != null && c.prefs.getString("data", null) == null, st);
    Notifier.updateSnoozed(c, new JSONArray().put(new JSONObject().put("key", s).put("remove", true)).toString());
    ck("updateSnoozed remove: voce e sveglia tolte", c.prefs.getString(s, null) == null && c.am.set.size() == 3, c.am.set.keySet());

    // notifica ancora nella tendina mentre la pagina ripianifica
    c = new Context();
    Notifier.scheduleAll(c, program()); Notifier.show(c, "n_0");
    n = c.nm.shown.values().iterator().next();
    String p = key(c, "p_");
    Notifier.updateSnoozed(c, new JSONArray().put(u.put("key", p)).toString());
    press(c, n, 2);
    ck("rinvio dalla notifica vecchia: usa il testo aggiornato", "NUOVO".equals(new JSONObject(c.prefs.getString(key(c, "s_"), "")).getString("title")), c.prefs.getAll());
    c = new Context();
    Notifier.scheduleAll(c, program()); Notifier.show(c, "n_0");
    n = c.nm.shown.values().iterator().next(); p = key(c, "p_");
    Notifier.updateSnoozed(c, new JSONArray().put(new JSONObject().put("key", p).put("remove", true)).toString());
    press(c, n, 2);
    ck("rinvio dalla notifica vecchia dopo 'cancella tutto': niente", key(c, "s_") == null, c.prefs.getAll().keySet());
    Notifier.updateSnoozed(c, new JSONArray().put(u.put("key", p)).toString()); // Annulla
    press(c, n, 2);
    ck("... e torna possibile se i dati sono ripristinati", key(c, "s_") != null, c.prefs.getAll().keySet());

    // già mostrata + testo ridotto: il riavvio non la ripete
    c = new Context();
    JSONArray past = new JSONArray().put(entry("rem", NOW - 3600000, "Da incassare"));
    c.prefs.edit().putString("schedule", past.toString()).putInt("count", 1).putString("n_0", past.getJSONObject(0).toString()).apply();
    Notifier.show(c, "n_0");
    press(c, c.nm.shown.values().iterator().next(), 0);
    reboot(c);
    ck("già mostrata, poi ridotta: al riavvio non riparte", c.am.set.isEmpty(), c.am.set.keySet());

    // aggiornamento dalla 4.0.3: voci senza ref/alt, segni "già mostrata" per testo
    c = new Context();
    JSONObject old = entry("rem", NOW - 3600000, "Da incassare"); old.remove("ref"); old.remove("alt");
    JSONObject old2 = entry("fu", NOW + DAY, "Ancora da incassare"); old2.remove("ref"); old2.remove("alt");
    past = new JSONArray().put(old).put(old2);
    c.prefs.edit().putString("schedule", past.toString()).putInt("count", 2).putString("n_0", old.toString()).putString("n_1", old2.toString()).putString("fired", new JSONArray().put(String.valueOf(old.toString().hashCode())).toString()).apply();
    reboot(c);
    ck("4.0.3: la già mostrata non riparte, la futura resta", c.am.set.size() == 1, c.am.set.keySet());
    Notifier.addPending(c, new JSONArray().put(item("n", "giulia")).toString());
    reboot(c);
    ck("4.0.3 + pagamento parziale: nessun doppione", c.am.set.size() == 1, c.am.set.keySet());
    Notifier.show(c, "n_0");
    n = c.nm.shown.values().iterator().next();
    ck("4.0.3 ridotta: titolo Remabo, testo generico, solo Marco", "Remabo".equals(n.title) && "PRIVATO".equals(n.text) && n.actions.size() == 2, n.title + " | " + n.text + " | " + n.actions.size());
    // dopo "Cancella tutti i dati" (o un import) non restano nomi né importi in nessuna voce di notifica
    c = new Context();
    JSONArray prog = new JSONArray(program());
    prog.getJSONObject(0).put("title", "Affitto di Marco").put("body", "Marco: CHF 5 Netflix");
    prog.getJSONObject(0).getJSONObject("ref").put("label", "Affitto di Marco").put("last", true);
    JSONObject senzaRef = entry("rem", NOW + 2 * DAY, "Marco: CHF 5 Netflix"); senzaRef.remove("ref"); senzaRef.remove("alt");
    Notifier.scheduleAll(c, prog.put(senzaRef).toString());
    Notifier.show(c, "n_0"); Notifier.show(c, "n_2"); Notifier.show(c, "n_3");
    press(c, c.nm.shown.values().iterator().next(), 2); // uno anche rimandato
    Notifier.scheduleAll(c, "[]");
    removeAll(c);
    ck("cancellati i dati: nessun nome né importo nelle voci delle notifiche", leftovers(c).isEmpty(), leftovers(c));
    removeAll(c);
    ck("... nemmeno ricalcolandole di nuovo", leftovers(c).isEmpty(), leftovers(c));
    boolean segni = true; int tolte = 0;
    for (String k : c.prefs.getAll().keySet()) if (k.startsWith("p_")) {
      JSONObject m = new JSONObject(c.prefs.getString(k, "")); tolte++;
      segni &= m.optBoolean("gone") && m.has("at") && m.length() == (m.has("ref") ? 3 : 2) && (!m.has("ref") || !m.getJSONObject("ref").has("label"));
    }
    ck("... resta solo il segno minimo: at, gone e ref senza titolo dell'utente", tolte == 2 && segni, c.prefs.getAll());

    // tutti pagati dal pulsante: stesso segno minimo
    c = new Context();
    Notifier.scheduleAll(c, program()); Notifier.show(c, "n_0");
    press2(c, "n");
    ck("tutti pagati dal pulsante: nessun nome né importo nelle voci mostrate", leftovers(c).isEmpty(), leftovers(c));

    // le voci mostrate vecchie si buttano anche senza nuove notifiche
    c = new Context();
    c.prefs.edit().putString("p_1", entry("rem", NOW - 31 * DAY, "Vecchia").toString()).putString("p_2", entry("rem", NOW - DAY, "Recente").toString()).apply();
    Notifier.scheduleAll(c, "[]");
    ck("scheduleAll butta le voci mostrate da più di 30 giorni", c.prefs.getString("p_1", null) == null && c.prefs.getString("p_2", null) != null, c.prefs.getAll().keySet());

    // due voci della 4.0.3 allo stesso minuto, pagate in parte: restano due
    c = new Context();
    JSONObject v1 = entry("rem", NOW + DAY, "Netflix"), v2 = entry("rem", NOW + DAY, "Spotify");
    v1.remove("ref"); v1.remove("alt"); v2.remove("ref"); v2.remove("alt");
    v2.put("actions", new JSONArray().put(act("Marco ha pagato", item("s", "marco"))).put(act("Giulia ha pagato", item("s", "giulia"))));
    Notifier.scheduleAll(c, new JSONArray().put(v1).put(v2).toString());
    Notifier.addPending(c, new JSONArray().put(item("n", "giulia")).put(item("s", "giulia")).toString());
    Notifier.show(c, "n_0"); Notifier.show(c, "n_1");
    ck("4.0.3: due voci allo stesso minuto pagate in parte: due notifiche", c.nm.shown.size() == 2, c.nm.shown.keySet());

    System.out.println(fails == 0 ? "== notifier (finto Android): tutto a posto ==" : "== " + fails + " FAIL ==");
    System.exit(fails == 0 ? 0 : 1);
  }
  /** La pagina senza più dati: "remove" per tutto ciò che snoozed() descrive. */
  static void removeAll(Context c) throws Exception {
    JSONArray in = new JSONArray(Notifier.snoozed(c)), out = new JSONArray();
    for (int i = 0; i < in.length(); i++) out.put(new JSONObject().put("key", in.getJSONObject(i).getString("key")).put("remove", true));
    Notifier.updateSnoozed(c, out.toString());
  }
  /** Voci di notifica salvate che contengono ancora nomi, importi o testi ("pending" è l'elenco dei pagamenti, non una notifica). */
  static List<String> leftovers(Context c) {
    List<String> out = new ArrayList<String>();
    for (Map.Entry<String, ?> e : c.prefs.getAll().entrySet()) {
      String k = e.getKey();
      if (!(k.startsWith("n_") || k.startsWith("s_") || k.startsWith("p_") || k.equals("schedule"))) continue;
      if (String.valueOf(e.getValue()).matches("(?is).*(marco|giulia|netflix|chf|affitto|\"a\":).*")) out.add(k + "=" + e.getValue());
    }
    return out;
  }
  static void press2(Context c, String s) throws Exception { Notifier.addPending(c, new JSONArray().put(item(s, "marco")).put(item(s, "giulia")).toString()); }
}
