package ch.quoteabbonamenti.app;

import android.content.Context;
import android.content.res.Configuration;

import java.util.Locale;

/**
 * Testi propri dell'app nativa (res/values*, in italiano, English, Deutsch, Français, Español).
 * Seguono la lingua del telefono. Se il telefono è in un'altra lingua (o non ne ha una) si usa l'inglese,
 * come fa la pagina: senza questo Android ripiegherebbe su values/, che è l'italiano.
 */
final class Texts {
    private Texts() { }

    private static boolean supported(String lang) {
        return "it".equals(lang) || "en".equals(lang) || "de".equals(lang) || "fr".equals(lang) || "es".equals(lang);
    }

    static String get(Context c, int id, Object... args) {
        Context use = c;
        if (!supported(Locale.getDefault().getLanguage())) {
            Configuration conf = new Configuration(c.getResources().getConfiguration());
            conf.setLocale(Locale.ENGLISH);
            use = c.createConfigurationContext(conf);
        }
        return args.length == 0 ? use.getString(id) : use.getString(id, args);
    }
}
