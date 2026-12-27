package ch.quoteabbonamenti.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Pulsanti della notifica: "… ha pagato", "Hanno pagato tutti", "Ricordamelo domani". */
public class ActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction() == null ? "" : intent.getAction();
        int nid = intent.getIntExtra("nid", 0);

        if (action.startsWith(Notifier.ACTION_PAID)) {
            String items = intent.getStringExtra("items");
            if (items != null) Notifier.addPending(context, items);
            // Se l'app è aperta salva subito il pagamento.
            MainActivity a = MainActivity.current();
            if (a != null) a.js("window.onPendingPayments && window.onPendingPayments()");
        } else if (action.startsWith(Notifier.ACTION_SNOOZE)) {
            String json = intent.getStringExtra("json");
            if (json != null) Notifier.snooze(context, json, nid);
        }

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(nid);
    }
}
