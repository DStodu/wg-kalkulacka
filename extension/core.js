/* WG bojová kalkulačka — rozšíření: logika bez UI (čtení stránky, vstup pro model, odkaz).
 * V prohlížeči jako window.WGExt (content script), v Node přes require (testy). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/parser.js'), require('../js/model.js'));
  else root.WGExt = factory(root.WGParser, root.WGModel);
})(typeof self !== 'undefined' ? self : this, function (P, M) {
  'use strict';

  const KALKULACKA = 'https://dstodu.github.io/wg-kalkulacka/';
  const ZK_DEFAULT = { min: 10, mid: 25, max: 40, src: 'odhad' };
  const PRIPRAVENOST = [100, 95, 91, 86, 77, 68];

  /* gold.webgame.cz = GWG, cokoli jiného na webgame.cz = PUB */
  const variantaZHostu = host => /^gold\./i.test(String(host || '')) ? 'gwg' : 'pub';

  function nastaveniVychozi() {
    return {
      pripravenost: 100, spok: '', zk: '', gold: true, pokroky: [],
      gen_utok: { s1: '', s2: '', uroven: 1 },
      gen_obrana: { s1: '', s2: '', uroven: 1 },
    };
  }

  /* Text zprávy ze stránky. Horní lišta hry ukazuje rozlohu a jednotky VLASTNÍ země („Rozloha: 8033 km2“)
   * a parser bere první výskyt pole — proto ne celé body, ale jen nejmenší tabulka s hlavičkou zprávy
   * a nejmenší tabulka s jednotkami (můžou být tatáž). Bez tabulek: nejmenší prvek, který obsahuje obojí. */
  const ZNACKA_HLAVICKA = /Typ zprávy/;
  // tabulka jednotek ze zprávy; samotní „Vojáci“ nestačí — horní lišta hry může ukazovat vlastní vojáky
  const ZNACKA_JEDNOTKY = { test: t => /Vojáci/.test(t) && /Bunkry/.test(t) && /Mechov/.test(t) };

  function nejmensi(prvky, re) {
    let best = null;
    for (const el of prvky) {
      const t = el.textContent || '';
      if (re.test(t) && (!best || t.length < best.textContent.length)) best = el;
    }
    return best;
  }
  function textZeStranky(doc) {
    const tabulky = [...doc.querySelectorAll('table')];
    const h = nejmensi(tabulky, ZNACKA_HLAVICKA);
    const j = nejmensi(tabulky, ZNACKA_JEDNOTKY);
    let casti;
    if (h && j) casti = h === j || h.contains(j) ? [h] : j.contains(h) ? [j] : [h, j];
    else {
      const vse = [...doc.body.querySelectorAll('*')].filter(el => !/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName));
      const oba = vse.filter(el => ZNACKA_HLAVICKA.test(el.textContent) && ZNACKA_JEDNOTKY.test(el.textContent));
      const el = oba.reduce((b, e) => (!b || e.textContent.length < b.textContent.length ? e : b), null);
      if (!el) return '';
      casti = [el];
    }
    return casti.map(el => el.innerText != null ? el.innerText : el.textContent).join('\n\n');
  }

  /* Je na stránce infiltrace vlády? (tlačítko se ukáže jen tam) */
  function jeZprava(doc) {
    const t = doc.body ? doc.body.textContent : '';
    return ZNACKA_HLAVICKA.test(t) && ZNACKA_JEDNOTKY.test(t);
  }

  const num = v => { if (v === '' || v == null) return null; const n = typeof v === 'number' ? v : P.parseNumber(String(v)); return n == null || isNaN(n) ? null : n; };

  /* Vstup pro model ze zprávy + nastavení panelu (stejně jako vstup() v js/app.js).
   * Spokojenost ze zprávy, pokud ji uživatel nepřepsal; alianční vlády jen v celé kalkulačce. */
  function vstupZeZpravy(res, varianta, nast) {
    const v = P.doVstupu(res);
    const n = Object.assign(nastaveniVychozi(), nast || {});
    const j = { vojaci: 0, tanky: 0, stihacky: 0, bunkry: 0, mechove: 0, agenti: 0 };
    for (const [k, x] of Object.entries(v.jednotky || {})) j[k] = num(x) || 0;
    const gen = g => ({ schopnosti: [g && g.s1, g && g.s2].filter(Boolean), uroven: num(g && g.uroven) || 0 });
    const zk = num(n.zk);
    const h = res.hlavicka || {};
    return {
      varianta, zrizeni: v.zrizeni || 'demokracie',
      rozloha: num(v.rozloha) || 0, spokojenost: num(n.spok) ?? num(v.spokojenost), pripravenost: num(n.pripravenost) ?? 100,
      agentKoef: 1,
      sila_zbrani: num(v.sila_zbrani) || 0, vojenske_zakladny: num(v.vojenske_zakladny) || 0, jednotky: j,
      zkusenosti: zk == null ? ZK_DEFAULT : { min: zk, mid: zk, max: zk, src: 'zadano' },
      sz_efekt: null,
      pokroky: Array.isArray(n.pokroky) ? n.pokroky : [],
      aliance: { clenu: 0, diktatura: false, robokracie: false, bez: !!h.bezAliance },
      gold: varianta === 'gwg' && n.gold !== false,
      gen_utok: gen(n.gen_utok), gen_obrana: gen(n.gen_obrana),
    };
  }

  /* Celé zpracování: text → parser → model */
  function spocitej(text, varianta, nast) {
    const res = P.parseText(text);
    if (!res.nalezeno) return { res, chyba: 'Na stránce jsem nenašel data infiltrace.' };
    const inp = vstupZeZpravy(res, varianta, nast);
    return { res, inp, r: M.vypocet(inp) };
  }

  /* Odkaz na celou kalkulačku: data za „#“ — prohlížeč je na server neposílá. */
  function b64url(s) {
    const bytes = new TextEncoder().encode(s);
    let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function odkaz(varianta, text, nast) {
    const n = Object.assign(nastaveniVychozi(), nast || {});
    const data = { v: 1, varianta, text, nast: { pripravenost: n.pripravenost, spok: n.spok, zk: n.zk, gold: n.gold, pokroky: n.pokroky, gen_utok: n.gen_utok, gen_obrana: n.gen_obrana } };
    return KALKULACKA + '#wg=' + b64url(JSON.stringify(data));
  }

  /* klíč uložených nastavení: varianta + číslo cílové země */
  const klic = (varianta, hlavicka) => `wgk:${varianta}:${hlavicka && hlavicka.cislo != null ? hlavicka.cislo : '?'}`;

  /* Aktualizace: rozšíření se instaluje ze zipu, sám se neaktualizuje. Panel jednou za den
   * (a jen po kliknutí na Spočítat) stáhne verze.json z webu kalkulačky — ne ze serveru hry. */
  const VERZE_URL = KALKULACKA + 'rozsireni/verze.json';
  const STAHNOUT_URL = KALKULACKA + 'rozsireni.html';
  const KONTROLA_PO = 24 * 3600 * 1000;
  /* je verze a novější než b? („0.10.0“ > „0.9.3“) */
  function novejsi(a, b) {
    const pa = String(a || '').split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b || '').split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
    }
    return false;
  }

  return { KALKULACKA, PRIPRAVENOST, ZK_DEFAULT, VERZE_URL, STAHNOUT_URL, KONTROLA_PO, variantaZHostu, nastaveniVychozi, textZeStranky, jeZprava, vstupZeZpravy, spocitej, odkaz, b64url, klic, novejsi };
});
