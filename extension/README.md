# WG bojová kalkulačka — rozšíření prohlížeče

Na stránce **Zpráva tajné služby** (infiltrace vlády) přidá vedle nadpisu tlačítko **Spočítat**.
Po kliknutí ukáže panel s útokem a obranou cílové země (normální i taktické), taktickými útoky,
rychlou volbou připravenosti a generálů a odkazem do celé kalkulačky.

- Počítá **jen po kliknutí**, čte jen text, který už je na stránce, a na server hry **nic neposílá**.
- PUB/GWG pozná podle adresy (`gold.webgame.cz` = GWG).
- Panel jde přetáhnout za lištu (poloha se pamatuje) a sbalit tlačítkem – nebo dvojklikem na lištu; sbalený ukazuje útok a obranu.
- Nastavení panelu (připravenost, spokojenost, generálové, pokroky, zkušenosti) si pamatuje zvlášť pro každou cílovou zemi.
- „Otevřít celou kalkulačku“ předá zprávu za `#` v adrese — ta se na server neposílá a kalkulačka ji po načtení z adresy smaže.

## Instalace

Návod a zip ke stažení: https://dstodu.github.io/wg-kalkulacka/rozsireni.html

**Chrome / Edge / Brave:** rozbalit zip → `chrome://extensions` → zapnout *Režim pro vývojáře* →
*Načíst rozbalené* → vybrat složku `wg-kalkulacka-rozsireni` (ta s `manifest.json`).
Aktualizace: nový zip rozbalit přes starou složku a u rozšíření kliknout na ↻ (panel na novou verzi upozorní).

**Firefox (na zkoušku):** `about:debugging#/runtime/this-firefox` → *Načíst dočasný doplněk* → vybrat `manifest.json`;
v `about:addons` povolit přístup na webgame.cz. Vydrží do restartu prohlížeče.

## Vývoj

Model, data a parser jsou kopie z `js/`. Po každé změně v `js/` nebo v rozšíření (a při nové verzi
zvýšit `version` v `manifest.json`) spusť:

```
node extension/build.js
```

Zkopíruje `lib/`, zabalí `rozsireni/wg-kalkulacka-rozsireni.zip` a zapíše `rozsireni/verze.json`.
