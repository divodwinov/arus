package com.divodwinov.arus;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Bank and e-wallet notifications waiting for Arus to be opened. Kept in the app's private storage,
 * never sent anywhere, and removed as soon as Arus has read them.
 */
final class NotifStore {

    private static final String FILE = "arus-notifs";
    private static final int MAX = 300;
    /** apps often post the same text again when they update a notification */
    private static final long REPOST_MS = 2 * 60 * 1000;

    private NotifStore() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    static synchronized boolean isOn(Context c) {
        return prefs(c).getBoolean("on", false);
    }

    /** Which apps to read. Turning it off also forgets whatever was still waiting. */
    static synchronized void configure(Context c, boolean on, Set<String> packages) {
        SharedPreferences.Editor e = prefs(c).edit().putBoolean("on", on).putStringSet("packages", new HashSet<>(packages));
        if (!on) e.remove("list");
        e.apply();
    }

    static synchronized boolean wants(Context c, String pkg) {
        return isOn(c) && prefs(c).getStringSet("packages", new HashSet<>()).contains(pkg);
    }

    static synchronized JSONArray read(Context c) {
        try {
            return new JSONArray(prefs(c).getString("list", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    /** False when it was already there. */
    static synchronized boolean add(Context c, String pkg, String title, String text, long at) {
        JSONArray old = read(c);
        JSONArray list = new JSONArray();
        String key = pkg + "|" + at + "|" + (title + text).hashCode();
        SharedPreferences p = prefs(c);
        // after a restart Android hands over the notifications still on screen; skip those already read
        Set<String> seen = new HashSet<>(p.getStringSet("seen", new HashSet<>()));
        if (seen.contains(key)) return false;
        for (int i = Math.max(0, old.length() - MAX + 1); i < old.length(); i++) {
            JSONObject o = old.optJSONObject(i);
            if (o == null) continue;
            boolean same = pkg.equals(o.optString("pkg")) && title.equals(o.optString("title")) && text.equals(o.optString("text"));
            if (same && Math.abs(at - o.optLong("at")) < REPOST_MS) return false;
            list.put(o);
        }
        try {
            list.put(new JSONObject().put("key", key).put("pkg", pkg).put("title", title).put("text", text).put("at", at));
        } catch (JSONException e) {
            return false;
        }
        if (seen.size() >= MAX) seen.clear();
        seen.add(key);
        p.edit().putString("list", list.toString()).putStringSet("seen", seen).apply();
        return true;
    }

    static synchronized void remove(Context c, Set<String> keys) {
        JSONArray old = read(c);
        JSONArray list = new JSONArray();
        for (int i = 0; i < old.length(); i++) {
            JSONObject o = old.optJSONObject(i);
            if (o != null && !keys.contains(o.optString("key"))) list.put(o);
        }
        prefs(c).edit().putString("list", list.toString()).apply();
    }
}
