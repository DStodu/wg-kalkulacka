package io.github.dstodu.wgkalkulacka;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

/**
 * WG kalkulačka: hra ve WebView s mobilním vzhledem a panelem „Spočítat“ + vestavěná kalkulačka.
 *
 * Pravidla hry zakazují automatické skripty a autorefresh. Aplikace proto se serverem hry
 * komunikuje jen tak, jako prohlížeč, když hráč klepne: nic sama nenačítá, neobnovuje ani
 * neodesílá. Kalkulačka běží offline z balíčku aplikace; jediný jiný požadavek je kontrola
 * nové verze na webu kalkulačky (GitHub Pages).
 */
public class MainActivity extends Activity {

    static final String PUB = "https://webgame.cz/wg/index.php";   // /wg/ samotné vrací přihlášenému 404
    static final String GWG = "https://gold.webgame.cz/wg/index.php";
    static final String WEB_KALK = "https://dstodu.github.io/wg-kalkulacka/";
    static final String VERZE_URL = WEB_KALK + "aplikace/verze.json";
    static final String HOST_APP = "appassets.androidplatform.net";
    static final String KALK_KOREN = "https://" + HOST_APP + "/assets/kalk/";
    static final String KALK = KALK_KOREN + "index.html";
    static final String PRODUKCE = "produkce.html";
    static final String AKCE_NASTAVENI = "wgapp:nastaveni";

    static final String P_SERVER = "server";            // "pub" | "gwg"
    static final String P_PISMO = "pismo";              // procenta (textZoom)
    static final String P_KALK_VARIANTA = "kalkVarianta"; // varianta, na kterou je kalkulačka přepnutá
    static final String P_KONTROLA = "kontrolaVerze";   // čas poslední kontroly nové verze
    static final long KONTROLA_PO = 24L * 3600 * 1000;
    static final int VYBER_SOUBORU = 1;

    private SharedPreferences nast;
    private WebView hra, kalk;
    private LinearLayout kalkPanel;
    private TextView kalkTitulek;
    private WebViewAssetLoader assety;
    private ValueCallback<Uri[]> cekaNaSoubor;
    private boolean kalkNacteno;
    private final Handler hlavni = new Handler(Looper.getMainLooper());

    // ---------------------------------------------------------------- start

