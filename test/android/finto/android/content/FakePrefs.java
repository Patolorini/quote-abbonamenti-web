package android.content;
import java.util.*;
public class FakePrefs implements SharedPreferences {
  public final Map<String,Object> m = new HashMap<String,Object>();
  public String getString(String k, String d) { return m.containsKey(k) ? (String) m.get(k) : d; }
  public int getInt(String k, int d) { return m.containsKey(k) ? (Integer) m.get(k) : d; }
  public boolean getBoolean(String k, boolean d) { return m.containsKey(k) ? (Boolean) m.get(k) : d; }
  public Map<String,?> getAll() { return m; }
  public Editor edit() {
    final List<Object[]> ops = new ArrayList<Object[]>();
    return new Editor() {
      public Editor putString(String k, String v) { ops.add(new Object[]{k, v}); return this; }
      public Editor putInt(String k, int v) { ops.add(new Object[]{k, v}); return this; }
      public Editor putBoolean(String k, boolean v) { ops.add(new Object[]{k, v}); return this; }
      public Editor remove(String k) { ops.add(new Object[]{k, null}); return this; }
      public void apply() { for (Object[] o : ops) if (o[1] == null) m.remove(o[0]); else m.put((String) o[0], o[1]); ops.clear(); }
      public boolean commit() { apply(); return true; }
    };
  }
}
