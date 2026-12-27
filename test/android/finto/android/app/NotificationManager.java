package android.app;
import java.util.*;
public class NotificationManager {
  public final Map<Integer,Notification> shown = new LinkedHashMap<Integer,Notification>();
  public void notify(int id, Notification n) { shown.put(id, n); }
  public void cancel(int id) { shown.remove(id); }
}