    @Override
    protected void onCreate(Bundle ulozeno) {
        super.onCreate(ulozeno);
        nast = getPreferences(MODE_PRIVATE);

        FrameLayout koren = new FrameLayout(this);
        koren.setBackgroundColor(Color.parseColor("#1b1b1b"));
        setContentView(koren);
        prizpusobOkraje(koren);

        hra = new WebView(this);
        nastavWebView(hra);
        hra.getSettings().setUseWideViewPort(true);          // klasický vzhled: viewport width=980
        hra.getSettings().setLoadWithOverviewMode(true);
        hra.getSettings().setBuiltInZoomControls(true);      // v klasickém vzhledu jde stránka zvětšit prsty
        hra.getSettings().setDisplayZoomControls(false);
        hra.setWebViewClient(new KlientHry());
        hra.setWebChromeClient(new Chrome());
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(hra, false);
        vlozSkriptyDoHry();
        koren.addView(hra, new FrameLayout.LayoutParams(-1, -1));

        kalkPanel = postavPanelKalkulacky();
        kalkPanel.setVisibility(View.GONE);
        koren.addView(kalkPanel, new FrameLayout.LayoutParams(-1, -1));

        if (ulozeno != null && hra.restoreState(ulozeno) != null) {
            if (ulozeno.getBoolean("kalk")) otevriKalkulacku(null, null);
        } else if (server() != null) {
            hra.loadUrl(adresaServeru());
        } else {
            vyberServer(true);
        }
        kontrolaVerze(false);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        hra.saveState(out);
        out.putBoolean("kalk", kalkPanel.getVisibility() == View.VISIBLE);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    /** Okraje pod stavovou a navigační lištou a nad klávesnicí (Android 15+ kreslí přes celý displej). */
    private void prizpusobOkraje(View koren) {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            koren.setOnApplyWindowInsetsListener((v, in) -> {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
    }

    /** Velikost písma v %: co hráč zvolil v Nastavení, jinak (výchozí „Podle systému“) podle systémového písma telefonu. */
    private int pismo() {
        return nast.getInt(P_PISMO, Math.round(getResources().getConfiguration().fontScale * 100));
    }

    @Override
    public void onConfigurationChanged(Configuration nova) {
        super.onConfigurationChanged(nova);
        // systémové písmo se změnilo (manifest to řeší bez restartu): hráčova vlastní volba má přednost
        if (nast.contains(P_PISMO)) return;
        int z = Math.round(nova.fontScale * 100);
        hra.getSettings().setTextZoom(z);
        if (kalk != null) kalk.getSettings().setTextZoom(z);
    }

    private void nastavWebView(WebView w) {
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(false);   // odkazy „do nového okna“ se otevřou tady (a projdou kontrolou adres)
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(pismo());
        w.setBackgroundColor(Color.parseColor("#1b1b1b"));
    }

    // ---------------------------------------------------------------- hra

    private String server() { return nast.getString(P_SERVER, null); }

    private String adresaServeru() { return "gwg".equals(server()) ? GWG : PUB; }

    private static boolean jeHra(Uri u) {
        String h = u.getHost();
        String sch = u.getScheme();
        if (h == null || !("https".equals(sch) || "http".equals(sch))) return false;
        h = h.toLowerCase();
        return h.equals("webgame.cz") || h.endsWith(".webgame.cz");
    }

    /**
     * Mobilní vzhled (userscript), panel „Spočítat“ (rozšíření) a úpravy pro aplikaci se vloží do
     * stránek hry na začátku načítání — stejně jako by je tam vložil Violentmonkey a rozšíření.
     */
    private void vlozSkriptyDoHry() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            Toast.makeText(this, "Mobilní vzhled potřebuje novější Android System WebView — aktualizuj ho v Obchodě Play.", Toast.LENGTH_LONG).show();
            return;
        }
        String js = "(function () {\n"
            + "if (window.top !== window || !/(^|\\.)webgame\\.cz$/i.test(location.hostname) || !/^\\/wg\\//.test(location.pathname)) return;\n"
            + "window.WGM_APP = { kalkulacka: '" + WEB_KALK + "', nastaveni: '" + AKCE_NASTAVENI + "' };\n"
            + asset("hra/wg-mobil.user.js") + "\n;"
            // rozšíření: knihovny do vlastního objektu (ne do window stránky), úložiště v localStorage hry
            + "(function () {\n"
            + "var self = {}, module, exports, require, define, browser;\n"
            + "var chrome = { storage: { local: {\n"
            + "  get: function (k, cb) { var o = {}; try { var v = localStorage.getItem(k); if (v != null) o[k] = JSON.parse(v); } catch (e) {} cb(o); },\n"
            + "  set: function (o) { try { for (var k in o) localStorage.setItem(k, JSON.stringify(o[k])); } catch (e) {} }\n"
            + "} } };\n"
            + asset("hra/data.js") + "\n;" + asset("hra/model.js") + "\n;" + asset("hra/parser.js") + "\n;" + asset("hra/core.js") + "\n;"
            + "function spust() {\n" + asset("hra/content.js") + "\n}\n"
            + "if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', spust); else spust();\n"
            + "})();\n"
            + asset("hra/aplikace.js") + "\n"
            + "})();";
        Set<String> povolene = new HashSet<>();
        povolene.add("https://webgame.cz");
        povolene.add("https://*.webgame.cz");
        povolene.add("http://webgame.cz");
        povolene.add("http://*.webgame.cz");
        WebViewCompat.addDocumentStartJavaScript(hra, js, povolene);
    }

    private String asset(String cesta) {
        try (InputStream in = getAssets().open(cesta)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
            return out.toString("UTF-8");
        } catch (IOException e) {
            throw new IllegalStateException("Chybí soubor aplikace " + cesta, e);
        }
    }

    private class KlientHry extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return odkaz(r.getUrl());
        }
    }

    /** Kam vede odkaz ze stránky hry: hra zůstane tady, kalkulačka v aplikaci, zbytek do prohlížeče. */
    private boolean odkaz(Uri u) {
        String url = u.toString();
        if (url.startsWith(AKCE_NASTAVENI)) { nastaveni(); return true; }
        if (url.startsWith(WEB_KALK)) {
            String stranka = url.substring(WEB_KALK.length()).replaceFirst("[?#].*$", "");
            otevriKalkulacku(PRODUKCE.equals(stranka) ? PRODUKCE : null, u.getEncodedFragment());
            return true;
        }
        if (jeHra(u)) return false;
        venku(u);
        return true;
    }

    private void venku(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Odkaz nejde otevřít: " + u, Toast.LENGTH_SHORT).show();
        }
    }

    private class Chrome extends WebChromeClient {
        /** Potvrzení hry (Zaútočit vším, Odhlásit…) s titulkem „WebGame“ místo „The page at … says“. Zpět = zrušit. */
        @Override
        public boolean onJsConfirm(WebView v, String url, String zprava, JsResult vysledek) {
            dialog().setTitle("WebGame").setMessage(zprava)
                .setPositiveButton("OK", (d, i) -> vysledek.confirm())
                .setNegativeButton("Zrušit", (d, i) -> vysledek.cancel())
                .setOnCancelListener(d -> vysledek.cancel())
                .show();
            return true;
        }

        @Override
        public boolean onJsAlert(WebView v, String url, String zprava, JsResult vysledek) {
            dialog().setTitle("WebGame").setMessage(zprava)
                .setPositiveButton("OK", (d, i) -> vysledek.confirm())
                .setOnCancelListener(d -> vysledek.confirm())
                .show();
            return true;
        }

        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (cekaNaSoubor != null) cekaNaSoubor.onReceiveValue(null);
            cekaNaSoubor = cb;
            try {
                startActivityForResult(p.createIntent(), VYBER_SOUBORU);
            } catch (ActivityNotFoundException e) {
                cekaNaSoubor = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int kod, int vysledek, Intent data) {
        if (kod == VYBER_SOUBORU && cekaNaSoubor != null) {
            cekaNaSoubor.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(vysledek, data));
            cekaNaSoubor = null;
            return;
        }
        super.onActivityResult(kod, vysledek, data);
    }

    // ---------------------------------------------------------------- kalkulačka

    private LinearLayout postavPanelKalkulacky() {
        LinearLayout p = new LinearLayout(this);
        p.setOrientation(LinearLayout.VERTICAL);
        p.setBackgroundColor(Color.parseColor("#1b1b1b"));

        LinearLayout lista = new LinearLayout(this);
        lista.setOrientation(LinearLayout.HORIZONTAL);
        lista.setGravity(Gravity.CENTER_VERTICAL);
        lista.setBackgroundColor(Color.parseColor("#1b1b1b"));
        lista.setPadding(dp(4), 0, dp(4), 0);

        Button zpet = tlacitko("‹ Hra");
        zpet.setOnClickListener(v -> zavriKalkulacku());
        lista.addView(zpet);

        TextView titulek = new TextView(this);
        kalkTitulek = titulek;
        titulek.setText("Kalkulačka");
        titulek.setTextColor(Color.parseColor("#ff9933"));
        titulek.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        titulek.setGravity(Gravity.CENTER);
        lista.addView(titulek, new LinearLayout.LayoutParams(0, -2, 1));

        Button ozubene = tlacitko("⚙");
        ozubene.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        ozubene.setContentDescription("Nastavení");
        ozubene.setOnClickListener(v -> nastaveni());
        lista.addView(ozubene);

        p.addView(lista, new LinearLayout.LayoutParams(-1, dp(52)));
        View cara = new View(this);
        cara.setBackgroundColor(Color.parseColor("#3a3a3a"));
        p.addView(cara, new LinearLayout.LayoutParams(-1, 1));
        return p;
    }

    private Button tlacitko(String text) {
        Button b = new Button(this, null, 0, android.R.style.Widget_Material_Button_Borderless);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(Color.parseColor("#dddddd"));
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        b.setMinWidth(dp(56));
        return b;
    }

    private void vytvorKalkulacku() {
        if (kalk != null) return;
        assety = new WebViewAssetLoader.Builder()
            .setDomain(HOST_APP)
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        kalk = new WebView(this);
        nastavWebView(kalk);
        kalk.setWebChromeClient(new Chrome());
        kalk.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                // sestavení APK soubory *.gz v assetech rozbalí (ces.traineddata.gz → ces.traineddata);
                // OCR pozná nezabalená data podle hlavičky, stačí jí je dát pod původní adresou
                String cesta = u.getPath();
                if (cesta != null && cesta.endsWith(".traineddata.gz")) {
                    u = u.buildUpon().path(cesta.substring(0, cesta.length() - 3)).build();
                }
                return assety.shouldInterceptRequest(u);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST_APP.equals(u.getHost())) {
                    String cesta = u.getPath() == null ? "" : u.getPath();
                    if (cesta.startsWith("/assets/kalk/index.html") || cesta.startsWith("/assets/kalk/" + PRODUKCE)) {
                        kalkTitulek.setText(cesta.contains(PRODUKCE) ? "Produkce" : "Kalkulačka");
                        return false;
                    }
                    // ostatní stránky webu (záložka, rozšíření…) nejsou v aplikaci → web kalkulačky
                    venku(Uri.parse(WEB_KALK + cesta.replaceFirst("^/assets/kalk/", "")));
                    return true;
                }
                venku(u);
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                srovnejVariantu();
            }
        });
        kalkPanel.addView(kalk, new LinearLayout.LayoutParams(-1, 0, 1));
    }

    /**
     * Otevře vestavěnou kalkulačku (stranka null) nebo Produkci; fragment „wg=…“ (z panelu Spočítat nebo
     * z položky menu Produkce) do ní předá zprávu.
     */
    private void otevriKalkulacku(String stranka, String fragment) {
        vytvorKalkulacku();
        String cil = stranka == null ? KALK : KALK_KOREN + stranka;
        String ted = kalk.getUrl();
        boolean jinaStranka = ted == null || !ted.replaceFirst("[?#].*$", "").equals(cil);
        kalkTitulek.setText(stranka == null ? "Kalkulačka" : "Produkce");
        if (fragment != null && fragment.startsWith("wg=")) {
            // ?t= vynutí nové načtení stránky (samotná změna # by kalkulačka nezaznamenala)
            kalk.loadUrl(cil + "?t=" + System.currentTimeMillis() + "#" + fragment);
            kalkNacteno = true;
        } else if (!kalkNacteno || jinaStranka) {
            kalk.loadUrl(cil);
            kalkNacteno = true;
        } else {
            srovnejVariantu();
        }
        kalkPanel.setVisibility(View.VISIBLE);
    }

    private void zavriKalkulacku() { kalkPanel.setVisibility(View.GONE); }

    /** Po změně serveru přepne kalkulačku na PUB / GWG (klepnutím na její přepínač, stav si uloží sama). */
    private void srovnejVariantu() {
        String s = server();
        if (kalk == null || s == null || s.equals(nast.getString(P_KALK_VARIANTA, null))) return;
        kalk.evaluateJavascript("(function(){var b=document.querySelector('#varianta [data-v=\"" + s + "\"]');"
            + "if(!b)return 0;if(b.getAttribute('aria-checked')!=='true')b.click();return 1})()", r -> {
                if ("1".equals(r)) nast.edit().putString(P_KALK_VARIANTA, s).apply();
            });
    }

    // ---------------------------------------------------------------- zpět

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (kalkPanel.getVisibility() == View.VISIBLE) { zavriKalkulacku(); return; }
        // nejdřív zavřít menu nebo panel výsledku na stránce, pak zpět v historii
        hra.evaluateJavascript("(function(){var b=document.body;"
            + "if(b&&b.classList.contains('wgm-open')){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return 1}"
            + "var p=document.getElementById('wg-kalkulacka-panel');if(p&&!p.hidden){p.hidden=true;return 1}return 0})()", r -> {
                if ("1".equals(r)) return;
                if (hra.canGoBack()) hra.goBack();
                else finish();
            });
    }

    // ---------------------------------------------------------------- nastavení

    private AlertDialog.Builder dialog() {
        return new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert);
    }

    private void vyberServer(boolean prvni) {
        String[] volby = { "WebGame (PUB)", "Gold WebGame (GWG)" };
        int vybrano = "gwg".equals(server()) ? 1 : "pub".equals(server()) ? 0 : -1;
        AlertDialog.Builder d = dialog()
            .setTitle(prvni ? "Na kterém serveru hraješ? (jde změnit v Nastavení)" : "Server")
            .setSingleChoiceItems(volby, vybrano, (dlg, i) -> {
                dlg.dismiss();
                String s = i == 1 ? "gwg" : "pub";
                boolean zmena = !s.equals(server());
                nast.edit().putString(P_SERVER, s).apply();
                if (zmena || prvni) {
                    zavriKalkulacku();
                    hra.loadUrl(adresaServeru());
                }
            });
        // první spuštění: Zpět aplikaci zavře (bez serveru není co ukázat); jinak se vrátí do Nastavení
        if (prvni) d.setOnCancelListener(x -> finish());
        else d.setNegativeButton("Zpět", (x, i) -> nastaveni());
        AlertDialog okno = d.create();
        if (prvni) okno.setCanceledOnTouchOutside(false);
        okno.show();
    }

    /** Nastavení: nejdřív se zjistí, jaký vzhled hry je zapnutý (čte se jen localStorage stránky hry). */
    private void nastaveni() {
        hra.evaluateJavascript("(function(){try{return localStorage.getItem('wgm-rezim')==='klasik'?'klasik':'mobil'}catch(e){return 'mobil'}})()",
            r -> nastaveni(r != null && r.contains("klasik")));
    }

    private void nastaveni(boolean klasik) {
        String[] volby = {
            "Server: " + ("gwg".equals(server()) ? "Gold WebGame" : "WebGame"),
            "Velikost písma: " + (nast.contains(P_PISMO) ? pismo() + " %" : "podle systému (" + pismo() + " %)"),
            "Vzhled hry: " + (klasik ? "klasický" : "mobilní"),
            "Obnovit stránku hry",
            "Zkontrolovat novou verzi",
            "O aplikaci"
        };
        dialog().setTitle("Nastavení")
            .setItems(volby, (d, i) -> {
                switch (i) {
                    case 0: vyberServer(false); break;
                    case 1: vyberPismo(); break;
                    case 2: vyberVzhled(klasik); break;
                    case 3: zavriKalkulacku(); obnovStranku(); break;
                    case 4: kontrolaVerze(true); break;
                    default: oAplikaci();
                }
            })
            .setNegativeButton("Zavřít", null)
            .show();
    }

    private void vyberPismo() {
        final int[] hodnoty = { 0, 90, 100, 115, 130, 150 };   // 0 = podle systému (uložená volba se smaže)
        String[] volby = new String[hodnoty.length];
        int vybrano = -1;
        for (int i = 0; i < hodnoty.length; i++) {
            volby[i] = hodnoty[i] == 0 ? "Podle systému (" + Math.round(getResources().getConfiguration().fontScale * 100) + " %)" : hodnoty[i] + " %";
            if (nast.contains(P_PISMO) ? hodnoty[i] == nast.getInt(P_PISMO, 0) : hodnoty[i] == 0) vybrano = i;
        }
        dialog().setTitle("Velikost písma")
            .setSingleChoiceItems(volby, vybrano, (d, i) -> {
                d.dismiss();
                if (hodnoty[i] == 0) nast.edit().remove(P_PISMO).apply();
                else nast.edit().putInt(P_PISMO, hodnoty[i]).apply();
                int z = pismo();
                hra.getSettings().setTextZoom(z);
                if (kalk != null) kalk.getSettings().setTextZoom(z);
            })
            .setNegativeButton("Zpět", (d, i) -> nastaveni())
            .show();
    }

    /** Stejný přepínač jako „Klasický vzhled“ v menu hry (localStorage wgm-rezim na stránce hry). */
    private void vyberVzhled(boolean klasik) {
        dialog().setTitle("Vzhled hry")
            .setSingleChoiceItems(new String[] { "Mobilní (doporučeno)", "Klasický (jako na počítači)" }, klasik ? 1 : 0, (d, i) -> {
                d.dismiss();
                if ((i == 1) == klasik) return;   // už je zapnutý, nic se nemění
                zavriKalkulacku();
                String js = i == 0 ? "localStorage.removeItem('wgm-rezim')" : "localStorage.setItem('wgm-rezim','klasik')";
                hra.evaluateJavascript("try{" + js + "}catch(e){}", r -> obnovStranku());
            })
            .setNegativeButton("Zpět", (d, i) -> nastaveni())
            .show();
    }

    /**
     * Znovu zobrazí stránku hry, jen po klepnutí hráče v Nastavení. Načte její adresu jako běžné GET,
     * takže se nikdy znovu neodešle formulář (na rozdíl od reload()).
     */
    private void obnovStranku() {
        String u = hra.getUrl();
        hra.loadUrl(u != null && jeHra(Uri.parse(u)) ? u : adresaServeru());
    }

    private void oAplikaci() {
        dialog().setTitle("WG kalkulačka " + BuildConfig.VERSION_NAME)
            .setMessage("Hra s mobilním vzhledem a vestavěnou bojovou kalkulačkou.\n\n"
                + "Aplikace nic sama nedělá: nenačítá ani neobnovuje stránky hry, nic neodesílá a kliká jen tam, kam klepneš ty. "
                + "Kalkulačka počítá v telefonu, bez připojení. Přihlašuješ se přímo na stránce hry.\n\n"
                + "Jediné spojení mimo hru: jednou za den kontrola nové verze na webu kalkulačky.")
            .setPositiveButton("Web kalkulačky", (d, i) -> venku(Uri.parse(WEB_KALK)))
            .setNegativeButton("Zavřít", null)
            .show();
    }

    // ---------------------------------------------------------------- nová verze

    /** Kontrola verze na webu kalkulačky (ne na serveru hry): ručně, nebo sama jednou za den. */
    private void kontrolaVerze(boolean rucne) {
        long ted = System.currentTimeMillis();
        if (!rucne && ted - nast.getLong(P_KONTROLA, 0) < KONTROLA_PO) return;
        if (rucne) Toast.makeText(this, "Ověřuji…", Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            String verze = null, apk = null;
            int kod = 0;   // 0 = bez odpovědi (výpadek spojení)
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(VERZE_URL).openConnection();
                c.setConnectTimeout(8000);
                c.setReadTimeout(8000);
                c.setUseCaches(false);
                kod = c.getResponseCode();
                if (kod == 200) {
                    try (InputStream in = c.getInputStream()) {
                        ByteArrayOutputStream out = new ByteArrayOutputStream();
                        byte[] b = new byte[4096];
                        int n;
                        while ((n = in.read(b)) > 0) out.write(b, 0, n);
                        JSONObject o = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
                        verze = o.optString("verze", null);
                        apk = o.optString("apk", null);
                    }
                }
                c.disconnect();
            } catch (Exception e) {
                verze = null;
            }
            final String v = verze, odkaz = apk;
            final int http = kod;
            hlavni.post(() -> {
                // čas kontroly se uloží i po neúspěchu, ať se aplikace neptá při každém spuštění
                nast.edit().putLong(P_KONTROLA, ted).apply();
                if (v == null) {
                    if (!rucne) return;
                    String zprava = http == 0 ? "Nejde se připojit k webu kalkulačky."
                        : http == 404 ? "Na webu zatím nejsou informace o verzi. Máš " + BuildConfig.VERSION_NAME + "."
                        : "Novou verzi se nepodařilo ověřit (web odpověděl chybou " + http + ").";
                    Toast.makeText(this, zprava, Toast.LENGTH_LONG).show();
                    return;
                }
                if (novejsi(v, BuildConfig.VERSION_NAME)) {
                    Uri kam = Uri.parse(odkaz != null && !odkaz.isEmpty() ? odkaz : WEB_KALK + "aplikace.html");
                    if (isFinishing()) return;
                    dialog().setTitle("Nová verze " + v)
                        .setMessage("Je venku nová verze aplikace (máš " + BuildConfig.VERSION_NAME + "). Stáhni ji a nainstaluj přes tu stávající — přihlášení i nastavení zůstanou.")
                        .setPositiveButton("Stáhnout", (d, i) -> venku(kam))
                        .setNegativeButton("Později", null)
                        .show();
                } else if (rucne) {
                    Toast.makeText(this, "Máš nejnovější verzi " + BuildConfig.VERSION_NAME, Toast.LENGTH_SHORT).show();
                }
            });
        }).start();
    }

    /** Je verze a novější než b? („0.10.0“ > „0.9.3“) */
    static boolean novejsi(String a, String b) {
        String[] pa = a.split("\\."), pb = b.split("\\.");
        for (int i = 0; i < Math.max(pa.length, pb.length); i++) {
            int x = i < pa.length ? cislo(pa[i]) : 0, y = i < pb.length ? cislo(pb[i]) : 0;
            if (x != y) return x > y;
        }
        return false;
    }

    private static int cislo(String s) {
        try { return Integer.parseInt(s.replaceAll("\\D.*$", "")); } catch (NumberFormatException e) { return 0; }
    }

    private int dp(int x) { return Math.round(x * getResources().getDisplayMetrics().density); }
}
