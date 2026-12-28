package com.divodwinov.arus;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ArusNativePlugin.class);
        registerPlugin(ArusNotifsPlugin.class);
        super.onCreate(savedInstanceState);
        // draw under the system bars on every Android version, like Android 15+ always does
        EdgeToEdge.enable(this);
    }
}
