/* WG bojová kalkulačka — parser vloženého textu (infiltrace vlády, Detaily).
 *
 * Zkopírovaná tabulka z hry má sloupce za sebou: nejdřív všechny popisky sloupce, pak stejný
 * počet hodnot, sloupce oddělené tabulátorem. Parser proto prochází tokeny (řádky a buňky)
 * a páruje hodnoty s popisky ve frontě. Zvládne i formát „popisek hodnota“ na jednom řádku. */
(function (root, factory) {
  const data = (typeof require === 'function' && typeof module === 'object') ? require('./data.js') : root.WGData;
  const m = factory(data);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.WGParser = m;
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  function norm(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  /* Popisky: [klíč, typ, varianty textu]. typ: int | pct | area | text */
  const LABELS = [];
  const add = (key, typ, names, group) => LABELS.push({ key, typ, group, names: names.map(norm) });
  for (const u of D.UNITS) add(u.key, 'int', [u.name], 'jednotky');
  add('agenti', 'int', ['Agenti'], 'jednotky');
  add('spokojenost', 'pct', ['Spokojenost'], 'obecne');
  add('vlada', 'text', ['Vláda', 'Státní zřízení'], 'obecne');
  add('rozloha', 'area', ['Rozloha'], 'obecne');
  add('prestiz', 'int', ['Prestiž'], 'obecne');
  add('pripravenost', 'pct', ['Připravenost'], 'armada');
  add('zakladni_utok', 'int', ['Základní útok'], 'armada');
  add('zakladni_obrana', 'int', ['Základní obrana'], 'armada');
  add('body_zkusenosti', 'int', ['Bodů zkušeností'], 'armada');
  for (const b of D.BUILDINGS) add(b.key, 'int', [b.name, ...(b.alias || [])], 'budovy');
  for (const t of D.TECHS) add(t.key === 'sila_zbrani' ? 'sila_zbrani' : 'tech_' + t.key, 'int', [t.name, ...(t.alias || [])], 'technologie');

  const BY_NORM = new Map();
  for (const l of LABELS) for (const n of l.names) BY_NORM.set(n, l);

  /** Najde popisek (přesně, pak s tolerancí na překlep). Vrací {label, d} nebo null. */
  function matchLabelD(text) {
    const n = norm(text);
    if (!n || /^\d/.test(n) || /\d$/.test(n)) return null;
    if (BY_NORM.has(n)) return { label: BY_NORM.get(n), d: 0 };
    if (n.length < 5) return null;
    // tolerance: 5 znaků → 1 překlep, delší → 2, od 15 znaků 20 % (OCR malého písma)
    const tol = n.length < 6 ? 1 : Math.max(2, Math.floor(n.length * 0.2));
    let best = null, bestD = 99;
    for (const [k, l] of BY_NORM) {
      if (Math.abs(k.length - n.length) > tol) continue;
      const d = levenshtein(k, n);
      if (d < bestD) { bestD = d; best = l; }
    }
    return bestD <= tol ? { label: best, d: bestD / Math.max(1, n.length) } : null;
  }
  function matchLabel(text) {
    const m = matchLabelD(text);
    return m ? m.label : null;
  }

  /** Vládní zřízení z textu (fuzzy). */
  function matchZrizeni(text) {
    const n = norm(text);
    let best = null, bestD = 99;
    for (const [key, z] of Object.entries(D.ZRIZENI)) {
      const d = levenshtein(norm(z.name), n);
      if (d < bestD) { bestD = d; best = key; }
    }
    return bestD <= 3 ? best : null;
  }

  /** „307 114“, „102.31%“, „140,03 %“, „6364 km2“, „−2%“ → číslo. */
  function parseNumber(s) {
    if (s == null) return null;
    let t = String(s).replace(/[\s  ]/g, '').replace(/km.?$/i, '').replace(/%$/, '')
      .replace(/[−–]/g, '-').replace(',', '.');
    if (!/^[-+]?\d+(\.\d+)?$/.test(t)) return null;
    return parseFloat(t);
  }

  function looksLikeValue(tok, typ) {
    if (typ === 'text') return !!tok && !matchLabel(tok);
    return parseNumber(tok) != null;
  }

  const stripLinks = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

  /** Hlavička zprávy: cílová země, prestiž, typ, datum. */
  function parseHlavicka(text) {
    const out = {};
    const lines = text.split(/\r?\n/).map(l => l.trim());
    // Země(#číslo)[aliance]; bez aliance hra místo zkratky dá jméno do odkazu: [doctor Forss(#141)](…)
    // „#“ čte OCR často jako „£“ nebo „*“ …
    const reZeme = /([^\t\]\[]*?\S)\s*\(\s*[#£*]\s*(\d+)\)(?:\s*\[([^\]]*)\])?/;
    // … nebo „2“ (Knedlik(2108) = #108) — to jen se zkratkou aliance za tím, ať se za zemi nevezme
    // libovolné číslo v závorce
    const reOcr2 = /([^\t\]\[]*?\S)\s*\(\s*2(?=\d{2,}\))(\d+)\)\s*\[([^\]]*)\]/;
    const re = { exec: l => l.match(reZeme) || l.match(reOcr2) };
    // Cílová země je ve zprávě nad řádkem „infiltrovat …“, odesílatel pod ním. Když OCR
    // cílovou zemi nepřečte, nesmí se místo ní ukázat odesílatel.
    // „infiltrov“ stačí — výřez z OCR umí konec řádku useknout
    let typRadek = lines.findIndex(l => /infiltrov/i.test(l));
    if (typRadek < 0) typRadek = Infinity;
    for (let i = 0; i < lines.length; i++) {
      const m = re.exec(lines[i]);
      if (m && i > typRadek) break;
      // OCR řádek „Od …“ = odesílatel. Ve vloženém textu je za „Od“ tabulátor a na řádku je cíl
      // (sloupec popisků se při kopírování slepí s první hodnotou), proto jen mezera.
      if (m && /^\W*(od|0d) /i.test(lines[i])) break;
      if (m) {
        let name = m[1].replace(/^(Od|Pošta|Konflikty|Útok|Rozvědka|Rakety)(\s+(Pošta|Konflikty|Útok|Rozvědka|Rakety))*\s+/u, '').trim();
        name = name.replace(/^.*\b(Rakety|Rozvědka)\s+/u, '');
        // OCR: popisek „Země“ ze sloupce vlevo + ikony akcí přečtené jako krátké shluky znaků
        // („Země. A XY W S L doctor Forss“). Ikon je pět, víc nebrat, ať nezmizí kus jména.
        const ocrPopisek = name.match(/^\W*Zem[eě]\W*\s+(.*)$/iu);
        if (ocrPopisek) name = ocrPopisek[1].replace(/^(?:\S{1,2}\s+){1,5}(?=\S{3})/u, '');
        out.zeme = name; out.cislo = +m[2]; out.aliance = m[3] ?? '';
        if (m[3] == null) out.bezAliance = true;
        for (let k = i + 1; k < Math.min(lines.length, i + 4); k++) {
          if (/^\d[\d\s ]*$/.test(lines[k])) { out.prestiz = parseNumber(lines[k]); break; }
          const m2 = lines[k].match(/(?:^|\s)(\d{4,})\s*$/);   // OCR: „Typ zprávy 774404“
          if (m2) { out.prestiz = +m2[1]; break; }
        }
        break;
      }
    }
    const typ = text.match(/infiltrovat\s+[^\n\t]+/i);
    if (typ) out.typ = typ[0].trim();
    const dt = text.match(/\b(\d{1,2}\.\d{1,2}\.\s?\d{1,2}:\d{2})\b/);
    if (dt) out.datum = dt[1];
    return out;
  }

  /** Hlavní parser: vrátí {pole: {klíč: hodnota}, hlavicka, zrizeni, varovani, nalezeno}. */
  function parseText(raw) {
    let text = stripLinks(String(raw || ''));
    // zpráva zkopírovaná z mobilního vzhledu může začínat cizím textem stránky (suroviny hráče, menu):
    // čte se až od hlavičky zprávy („Země“ a „Prestiž“ pod sebou), ať se nevezme Rozloha hráče
    // (sloupcový tvar: Země, Prestiž pod sebou; řádkový tvar z mobilního seznamu: Země, jméno cíle, Prestiž, hodnota)
    const zacatek = text.search(/^[ \t]*Země[ \t]*\r?\n(?:[^\r\n]*\r?\n)?[ \t]*Prestiž[ \t]*(?:\r?\n|\t|$)/m);
    if (zacatek > 0) text = text.slice(zacatek);
    const tokens = text.split(/\r?\n|\t/).map(t => t.trim());
    const pole = {};
    const varovani = [];
    let queue = [];
    let lastWasLabel = false;

    const assign = (label, tok) => {
      const v = label.typ === 'text' ? tok : parseNumber(tok);
      if (v == null) { varovani.push(`Hodnota „${tok}“ u „${label.names[0]}“ není číslo.`); return; }
      if (!(label.key in pole)) pole[label.key] = v;
    };

    for (const tok of tokens) {
      if (!tok) continue;
      const lab = matchLabel(tok);
      if (lab) {
        if (!lastWasLabel && queue.length) {
          varovani.push(`Sloupec skončil dřív, než měl: chybí hodnoty pro ${queue.map(l => l.names[0]).join(', ')}.`);
          queue = [];
        }
        queue.push(lab);
        lastWasLabel = true;
        continue;
      }
      if (queue.length && looksLikeValue(tok, queue[0].typ)) {
        assign(queue.shift(), tok);
        lastWasLabel = false;
        continue;
      }
      // „Popisek hodnota“ na jednom řádku
      const m = tok.match(/^(.*?[^\d\s])\s+([-+−]?\d[\d\s  .,]*\s*(%|km2|km²)?)$/);
      if (m) {
        const l2 = matchLabel(m[1]);
        if (l2) { assign(l2, m[2]); lastWasLabel = false; continue; }
      }
      // „Vláda Technokracie“ / „Státní zřízení: Diktatura“
      const words = tok.split(/\s+/);
      let textHit = false;
      for (let n = 1; n < Math.min(4, words.length); n++) {
        const l3 = matchLabel(words.slice(0, n).join(' ').replace(/:$/, ''));
        if (l3 && l3.typ === 'text' && matchZrizeni(words.slice(n).join(' '))) {
          assign(l3, words.slice(n).join(' ')); textHit = true; break;
        }
      }
      if (textHit) { lastWasLabel = false; continue; }
      if (queue.length && !lastWasLabel) { queue = []; }
    }

    const zrizeni = pole.vlada ? matchZrizeni(pole.vlada) : null;
    if (pole.vlada && !zrizeni) varovani.push(`Neznámé zřízení „${pole.vlada}“.`);

    return {
      pole,
      zrizeni,
      hlavicka: parseHlavicka(text),
      kontrola: kontrolniSoucet(pole),
      bonusy: parseBonusy(text),
      varovani,
      nalezeno: Object.keys(pole).length,
    };
  }

  /** Součet budov se musí rovnat rozloze. */
  function kontrolniSoucet(pole) {
    const keys = D.BUILDINGS.map(b => b.key);
    const chybi = keys.filter(k => pole[k] == null);
    if (pole.rozloha == null || chybi.length === keys.length) return { ok: null, duvod: 'budovy nejsou ve vstupu' };
    if (chybi.length) return { ok: false, duvod: `chybí budovy: ${chybi.join(', ')}` };
    const soucet = keys.reduce((s, k) => s + pole[k], 0);
    return { ok: soucet === pole.rozloha, soucet, rozloha: pole.rozloha };
  }

  /* Obrazovka Detaily → Válka → Bonusy: efekty v %, jak je hra ukazuje (pro kalibraci). */
  function parseBonusy(raw) {
    const t = String(raw || '').replace(/[  ]/g, ' ').replace(/[−–]/g, '-');
    const num = s => parseNumber(s);
    const out = {};
    const g = (re, fn) => { const m = t.match(re); if (m) fn(m); };
    const P = '([-+]?\\d+(?:[.,]\\d+)?)\\s*%';
    g(new RegExp('P[řr]ipravenost\\s*\\(\\s*(\\d+(?:[.,]\\d+)?)\\s*%\\s*\\)\\s*' + P, 'i'), m => { out.pripravenost = num(m[1]); out.efekt_pripravenost = num(m[2]); });
    g(new RegExp('S[íi]la\\s+zbran[íi]\\s*\\(\\s*([\\d\\s]+)\\)\\s*' + P, 'i'), m => { out.sila_zbrani = num(m[1]); out.efekt_sz = num(m[2]); });
    g(new RegExp('Vojensk[ée]\\s+z[áa]kladny\\s*\\(\\s*([\\d\\s]+)\\)\\s*' + P, 'i'), m => { out.vojenske_zakladny = num(m[1]); out.efekt_vz = num(m[2]); });
    g(new RegExp('Zku[šs]enosti\\s*\\(\\s*([\\d\\s]+)\\)\\s*' + P, 'i'), m => { out.body_zkusenosti = num(m[1]); out.efekt_zkusenosti = num(m[2]); });
    g(new RegExp('Spokojenost\\s*\\(\\s*(\\d+(?:[.,]\\d+)?)\\s*%\\s*\\)\\s*' + P, 'i'), m => { out.spokojenost = num(m[1]); out.efekt_spokojenost = num(m[2]); });
    g(new RegExp('Celkov[ýy]\\s+bonus\\s*' + P, 'i'), m => { out.celkovy_bonus = num(m[1]); });
    g(new RegExp('ali\\.?\\s*bonus\\s*\\(\\s*[úu]t\\s*/\\s*obr\\s*\\)\\s*' + P + '\\s*/\\s*' + P, 'i'), m => { out.add_utok = num(m[1]); out.add_obrana = num(m[2]); });
    const re = new RegExp('Bonus\\s*%\\s*norm[áa]ln[íi]\\s*/\\s*taktick[ýy]\\s*' + P + '\\s*/\\s*' + P, 'gi');
    const bonusy = [...t.matchAll(re)];
    if (bonusy[0]) { out.utok_bonus_normalni = num(bonusy[0][1]); out.utok_bonus_takticky = num(bonusy[0][2]); }
    if (bonusy[1]) { out.obrana_bonus_normalni = num(bonusy[1][1]); out.obrana_bonus_takticky = num(bonusy[1][2]); }
    g(/[ÚU]tok\s+s\s+bonusy\s*([\d\s]+)/i, m => { out.utok_s_bonusy = num(m[1]); });
    g(/Obrana\s+s\s+bonusy\s*([\d\s]+)/i, m => { out.obrana_s_bonusy = num(m[1]); });
    return out;
  }

  /** Převod výsledku parseru na vstup modelu (jen bojová pole). */
  function doVstupu(res) {
    const p = res.pole;
    const v = {};
    if (res.zrizeni) v.zrizeni = res.zrizeni;
    for (const k of ['rozloha', 'spokojenost', 'sila_zbrani', 'vojenske_zakladny', 'pripravenost']) if (p[k] != null) v[k] = p[k];
    const j = {};
    for (const u of [...D.UNITS.map(u => u.key), 'agenti']) if (p[u] != null) j[u] = p[u];
    if (Object.keys(j).length) v.jednotky = j;
    return v;
  }

  return { norm, levenshtein, matchLabel, matchLabelD, matchZrizeni, parseNumber, parseText, parseHlavicka, parseBonusy, kontrolniSoucet, doVstupu, LABELS };
});
