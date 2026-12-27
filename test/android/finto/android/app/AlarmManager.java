package android.app;
import java.util.*;
public class AlarmManager {
  public static final int RTC_WAKEUP = 0;
  public final Map<String,Object[]> set = new LinkedHashMap<String,Object[]>();
  public void setExactAndAllowWhileIdle(int t, long at, PendingIntent p) { set.put(p.id(), new Object[]{at, p}); }
  public void setAndAllowWhileIdle(int t, long at, PendingIntent p) { setExactAndAllowWhileIdle(t, at, p); }
  public void cancel(PendingIntent p) { set.remove(p.id()); }
}
