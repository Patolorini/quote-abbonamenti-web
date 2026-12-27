package android.content;
import java.util.*;
public class Intent {
  public static final int FLAG_ACTIVITY_NEW_TASK = 1, FLAG_ACTIVITY_SINGLE_TOP = 2;
  String action; public final Map<String,Object> x = new HashMap<String,Object>();
  public Intent(Context c, Class<?> k) { }
  public Intent setAction(String a) { action = a; return this; }
  public String getAction() { return action; }
  public Intent setFlags(int f) { return this; }
  public Intent putExtra(String k, String v) { x.put(k, v); return this; }
  public Intent putExtra(String k, int v) { x.put(k, v); return this; }
  public String getStringExtra(String k) { return (String) x.get(k); }
  public int getIntExtra(String k, int d) { return x.containsKey(k) ? (Integer) x.get(k) : d; }
}
