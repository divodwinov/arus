package com.divodwinov.arus;

import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;

/** Reading bank notifications, used from src/lib/native.ts. The service itself is only in builds whose manifest has it. */
@CapacitorPlugin(name = "ArusNotifs")
public class ArusNotifsPlugin extends Plugin {

    private ComponentName service() {
        return new ComponentName(getContext(), NotifService.class);
    }

    @Override
    public void load() {
        NotifService.onChange = this::changed;
    }

    /** Back in front, maybe from the access screen. The web view's own signal for this doesn't always arrive. */
    @Override
    protected void handleOnResume() {
        changed();
    }

    private void changed() {
        notifyListeners("changed", new JSObject());
    }

    @Override
    protected void handleOnDestroy() {
        NotifService.onChange = null;
    }

    @PluginMethod
    public void status(PluginCall call) {
        boolean available;
        try {
            getContext().getPackageManager().getServiceInfo(service(), 0);
            available = true;
        } catch (PackageManager.NameNotFoundException e) {
            available = false;
        }
        boolean allowed = NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(getContext().getPackageName());
        call.resolve(new JSObject().put("available", available).put("allowed", available && allowed).put("on", NotifStore.isOn(getContext())));
    }

    @PluginMethod
    public void configure(PluginCall call) {
        try {
            NotifStore.configure(getContext(), call.getBoolean("on", false), strings(call.getArray("packages", new JSArray())));
            call.resolve();
        } catch (JSONException e) {
            call.reject("packages must be text", e);
        }
    }

    /** The system screen where the user gives or takes back the access. */
    @PluginMethod
    public void openAccess(PluginCall call) {
        Intent list = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                getActivity().startActivity(
                    new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                        .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, service().flattenToString())
                );
            } else getActivity().startActivity(list);
        } catch (RuntimeException e) {
            // some phones don't have the direct screen
            getActivity().startActivity(list);
        }
        call.resolve();
    }

    /** Android 13+ blocks this access for apps installed from a file until it's allowed in App info. */
    @PluginMethod
    public void openAppInfo(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        call.resolve();
    }

    @PluginMethod
    public void read(PluginCall call) {
        call.resolve(new JSObject().put("list", NotifStore.read(getContext())));
    }

    @PluginMethod
    public void remove(PluginCall call) {
        try {
            NotifStore.remove(getContext(), strings(call.getArray("keys", new JSArray())));
            call.resolve();
        } catch (JSONException e) {
            call.reject("keys must be text", e);
        }
    }

    private static Set<String> strings(JSONArray a) throws JSONException {
        Set<String> out = new HashSet<>();
        for (int i = 0; i < a.length(); i++) out.add(a.getString(i));
        return out;
    }
}
