package com.divodwinov.arus;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.regex.Pattern;

/**
 * Android hands every notification to this service once the user allows it in the system settings.
 * Only those from the chosen bank and e-wallet apps that mention an amount are kept; everything
 * else, and anything with a one-time code, is dropped here. What it means is worked out in
 * src/lib/moneyNotifs.ts.
 */
public class NotifService extends NotificationListenerService {

    private static final Pattern AMOUNT = Pattern.compile("\\b(rp|idr)\\.?\\s*\\d", Pattern.CASE_INSENSITIVE);
    private static final Pattern CODE = Pattern.compile("\\b(otp|kode (verifikasi|rahasia|akses|otorisasi)|verification code)\\b", Pattern.CASE_INSENSITIVE);

    /** set while Arus is open, so a new one, or the access itself, shows up right away */
    static volatile Runnable onChange;

    private static void changed() {
        Runnable r = onChange;
        if (r != null) r.run();
    }

    @Override
    public void onListenerConnected() {
        changed();
        // the phone restarted or the access was just given: read what is still on screen
        if (!NotifStore.isOn(this)) return;
        try {
            StatusBarNotification[] now = getActiveNotifications();
            if (now != null) for (StatusBarNotification n : now) keep(n);
        } catch (RuntimeException e) {
            // Android can be late to connect; new notifications still arrive
        }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification n) {
        keep(n);
    }

    private void keep(StatusBarNotification sbn) {
        if (sbn == null || !NotifStore.wants(this, sbn.getPackageName())) return;
        Notification n = sbn.getNotification();
        if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        Bundle x = n.extras;
        String title = text(x, Notification.EXTRA_TITLE);
        String big = text(x, Notification.EXTRA_BIG_TEXT);
        String body = big.isEmpty() ? text(x, Notification.EXTRA_TEXT) : big;
        String all = title + " " + body;
        if (!AMOUNT.matcher(all).find() || CODE.matcher(all).find()) return;
        if (NotifStore.add(this, sbn.getPackageName(), title, body.length() > 600 ? body.substring(0, 600) : body, sbn.getPostTime())) changed();
    }

    private static String text(Bundle x, String key) {
        CharSequence s = x == null ? null : x.getCharSequence(key);
        return s == null ? "" : s.toString().trim();
    }
}
