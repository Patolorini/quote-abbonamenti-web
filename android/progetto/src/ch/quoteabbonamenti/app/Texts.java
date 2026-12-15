package ch.quoteabbonamenti.app;

import android.content.Context;
import android.content.res.Configuration;

import java.util.Locale;

/**
 * Testi propri dell'app nativa (res/values*, in italiano, English, Deutsch, Français, Español).
 * Seguono la lingua del telefono. Se il telefono è in un'altra lingua (o non ne ha una) si usa l'inglese,
 * come fa la pagina (pickLang in index.html): senza questo Android ripiegherebbe su values/, che è l'italiano.
 * Tutti i testi si leggono da qui (Texts.get), mai con getString diretto: lo controlla test/android/lingue.js.
 */
final class Texts {
    private Texts() { }

    // PICK-START (codice senza Android: lo prova test/android/lingue.js con javac, sugli stessi casi di pickLang)
    /** Lingua dei testi per una lingua del telefono ("de", "de-AT", "pt-BR", "" ...): una tra it, en, de, fr, es; le altre danno "en". */
    static String pick(String languageTag) {
        String l = languageTag == null ? "" : languageTag.trim().toLowerCase(Locale.ROOT);
        int cut = 0;
        while (cut < l.length() && l.charAt(cut) != '-') cut++;
        l = l.substring(0, cut);
        if (l.equals("it") || l.equals("en") || l.equals("de") || l.equals("fr") || l.equals("es")) return l;
        return "en";
    }
    // PICK-END

    static String get(Context c, int id) {
        String phone = Locale.getDefault().getLanguage();
        Context use = c;
        if (!pick(phone).equals(phone)) {
            Configuration conf = new Configuration(c.getResources().getConfiguration());
            conf.setLocale(Locale.ENGLISH);
            use = c.createConfigurationContext(conf);
        }
        return use.getString(id);
    }
}
