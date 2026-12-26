package com.clearpath.lite;

import android.app.Activity;
import android.os.Bundle;
import android.view.WindowManager;

/**
 * Base activity for a future Android wrapper.
 * Call super.onCreate(savedInstanceState) before loading the web content.
 * If the wrapper extends another activity (for example Capacitor BridgeActivity),
 * copy the FLAG_SECURE line into that activity's onCreate method.
 */
public class MainActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        super.onCreate(savedInstanceState);
    }
}
