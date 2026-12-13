package ch.quoteabbonamenti.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Dopo il riavvio del telefono (o un aggiornamento dell'app) riprogramma le notifiche. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Notifier.createChannel(context);
        Notifier.reschedule(context);
    }
}
