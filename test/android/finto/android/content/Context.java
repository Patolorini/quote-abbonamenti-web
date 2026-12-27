package android.content;
import java.util.*;
public class Context {
  public static final int MODE_PRIVATE = 0;
  public static final String ALARM_SERVICE = "alarm", NOTIFICATION_SERVICE = "notification";
  public final SharedPreferences prefs = new FakePrefs();
  public final android.app.AlarmManager am = new android.app.AlarmManager();
  public final android.app.NotificationManager nm = new android.app.NotificationManager();
  public SharedPreferences getSharedPreferences(String n, int m) { return prefs; }
  public Object getSystemService(String s) { return s.equals(ALARM_SERVICE) ? am : nm; }
}
