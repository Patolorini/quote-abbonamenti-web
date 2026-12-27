package android.app;
import android.content.Context;
import java.util.*;
public class Notification {
  public static final int PRIORITY_HIGH = 1, DEFAULT_ALL = -1, VISIBILITY_PRIVATE = 0;
  public String title, text; public final List<Action> actions = new ArrayList<Action>();
  public static class Action {
    public String title; public PendingIntent pi;
    public static class Builder { Action a = new Action(); public Builder(int icon, CharSequence t, PendingIntent p) { a.title = t.toString(); a.pi = p; } public Action build() { return a; } }
  }
  public static class BigTextStyle { public BigTextStyle bigText(CharSequence s) { return this; } }
  public static class Builder {
    Notification n = new Notification();
    public Builder(Context c) { }
    public Builder setSmallIcon(int i) { return this; } public Builder setColor(int i) { return this; }
    public Builder setContentTitle(CharSequence s) { n.title = s.toString(); return this; }
    public Builder setContentText(CharSequence s) { n.text = s.toString(); return this; }
    public Builder setStyle(BigTextStyle s) { return this; } public Builder setAutoCancel(boolean b) { return this; }
    public Builder setContentIntent(PendingIntent p) { return this; } public Builder setPriority(int i) { return this; }
    public Builder setDefaults(int i) { return this; } public Builder addAction(Action a) { n.actions.add(a); return this; }
    public Builder setVisibility(int i) { return this; } public Builder setPublicVersion(Notification x) { return this; }
    public Notification build() { return n; }
  }
}
