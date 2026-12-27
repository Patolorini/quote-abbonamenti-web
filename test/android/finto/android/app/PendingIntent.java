package android.app;
import android.content.*;
public class PendingIntent {
  public static final int FLAG_UPDATE_CURRENT = 0x08000000;
  public final int code; public final Intent intent;
  PendingIntent(int c, Intent i) { code = c; intent = i; }
  public String id() { return code + " " + intent.getAction(); }
  public static PendingIntent getBroadcast(Context c, int code, Intent i, int f) { return new PendingIntent(code, i); }
  public static PendingIntent getActivity(Context c, int code, Intent i, int f) { return new PendingIntent(code, i); }
}
