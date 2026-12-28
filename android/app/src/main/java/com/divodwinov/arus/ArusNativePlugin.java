package com.divodwinov.arus;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.InputStream;
import java.io.OutputStream;

/** The two things Arus needs on Android that no Capacitor plugin does. Used from src/lib/native.ts. */
@CapacitorPlugin(name = "ArusNative")
public class ArusNativePlugin extends Plugin {

    /** The system "Save as" screen: needs no storage permission, and the user picks the folder. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        if (call.getString("uri") == null) {
            call.reject("uri is missing");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("mime", "application/octet-stream"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "arus"));
        startActivityForResult(call, intent, "onPlacePicked");
    }

    @ActivityCallback
    private void onPlacePicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri target = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        Uri source = Uri.parse(call.getString("uri"));
        // off the main thread: a backup with photos can be large
        getBridge().execute(() -> {
            ContentResolver files = getContext().getContentResolver();
            try (InputStream in = files.openInputStream(source); OutputStream out = files.openOutputStream(target, "wt")) {
                byte[] buffer = new byte[64 * 1024];
                int n;
                while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
            } catch (Exception e) {
                call.reject("Could not save the file", e);
                return;
            }
            call.resolve(new JSObject().put("saved", true));
        });
    }

    /** The color behind the bars, for WebViews older than 140, which stay inside them. */
    @PluginMethod
    public void setBackground(PluginCall call) {
        int color = Color.parseColor(call.getString("color", "#F4F7F8"));
        getBridge().executeOnMainThread(() -> {
            getActivity().getWindow().getDecorView().setBackgroundColor(color);
            call.resolve();
        });
    }
}
