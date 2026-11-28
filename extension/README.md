# WG bojová kalkulačka — rozšíření prohlížeče

Na stránce **Zpráva tajné služby** (infiltrace vlády) přidá vedle nadpisu tlačítko **Spočítat**.
Po kliknutí ukáže panel s útokem a obranou cílové země (normální i taktické), taktickými útoky,
rychlou volbou připravenosti a generálů a odkazem do celé kalkulačky.

- Počítá **jen po kliknutí**, čte jen text, který už je na stránce, a na server hry **nic neposílá**.
- PUB/GWG pozná podle adresy (`gold.webgame.cz` = GWG).
- Panel jde přetáhnout za lištu (poloha se pamatuje) a sbalit tlačítkem – nebo dvojklikem na lištu; sbalený ukazuje útok a obranu.
- Nastavení panelu (připravenost, spokojenost, generálové, pokroky, zkušenosti) si pamatuje zvlášť pro každou cílovou zemi.
- „Otevřít celou kalkulačku“ předá zprávu za `#` v adrese — ta se na server neposílá a kalkulačka ji po načtení z adresy smaže.

## Instalace (zatím ručně)

Model, data a parser jsou kopie z `js/` — po každé změně v `js/` spusť:

```
node extension/build.js
```

**Chrome / Edge:** `chrome://extensions` → zapnout *Režim pro vývojáře* → *Načíst nerozbalené* → vybrat složku `extension`.

**Firefox:** `about:debugging#/runtime/this-firefox` → *Načíst dočasný doplněk* → vybrat `extension/manifest.json`
(dočasný doplněk vydrží do restartu prohlížeče; natrvalo je potřeba podpis přes addons.mozilla.org).
Ve Firefoxu je potřeba rozšíření povolit přístup na webgame.cz (Spravovat rozšíření → Oprávnění).
