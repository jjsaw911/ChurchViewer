package com.churchviewer.practice;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.LinearLayout;

/**
 * Practice, for Android.
 *
 * The page does the work, as with the remote — the songs, the downloads and the
 * playing are all `/practice` in a web view. This app exists for the two things
 * a browser tab on a phone is bad at, and they are the two things practice
 * needs most:
 *
 *   - Storage that survives. A tab's IndexedDB is something a phone will throw
 *     away when it wants room back. An installed app's is not, and a musician
 *     who downloaded the set on Thursday should still have it on Sunday.
 *   - Somewhere to come back to. An icon on a home screen is found again; a tab
 *     among forty tabs is not.
 *
 * No libraries, same as the remote: a small file a volunteer installs by hand
 * and which keeps working, rather than a build with dependencies to keep
 * patched.
 */
public class MainActivity extends Activity {

    private static final String ROOT_DOMAIN = "churchviewer.com";
    private static final String PRACTICE_PATH = "/practice";

    private WebView web;
    private SharedPreferences settings;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        settings = getSharedPreferences("churchviewer", Context.MODE_PRIVATE);

        web = new WebView(this);
        WebSettings options = web.getSettings();
        options.setJavaScriptEnabled(true);
        // What keeps the recordings: the page puts them in IndexedDB, which is
        // off unless DOM storage is on. Without this the whole app is a slower
        // way to stream.
        options.setDomStorageEnabled(true);
        options.setDatabaseEnabled(true);
        // Pressing play is already a gesture; this only stops the web view
        // second-guessing one it has decided doesn't count.
        options.setMediaPlaybackRequiresUserGesture(false);
        options.setLoadWithOverviewMode(true);
        options.setUseWideViewPort(true);

        // Everything on the church's own address stays in here; anything else —
        // a link out to a recording somewhere — is the browser's business.
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !url.startsWith(base(""));
            }
        });

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.addView(web, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);

        if (church().isEmpty()) {
            askWhichChurch();
        } else {
            web.loadUrl(base(PRACTICE_PATH));
        }
    }

    /** Back goes back through the page before it leaves the app. */
    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
            return;
        }
        super.onBackPressed();
    }

    private String church() {
        return settings.getString("church", "");
    }

    private String base(String path) {
        return "https://" + church() + "." + ROOT_DOMAIN + path;
    }

    /**
     * Which church this phone belongs to.
     *
     * Asked once, in the words somebody would actually use — the address their
     * church already has, not a "tenant slug".
     */
    private void askWhichChurch() {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        input.setHint("yourchurch");
        input.setText(church());

        new AlertDialog.Builder(this)
                .setTitle("Which church?")
                .setMessage("The first part of your church's address — the bit before ."
                        + ROOT_DOMAIN)
                .setView(input)
                .setCancelable(false)
                .setPositiveButton("Save", (dialog, which) -> {
                    String name = input.getText().toString().trim().toLowerCase();
                    if (name.isEmpty()) {
                        askWhichChurch();
                        return;
                    }
                    settings.edit().putString("church", name).apply();
                    web.loadUrl(base(PRACTICE_PATH));
                })
                .show();
    }
}
