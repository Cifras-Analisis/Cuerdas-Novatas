package org.cuerdasnovatas.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/** Muestra la app web guardada dentro del APK desde un origen seguro, sin servidor ni conexión. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
    private static final String CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; "
        + "img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' blob: data: https:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
    private static final int PICK = 1, SAVE = 2, MIC = 3, NOTICE = 4;
    private static final int MIN_WEBVIEW = 111;
    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html"); TYPES.put("js", "text/javascript"); TYPES.put("mjs", "text/javascript"); TYPES.put("css", "text/css"); TYPES.put("json", "application/json");
        TYPES.put("svg", "image/svg+xml"); TYPES.put("png", "image/png"); TYPES.put("wasm", "application/wasm"); TYPES.put("mp3", "audio/mpeg"); TYPES.put("woff2", "font/woff2");
    }

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> picking;
    private PermissionRequest asking;
    private byte[] saving;
    private String shared;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state == null) receive(getIntent());
        if (state == null) PhotoProvider.file(this).delete(); // la última foto de la cámara no se queda guardada
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        root = new FrameLayout(this);
        // la app queda entre las barras del sistema y por encima del teclado
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, in) -> {
            Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        }); else root.setFitsSystemWindows(true);
        setContentView(root);
        PackageInfo engine = WebView.getCurrentWebViewPackage();
        int version = 0;
        try { version = Integer.parseInt(engine.versionName.split("\\.")[0]); } catch (RuntimeException e) { /* versión desconocida: se intenta igual */ }
        if (version > 0 && version < MIN_WEBVIEW) {
            String pack = engine.packageName;
            new AlertDialog.Builder(this).setTitle(say("Actualiza el navegador del sistema", "Update the system web view"))
                .setMessage(say("Cuerdas Novatas necesita una versión más nueva de Android System WebView (tienes la " + version + " y hace falta la " + MIN_WEBVIEW + ").",
                    "Cuerdas Novatas needs a newer version of Android System WebView (you have " + version + " and it needs " + MIN_WEBVIEW + ")."))
                .setPositiveButton(say("Actualizar", "Update"), (d, w) -> { update(pack); finish(); })
                .setNegativeButton(say("Intentar así", "Try anyway"), (d, w) -> start(null)).setCancelable(false).show();
        } else start(state);
    }

    /** Guarda el texto compartido hasta que la página lo pida. Solo se acepta texto, y con límite. */
    private void receive(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction()) || !"text/plain".equals(i.getType())) return;
        try {
            CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (t != null && t.length() > 0) synchronized (this) { shared = t.subSequence(0, Math.min(t.length(), 200000)).toString(); }
        } catch (RuntimeException e) { /* otra app mandó algo que no es texto */ }
    }
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        receive(i);
        // la página recoge el texto con shared(): aquí nunca se mezcla con código
        if (web != null && shared != null) web.evaluateJavascript("dispatchEvent(new Event('compartido'))", null);
    }

    private void start(Bundle state) {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fondo));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setAllowContentAccess(true); // lee la foto o el archivo que elige el usuario
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    /** Abre el motor web en la tienda que tenga el teléfono o, si no hay ninguna, en los ajustes del sistema. */
    private void update(String pack) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pack))); }
        catch (ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pack))); }
    }

    private void browse(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, say("No hay un navegador instalado.", "There is no browser installed."), Toast.LENGTH_LONG).show(); }
    }

    private class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath();
            String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            try {
                boolean text = type != null && (type.startsWith("text/") || type.endsWith("json") || type.endsWith("xml"));
                Map<String, String> head = new HashMap<>();
                head.put("Cache-Control", "no-cache");
                head.put("Content-Security-Policy", CSP);
                head.put("X-Content-Type-Options", "nosniff");
                head.put("Referrer-Policy", "no-referrer");
                return new WebResourceResponse(type != null ? type : "application/octet-stream", text ? "utf-8" : null, 200, "OK",
                    head, getAssets().open("www" + path));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), null);
            }
        }
        /** La ventana nunca sale de la app: los demás enlaces van al navegador. */
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            if ("https".equals(r.getUrl().getScheme())) browse(r.getUrl().toString());
            return true;
        }
        /** Si el sistema cierra el motor por falta de memoria, se abre otro en vez de cerrar la app. */
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            root.removeView(v);
            v.destroy();
            picking = null; asking = null;
            start(null);
            Toast.makeText(MainActivity.this, say("Faltó memoria y la app se reinició.", "The phone ran out of memory and the app restarted."), Toast.LENGTH_LONG).show();
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest r) {
            boolean mic = HOST.equals(r.getOrigin().getHost());
            for (String x : r.getResources()) mic &= PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(x);
            if (!mic) { r.deny(); return; }
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { r.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE}); return; }
            if (asking != null) asking.deny();
            asking = r;
            requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, MIC);
        }
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            try {
                if (p.isCaptureEnabled()) {
                    File f = PhotoProvider.file(MainActivity.this);
                    if (f.exists()) f.delete();
                    startActivityForResult(new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, PhotoProvider.PHOTO)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION), PICK);
                } else {
                    // MusicXML y MXL no tienen un tipo conocido en Android: si se piden por extensión se muestran todos los archivos
                    String[] types = p.getAcceptTypes();
                    boolean known = types.length > 0;
                    for (String t : types) known &= t.indexOf('/') > 0;
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(known && types.length == 1 ? types[0] : "*/*");
                    if (known && types.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types);
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    startActivityForResult(i, PICK);
                }
            } catch (ActivityNotFoundException e) {
                picking = null;
                done.onReceiveValue(null);
                Toast.makeText(MainActivity.this, say("No encontré una app para eso.", "I couldn’t find an app for that."), Toast.LENGTH_LONG).show();
            }
            return true;
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code == NOTICE) { noticed(); return; }
        if (code != MIC || asking == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) asking.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE}); else asking.deny();
        asking = null;
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code == PICK && picking != null) {
            Uri[] all = null;
            ClipData many = data == null ? null : data.getClipData();
            if (result != RESULT_OK) all = null;
            else if (many != null && many.getItemCount() > 0) {
                all = new Uri[many.getItemCount()];
                for (int i = 0; i < all.length; i++) all[i] = many.getItemAt(i).getUri();
            } else if (data != null && data.getData() != null) all = new Uri[] {data.getData()};
            else if (PhotoProvider.file(this).length() > 0) all = new Uri[] {PhotoProvider.PHOTO};
            picking.onReceiveValue(all);
            picking = null;
        }
        if (code == SAVE && saving != null) {
            if (result == RESULT_OK && data != null && data.getData() != null) {
                try (OutputStream o = getContentResolver().openOutputStream(data.getData(), "wt")) {
                    o.write(saving);
                    Toast.makeText(this, say("Guardado", "Saved"), Toast.LENGTH_SHORT).show();
                } catch (IOException | RuntimeException e) { Toast.makeText(this, say("No pude guardar el archivo.", "I couldn’t save the file."), Toast.LENGTH_LONG).show(); }
            }
            saving = null;
        }
    }

    /** Textos propios de Android en el idioma elegido en la app. Español mientras no se elija otro. */
    private String say(String es, String en) { return "en".equals(getPreferences(MODE_PRIVATE).getString("idioma", "es")) ? en : es; }
    /** Le cuenta a la página si el teléfono dejará ver los recordatorios. */
    private void noticed() { if (web != null) web.evaluateJavascript("dispatchEvent(new CustomEvent('avisos', {detail: " + Reminders.allowed(this) + "}))", null); }

    /** Lo que la app web no puede hacer sola. Solo la usa nuestra página: ninguna otra se carga aquí. */
    private class Bridge {
        @JavascriptInterface public void save(String name, String mime, String base64) {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> {
                saving = bytes;
                String type = MimeTypeMap.getSingleton().hasMimeType(mime) ? mime : "application/octet-stream";
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE); }
                catch (ActivityNotFoundException e) { saving = null; Toast.makeText(MainActivity.this, say("No encontré dónde guardar.", "I couldn’t find where to save it."), Toast.LENGTH_LONG).show(); }
            });
        }
        @JavascriptInterface public void keepAwake(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        /** Entrega una sola vez el texto que otra app compartió. */
        @JavascriptInterface public String shared() { synchronized (MainActivity.this) { String t = shared; shared = null; return t == null ? "" : t; } }
        @JavascriptInterface public void open(String url) { if (url.startsWith("https://")) runOnUiThread(() -> browse(url)); }
        @JavascriptInterface public void lang(String l) { getPreferences(MODE_PRIVATE).edit().putString("idioma", "en".equals(l) ? "en" : "es").apply(); }
        @JavascriptInterface public void remind(String json) { if (json.length() < 60000) Reminders.save(MainActivity.this, json); }
        @JavascriptInterface public void tryNotice(String title, String text) { Reminders.show(MainActivity.this, "prueba", title, text); }
        /** Desde Android 13 hay que pedir permiso para avisar. Si ya se negó, el sistema no vuelve a preguntar. */
        @JavascriptInterface public void askNotices() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, NOTICE);
                else noticed();
            });
        }
        @JavascriptInterface public void noticeSettings() {
            runOnUiThread(() -> { try { startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); } catch (ActivityNotFoundException e) { /* sin esa pantalla */ } });
        }
        /** Pone las barras del sistema del color de la app. */
        @JavascriptInterface public void theme(boolean dark, String color) {
            runOnUiThread(() -> {
                root.setBackgroundColor(Color.parseColor(color));
                if (Build.VERSION.SDK_INT >= 30) {
                    int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    getWindow().getInsetsController().setSystemBarsAppearance(dark ? 0 : light, light);
                } else {
                    int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : light);
                }
            });
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); if (web != null) web.saveState(out); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onDestroy() { if (web != null) { root.removeView(web); web.destroy(); web = null; } super.onDestroy(); }
}
