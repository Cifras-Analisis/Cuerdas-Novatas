package org.cuerdasnovatas.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Recordatorios de práctica. La página entrega la lista con sus textos; aquí se guarda y se programa una sola alarma, la del siguiente.
 * La alarma es aproximada, así que no hace falta el permiso de alarmas exactas. Nadie más puede llamar a este receptor.
 */
public class Reminders extends BroadcastReceiver {
    private static final String PREFS = "avisos", LIST = "lista", LAST = "ultimo", CHANNEL = "practica";
    /** Si el teléfono estuvo apagado a la hora del aviso, se muestra solo si pasó hace poco. */
    private static final long LATE = 3 * 3600_000L;

    @Override public void onReceive(Context c, Intent i) {
        long now = System.currentTimeMillis(), last = prefs(c).getLong(LAST, now);
        for (int k = 0; k < list(c).length(); k++) {
            JSONObject r = list(c).optJSONObject(k);
            long at = r == null ? 0 : near(r, now, false);
            if (at > last && now - at < LATE && !LocalDate.now().toString().equals(r.optString("done"))) show(c, r.optString("id"), r.optString("title"), r.optString("text"));
        }
        prefs(c).edit().putLong(LAST, now).apply();
        plan(c);
    }

    static void save(Context c, String json) {
        try { new JSONObject(json).getJSONArray("list"); } catch (JSONException e) { return; }
        prefs(c).edit().putString(LIST, json).putLong(LAST, System.currentTimeMillis()).apply();
        plan(c);
    }

    /** Programa el recordatorio más próximo, o ninguno. */
    private static void plan(Context c) {
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        JSONArray l = list(c);
        for (int k = 0; k < l.length(); k++) { JSONObject r = l.optJSONObject(k); long at = r == null ? 0 : near(r, now, true); if (at > now) next = Math.min(next, at); }
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent me = PendingIntent.getBroadcast(c, 0, new Intent(c, Reminders.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (next == Long.MAX_VALUE) alarms.cancel(me); else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, me);
    }

    /** La próxima vez que toca, o la última que ya pasó. Cero si no hay días. */
    private static long near(JSONObject r, long now, boolean next) {
        JSONArray days = r.optJSONArray("days");
        LocalTime time;
        try { time = LocalTime.parse(r.optString("at")); } catch (RuntimeException e) { return 0; }
        for (int d = 0; days != null && d <= 7; d++) {
            LocalDate day = LocalDate.now().plusDays(next ? d : -d);
            long at = LocalDateTime.of(day, time).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
            if (next ? at <= now : at > now) continue;
            for (int k = 0; k < days.length(); k++) if (days.optInt(k, -1) == day.getDayOfWeek().getValue() % 7) return at;
        }
        return 0;
    }

    static void show(Context c, String id, String title, String text) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        channel(c);
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        m.notify(id, 1, new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.aviso).setColor(0xffb8842b).setContentTitle(title).setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text)).setCategory(Notification.CATEGORY_REMINDER).setContentIntent(open).setAutoCancel(true).build());
    }
    /** Crea la categoría de avisos con el nombre en el idioma de la app. */
    static void channel(Context c) {
        c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL, stored(c).optString("channel", "Recordatorios de práctica"), NotificationManager.IMPORTANCE_DEFAULT));
    }
    /** Si el teléfono dejará ver los avisos. */
    static boolean allowed(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = m.getNotificationChannel(CHANNEL);
        return m.areNotificationsEnabled() && (ch == null || ch.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    private static JSONObject stored(Context c) { try { return new JSONObject(prefs(c).getString(LIST, "{}")); } catch (JSONException e) { return new JSONObject(); } }
    private static JSONArray list(Context c) { JSONArray l = stored(c).optJSONArray("list"); return l == null ? new JSONArray() : l; }
}
