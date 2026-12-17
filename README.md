# WG bojová kalkulačka

Statická stránka bez backendu: vložíš infiltraci vlády cizí země (text nebo screenshot), doplníš, co infiltrace neukáže, a dostaneš útok a obranu v normální i taktické variantě s rozpadem výpočtu. Přepínač GWG / PUB. Nic se neodesílá, OCR běží lokálně ve WASM.

Spec: design doc „WG bojová kalkulačka“ (Claude Docs).

## Spuštění

Text vložený přes Ctrl+V funguje i po otevření `index.html` dvojklikem. OCR screenshotů potřebuje stránku přes http:

```
python -m http.server 8731
```

a pak <http://localhost:8731/>. Nasazeno na GitHub Pages: <https://dstodu.github.io/wg-kalkulacka/>.

## Testy

```
node tests/run.js
```

Testy (`tests/`, `testdata/`) nejsou v repozitáři — testovací data obsahují infiltrace a screenshoty cizích zemí. Reprodukují obrazovky Detaily, zlatý vzorek z design docu, taktické útoky a parser/OCR na vložených infiltracích.

## Model

```
základ        = Σ počet × síla jednotky            (Technokracie: postih jen na vojáky)
CB            = (1 + SZ + VZ) × (1 + zkušenosti) × (1 + spokojenost) × (1 + připravenost)
ADD           = zřízení + pokroky + Nacionalista/Vlastenec + gold + alianční bonus
normální      = základ × CB × (1 + ADD)
taktický útok = normální × (1 + Stratég útočného generála)
taktická obr. = normální × (1 + Ochránce) × (1 + Stratég obranného generála) × (1,1 Pohraniční stráž)
```

Efekt Síly zbraní = max. efekt × (1 − e^(−0,4018 × hustota)), hustota = Síla zbraní / km² (`js/data.js` → `SZ`). Na 6 vzorcích (hustota 1,9–4,2) sedí do 0,06 p. b.; mimo tento rozsah ukazuje appka širší rozsah a varování. Kalibrační režim sbírá další vzorky z obrazovky Válka → Bonusy.

## Soubory

- `index.html`, `css/style.css` — stránka
- `js/data.js` — tabulky (jednotky, zřízení, pokroky, generálové, základny, křivka SZ)
- `js/model.js` — výpočet
- `js/parser.js` — parser vloženého textu (infiltrace i Detaily)
- `js/ocr.js` — OCR screenshotu (Tesseract.js)
- `js/app.js`, `js/kalibrace.js` — UI
- `js/vzorky.js` — vestavěné kalibrační vzorky, generuje `node tools/vzorky.js`
- `vendor/tesseract/` — Tesseract.js 7.0.0, jádro (LSTM, WASM) a čeština `ces` (tessdata best_int), licence Apache 2.0
- `extension/`, `rozsireni.html` — rozšíření prohlížeče (panel „Spočítat“ na zprávě tajné služby)
- `zalozka.html`, `bookmarklet/` — záložka pro mobil
- `mobil/wg-mobil.user.js`, `mobil.html` — mobilní vzhled hry (userscript)
- `android/`, `aplikace.html`, `aplikace/` — aplikace pro Android (viz níže)

## Aplikace pro Android

`android/` je obal kolem hry (WebView): do stránek hry vkládá mobilní vzhled a panel „Spočítat“, kalkulačku má v sobě (offline, přes `WebViewAssetLoader`). Soubory webu se do aplikace kopírují při sestavení (`kopirujWeb` v `android/app/build.gradle`), v `android/` je jen kód aplikace. Aplikace sama nic nenačítá ani neobnovuje (pravidla hry), mimo hru jen jednou za den stáhne `aplikace/verze.json`.

```
node android/publikuj.js
```

sestaví podepsané APK do `aplikace/wg-kalkulacka.apk` a zapíše `aplikace/verze.json`. Podpisový klíč je v `android/podpis/` (mimo git) — **zálohuj ho**: bez něj nejde vydat aktualizaci, kterou by šlo nainstalovat přes starou verzi. Potřeba: JDK 17 a Android SDK (`ANDROID_HOME`).
