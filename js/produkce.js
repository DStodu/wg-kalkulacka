/* WG produkce — kolik země vyrábí za kolo a kolik to dělá v penězích, po budovách.
 *
 * Vstup: zkopírovaná obrazovka Detaily (Ctrl+A, Ctrl+C) + ceny ze světového / domácího trhu.
 * Výpočet podle helpu (help.webgame.cz: zbozi.htm, budovy.htm, vlady.htm 5.3 a 5.6.1, techno.htm 7.1,
 * valky.htm 6.1.2 a 6.3.3, aliance.htm 10.4 a 10.5) a ověřený na obrazovkách hry:
 *   – efekt hospodářské technologie = max. bonus × (1 − e^(−0,40181 × body × násobek / km²))
 *     (stejná křivka jako Síla zbraní v bojové kalkulačce; sedí na Výzkum: 121 %, 101 %, 181 %, 104 %),
 *   – daně = obyvatelé × 0,0125 $ × Obchod × obch. zóny × (1 + vláda + pokroky + aliance) × spokojenost,
 *   – továrny / kasárny / laboratoře: (1 + vláda + generál + aliance) × technologie × (1 + zkušenosti/2),
 *     jak je rozepisuje obrazovka Továrny a Výzkum.
 * Co z Detailů nejde vyčíst (alianční bonusy za vlády, dotace, co vyrábí laboratoře a továrny),
 * se zadává ručně; daně, jídlo a energii lze dorovnat na hodnoty, které ukazuje hra. */
(function (root, factory) {
  const req = typeof require === 'function' && typeof module === 'object';
  const m = factory(req ? require('./data.js') : root.WGData, req ? require('./parser.js') : root.WGParser);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.WGProdukce = m;
})(typeof self !== 'undefined' ? self : this, function (D, P) {
  'use strict';

  /* ---------- konstanty z helpu ---------- */
  const OBYV_NA_KM2 = 350;
  const DAN_NA_OBYV = 0.0125;
  const LAB = 0.08, KASARNA = 0.3, FARMA = 2, VESNICE_JIDLO = 1.5, ELEKTRARNA = 2, TOVARNA = 1;
  const TECH_C = 0.40181;                       // křivka efektu technologií (viz WGData.SZ)
  const HUSTOTA = { a: 10.79, b: 1.805 };       // bonus k výrobě technologií = a·ln(1 + b·tech/km²) %
                                                // (5 bodů z techno.htm 7.1.4 + 2 z obrazovky Výzkum, odchylka ≤ 0,32 p. b.)

  /* hospodářské technologie: základní max. bonus v % a „dvojnásobný efekt bodu“ */
  const HOSP = {
    rychlost_stavby:      { max: 100, dvoj: true },
    obchod:               { max: 100 },
    hustota_zalidneni:    { max: 60 },
    zemedelstvi:          { max: 80, dvoj: true },
    automatizace_tovaren: { max: 60, dvoj: true },
    energetika:           { max: 80 },
  };
  const VOJ = ['sila_zbrani', 'cena_na_dom_trhu', 'vyvoj_raket', 'protiraketova_obrana', 'sila_rozvedky', 'vyzkum_vesmiru'];

  /* díly na jednotku (valky.htm 6.1.2); mech 21, Komunismus 25, Robokracie 19 */
  const JEDNOTKY = {
    tanky:    { nazev: 'Tanky', dily: 24 },
    stihacky: { nazev: 'Stíhačky', dily: 18 },
    bunkry:   { nazev: 'Bunkry', dily: 18 },
    mechove:  { nazev: 'Mechové', dily: 21 },
  };

  /* Vlády — jen to, co mění produkci (vlady.htm 5.3, GWG podle gwg.htm). Hodnoty v %.
   * maxHosp = změna max. efektu hospodářských technologií, bodHosp = o kolik % silnější je 1 bod. */
  const VLADY_PUB = {
    anarchie:         { vesniceJidlo: 20, tovarny: -25 },
    feudalismus:      { vesniceJidlo: 20, feud: [15, -5], bodHosp: 50, maxHosp: -10 },
    diktatura:        { kasarny: 10, tech: -20, bezDotace: ['penize', 'tech'] },
    fundamentalismus: { kasarny: 20, tech: -25, elektrarnaPausal: 0.8, maxHosp: -25 },
    komunismus:       { tovarny: 15, kasarny: 10, energie: 20, penize: -25, mech: 25 },
    technokracie:     { tech: 20, jidlo: -10, maxHosp: 15 },
    demokracie:       { maxHosp: 10 },
    republika:        { tovarny: 20, penize: 20 },
    utopie:           { tovarny: 25, kasarny: 25, energie: 25, jidlo: 25, tech: 25 },
    robokracie:       { tovarny: 35, energie: 20, tech: 20, jidlo: -30, obyv: -30, mech: 19, maxHosp: 10 },
  };
  const VLADY_GWG_ZMENY = {
    anarchie: { vesniceJidlo: 10 },
    feudalismus: { feud: [20, -20] },
    diktatura: { tech: -10 },
    komunismus: { kasarny: 20 },
    technokracie: { tech: 15 },
    republika: { penize: 30, tovarny: 10 },
    robokracie: { tovarny: 10 },
  };
  function vlada(varianta, klic) {
    const z = VLADY_PUB[klic] || {};
    return varianta === 'gwg' ? Object.assign({}, z, VLADY_GWG_ZMENY[klic] || {}) : z;
  }

  /* Pokroky, které mění produkci (techno.htm 7.2.3). Klíč = text, podle kterého se hledá v Detailech. */
  const POKROKY = [
    { key: 'teroristicka', nazev: 'Teroristická organizace', penize: -10 },
    { key: 'cenzura', nazev: 'Cenzura', penize: -20 },
    { key: 'mezinarodni', nazev: 'Mezinárodní spolupráce', penize: 5, tech: 5 },
    { key: 'nejvyssi', nazev: 'Nejvyšší budova světa', penize: 30 },
    { key: 'byvala_nejvyssi', nazev: 'Bývalá nejvyšší budova světa', penize: 10 },
    { key: 'tajemstvi', nazev: 'Tajemství mozku', tech: 10 },
    { key: 'mesicni', nazev: 'Měsíční základna', vesmir: 20 },
    { key: 'androidi', nazev: 'Androidi', maxVse: 10 },
    { key: 'gm_rostliny', nazev: 'Geneticky modifikované rostliny', maxZem: 100 },
    { key: 'nanotech', nazev: 'Nanotechnologie', maxAuto: 80 },
    { key: 'jaderne', nazev: 'Jaderné elektrárny', maxEnerg: 100 },
    { key: 'fuzni', nazev: 'Fúzní elektrárny', maxEnerg: 170 },
    { key: 'vojensky_stat', nazev: 'Vojenský stát', bodHosp: -25 },
    { key: 'kulturni', nazev: 'Kulturní centrum', bodHosp: 25 },
    { key: 'svata_valka', nazev: 'Svatá válka', vojaciNaKm2: 1 / 40 },
    { key: 'mechy', nazev: 'Produkce mechů' },
  ];
  /* Alianční pokroky: efekt × číslo v závorce (Detaily ukazují např. „(10)“). */
  const ALI_POKROKY = [
    { key: 'guerilla', nazev: 'Guerillové války', jen: 'komunismus', vojaci: 2, energie: -3 },
    { key: 'zbrojni', nazev: 'Automatizace zbrojního průmyslu', jednotky: 1, robokracie: 0.5 },
  ];

  /* Ceny pro ocenění (výchozí = stav trhu z 18. 12. 2026, přepíše se vloženým trhem). */
  const CENY = {
    svet: { jidlo: 20, energie: 17, vojaci: 127, tanky: 689, stihacky: 466, bunkry: 507, mechove: 347,
      rychlost_stavby: 366, obchod: 401, hustota_zalidneni: 376, zemedelstvi: 330, automatizace_tovaren: 369, energetika: 371,
      sila_zbrani: 384, cena_na_dom_trhu: 336, vyvoj_raket: 292, protiraketova_obrana: 415, sila_rozvedky: 392, vyzkum_vesmiru: 230 },
    dom: { jidlo: 15, energie: 13, vojaci: 96, tanky: 517, stihacky: 350, bunkry: 381, mechove: 261 },
  };
  const DAN_TRHU = 0.10;   // prodej na světovém trhu: „po zdanění“ = 90 %

  /* ---------- čtení Detailů ---------- */
  const cislo = s => P.parseNumber(String(s).replace(/(\d)\s*(\$|t|MWh|let)$/i, '$1'));
  const maCislici = t => /\d/.test(t);

  /* Hodnota k popisku: „Popisek hodnota“, „Popisek⇥hodnota“, nebo sloupec popisků a pod ním sloupec hodnot
   * (tak vypadá tabulka Detaily zkopírovaná z počítače). U sloupců se páruje od konce, protože nad popisky
   * bývají nadpisy (Obecné, Ekonomika…). */
  function hodnotaPopisku(text, popisky) {
    const tokeny = text.split(/\r?\n|\t/).map(t => t.trim()).filter(Boolean);
    const n = P.norm;
    const hledane = popisky.map(n);
    for (let i = 0; i < tokeny.length; i++) {
      const t = tokeny[i];
      const m = t.match(/^(.*?[^\d\s+−-])\s*:?\s+([-+−]?\d[\d\s  ]*(?:[.,]\d+)?)\s*(?:%|km2|\$|t|MWh)?$/);
      if (m && hledane.includes(n(m[1]))) return cislo(m[2]);
      if (!hledane.includes(n(t))) continue;
      if (i + 1 < tokeny.length && maCislici(tokeny[i + 1])) {
        // řádek „popisek / hodnota“ — ale jen když za ním nepokračují další popisky (to by byl sloupec)
        return cislo(tokeny[i + 1]);
      }
      let a = i, b = i;
      while (a > 0 && !maCislici(tokeny[a - 1])) a--;
      while (b + 1 < tokeny.length && !maCislici(tokeny[b + 1])) b++;
      let v = 0;
      while (b + 1 + v < tokeny.length && maCislici(tokeny[b + 1 + v])) v++;
      const k = (i - a) - ((b - a + 1) - v);
      if (k >= 0 && k < v) return cislo(tokeny[b + 1 + k]);
    }
    return null;
  }

  /* Ekonomické schopnosti generálů (E): bere se nejsilnější z každé (valky.htm 6.3.3). */
  function generalove(text) {
    const out = { farmar: 0, technolog: 0, zbrojar: 0 };
    const re = /(Farmář|Technolog|Zbrojař)\s*\(\s*\+?\s*(\d+(?:[.,]\d+)?)\s*%/g;
    let m;
    while ((m = re.exec(text))) {
      const k = P.norm(m[1]).replace(/\s/g, '');
      const v = cislo(m[2]);
      if (v > out[k]) out[k] = v;
    }
    return out;
  }

  function pokroky(text) {
    const radky = text.split(/\r?\n/);
    const out = {};
    for (const p of POKROKY) {
      const re = new RegExp('(^|[\\s\\t])' + p.nazev.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\((S|K|T|M|K-)\\)', 'i');
      const r = radky.find(l => re.test(l));
      if (!r) continue;
      if (p.key === 'nejvyssi' && /Bývalá\s+nejvyšší/i.test(r)) continue;
      out[p.key] = !/\t\s*(Nevynalezeno|Nesplněno)/i.test(r);
    }
    for (const p of ALI_POKROKY) {
      const re = new RegExp(p.nazev + '\\s*\\(A\\)[^\\n]*?\\((\\d+)\\)\\s*$', 'im');
      const m = text.match(re);
      if (m) out[p.key] = +m[1];
    }
    return out;
  }

  /** Detaily → vstup modelu. */
  function nactiDetaily(raw) {
    const text = String(raw || '').replace(/[  ]/g, ' ');
    const r = P.parseText(text);
    const p = r.pole;
    const budovy = {};
    for (const b of D.BUILDINGS) budovy[b.key] = p[b.key] != null ? p[b.key] : 0;
    const tech = {};
    for (const t of D.TECHS) {
      const k = t.key === 'sila_zbrani' ? 'sila_zbrani' : 'tech_' + t.key;
      tech[t.key] = p[k] != null ? p[k] : 0;
    }
    const hra = {
      obyvatel: hodnotaPopisku(text, ['Počet obyv.', 'Počet obyvatel']),
      dane: hodnotaPopisku(text, ['Výnos z daní']),
      jidlo: hodnotaPopisku(text, ['Prod. jídla']),
      energie: hodnotaPopisku(text, ['Prod. energie']),
    };
    const pk = pokroky(text);
    const chybi = [];
    if (!r.zrizeni) chybi.push('státní zřízení');
    if (p.rozloha == null) chybi.push('rozloha');
    if (p.laboratore == null) chybi.push('budovy');
    if (p.tech_obchod == null) chybi.push('technologie');
    if (hra.obyvatel == null) chybi.push('počet obyvatel');
    return {
      ok: !chybi.length,
      chybi,
      kontrola: r.kontrola,
      vstup: {
        zrizeni: r.zrizeni || 'demokracie',
        rozloha: p.rozloha || 0,
        spokojenost: p.spokojenost != null ? p.spokojenost : 100,
        zkusenosti: r.bonusy.efekt_zkusenosti || 0,
        obyvatel: hra.obyvatel,
        budovy, tech,
        generalove: generalove(text),
        pokroky: pk,
        mechy: !!pk.mechy,
      },
      hra,
    };
  }

  /* ---------- model ---------- */
  function soucetPokroku(v, pole) {
    let s = 0;
    for (const p of POKROKY) if (v.pokroky[p.key] && p[pole]) s += p[pole];
    return s;
  }

  /* Alianční bonusy (aliance.htm 10.4) — tak, jak je ukazuje Aliance → Přehled: už vynásobené koeficientem.
   * Názvy řádků hra u Technokracie a Feudalismu může psát různě, proto se páruje podle slov. */
  const ALI_BONUSY = [
    { key: 'dane', nazev: 'Peníze na 1 obyvatele', test: n => /obyvatel|dan/.test(n) },
    { key: 'maxHosp', nazev: 'Max. efekt hospodářských technologií', test: n => /hospodar/.test(n) && /max|efekt/.test(n) },
    { key: 'jidlo', nazev: 'Výroba jídla', test: n => /jidl/.test(n) },
    { key: 'energie', nazev: 'Výroba energie', test: n => /energi/.test(n) },
    { key: 'tech', nazev: 'Výroba technologií', test: n => /technologi/.test(n) && !/max|efekt/.test(n) },
    { key: 'jednotky', nazev: 'Výroba jednotek a vojáků', test: n => /(jednot|vojak)/.test(n) && /vyrob|produkc/.test(n) },
  ];

  /** Aliance → Přehled: tabulka „Alianční bonusy“ (Název bonusu ⇥ Efekt bonusu). */
  function nactiAlianci(raw) {
    const text = String(raw || '').replace(/[  ]/g, ' ');
    const zacatek = text.search(/Alianční\s+bonusy/i);
    const out = { nalezeno: zacatek >= 0, bonusy: {}, radky: [] };
    if (zacatek < 0) return out;
    for (const radek of text.slice(zacatek).split(/\r?\n/).slice(1)) {
      const m = radek.match(/^\s*(.*?[^\s\d+−-])\s*[\t:]?\s*([-+−]?\s*\d+(?:[.,]\d+)?)\s*%\s*$/);
      if (!m) { if (/^\s*(Nástěnka|Rychlo-Opustit|Aktuální války)/i.test(radek)) break; continue; }
      const nazev = m[1].trim(), hodnota = P.parseNumber(m[2].replace(/\s/g, ''));
      out.radky.push({ nazev, hodnota });
      const n = P.norm(nazev);
      for (const b of ALI_BONUSY) if (b.test(n)) out.bonusy[b.key] = (out.bonusy[b.key] || 0) + hodnota;
    }
    return out;
  }

  /** Efekty hospodářských technologií (násobky, 1 = 100 %). */
  function efektyTech(v) {
    const vl = vlada(v.varianta, v.zrizeni);
    const R = Math.max(1, v.rozloha);
    const maxNasobek = 1 + (soucetPokroku(v, 'maxVse') + (vl.maxHosp || 0) + (v.aliance.maxHosp || 0)) / 100;
    const bod = 1 + (soucetPokroku(v, 'bodHosp') + (vl.bodHosp || 0)) / 100;
    const out = {};
    for (const [k, t] of Object.entries(HOSP)) {
      let max = t.max;
      if (k === 'zemedelstvi' && v.pokroky.gm_rostliny) max = 100;
      if (k === 'automatizace_tovaren' && v.pokroky.nanotech) max = 80;
      if (k === 'energetika') max = v.pokroky.fuzni ? 170 : v.pokroky.jaderne ? 100 : 80;
      const hust = (v.tech[k] || 0) / R * (t.dvoj ? 2 : 1) * bod;
      out[k] = 1 + max * maxNasobek / 100 * (1 - Math.exp(-TECH_C * hust));
      out['max_' + k] = 1 + max * maxNasobek / 100;
    }
    return out;
  }

  function bonusHustoty(tech, R) { return HUSTOTA.a * Math.log(1 + HUSTOTA.b * tech / Math.max(1, R)) / 100; }

  /* Feudalismus: produkční budova do 20 % rozlohy +15 %, pak lineárně až −5 % při 100 % (GWG +20 → −20). */
  function feudBonus(vl, pocet, R) {
    if (!vl.feud || !pocet) return 0;
    const [hore, dole] = vl.feud;
    const podil = pocet / Math.max(1, R);
    return (podil <= 0.2 ? hore : hore + (dole - hore) * (podil - 0.2) / 0.8) / 100;
  }

  /**
   * Spočítá produkci po budovách.
   * v: { varianta, zrizeni, rozloha, spokojenost, zkusenosti (efekt v %), obyvatel, naplneni,
   *      budovy{}, tech{}, generalove{farmar,technolog,zbrojar}, pokroky{}, aliance{dane, jidlo,
   *      energie, tech, jednotky, maxHosp} v % jako na Aliance → Přehled, dotace{penize,jidlo,energie}, labTech, jednotka,
   *      kalibrace{dane,jidlo,energie} }
   */
  function spocitej(v) {
    v = Object.assign({ varianta: 'pub', aliance: {}, dotace: {}, generalove: {}, pokroky: {}, kalibrace: {} }, v);
    const vl = vlada(v.varianta, v.zrizeni);
    const b = v.budovy, R = Math.max(1, v.rozloha);
    const ef = efektyTech(v);
    const ali = Object.assign({ dane: 0, jidlo: 0, energie: 0, tech: 0, jednotky: 0 }, v.aliance);
    const gen = Object.assign({ farmar: 0, technolog: 0, zbrojar: 0 }, v.generalove);
    const zk = (v.zkusenosti || 0) / 2 / 100;
    const spok = (v.spokojenost != null ? v.spokojenost : 100) - 100;
    const muzeDotovat = co => !(vl.bezDotace || []).includes(co);
    const kal = k => (v.kalibrace[k] > 0 ? v.kalibrace[k] : 1);
    const ap = v.pokroky;
    const guer = ap.guerilla && v.zrizeni === 'komunismus' ? ap.guerilla : 0;
    const zbroj = ap.zbrojni ? ap.zbrojni * (v.zrizeni === 'robokracie' ? 0.5 : 1) : 0;

    // obyvatelé: 350/km², vesnice 2×, města 3×, × Hustota zalidnění (× Robokracie −30 %)
    const mista = R + (b.vesnice || 0) + 2 * (b.mesta || 0);
    const obyvMax = OBYV_NA_KM2 * mista * ef.hustota_zalidneni * (1 + (vl.obyv || 0) / 100);
    const naplneni = v.naplneni != null ? v.naplneni : 1;
    const obyv = obyvMax * naplneni;

    // daně
    const zony = 1 + 2 * (b.obchodni_zony || 0) / R;
    const zavorkaPenez = 1 + ((vl.penize || 0) + soucetPokroku(v, 'penize') + ali.dane) / 100;
    const dotPenez = v.dotace.penize && muzeDotovat('penize') ? 1.15 : 1;
    const spokPenez = 1 + 0.0075 * spok;
    const daneBezZon = obyv * DAN_NA_OBYV * ef.obchod * zavorkaPenez * spokPenez * dotPenez * kal('dane');
    const dane = daneBezZon * zony;

    // jídlo
    const dotJidla = v.dotace.jidlo ? 0.10 : 0;
    const zavJidla = 1 + ((vl.jidlo || 0) + ali.jidlo + gen.farmar) / 100 + dotJidla;
    const jidloFarmy = (b.farmy || 0) * FARMA * ef.zemedelstvi * (zavJidla + feudBonus(vl, b.farmy, R)) * kal('jidlo');
    const zemVesnice = 1 + (ef.zemedelstvi - 1) / 2;
    const jidloVesnice = (b.vesnice || 0) * VESNICE_JIDLO * zemVesnice * (zavJidla + (vl.vesniceJidlo || 0) / 100) * kal('jidlo');

    // energie
    const zavEnergie = 1 + ((vl.energie || 0) + ali.energie - 3 * guer) / 100 + (v.dotace.energie ? 0.10 : 0) + feudBonus(vl, b.elektrarny, R);
    const energie = ((b.elektrarny || 0) * ELEKTRARNA * ef.energetika * zavEnergie + (b.elektrarny || 0) * (vl.elektrarnaPausal || 0)) * kal('energie');

    // technologie z laboratoří
    const labTech = v.labTech || 'sila_zbrani';
    const vojenska = VOJ.includes(labTech);
    const sumHosp = Object.keys(HOSP).reduce((s, k) => s + (v.tech[k] || 0), 0);
    const sumVoj = VOJ.reduce((s, k) => s + (v.tech[k] || 0), 0);
    const zavTech = 1 + ((vl.tech || 0) + soucetPokroku(v, 'tech') + gen.technolog + ali.tech) / 100 + feudBonus(vl, b.laboratore, R);
    const technologie = (b.laboratore || 0) * LAB * zavTech * (1 + 0.005 * spok)
      * (1 + bonusHustoty(vojenska ? sumVoj : sumHosp, R)) * (1 + (vojenska ? zk : 0))
      * (labTech === 'vyzkum_vesmiru' && ap.mesicni ? 1.2 : 1);

    // továrny
    const jednotka = v.jednotka || (v.mechy ? 'mechove' : 'tanky');
    const mech = jednotka === 'mechove';
    const autoBonus = (ef.automatizace_tovaren - 1) * (mech ? 2 : 1);
    const zavTovaren = 1 + ((vl.tovarny || 0) + gen.zbrojar + ali.jednotky + zbroj) / 100 + feudBonus(vl, b.tovarny, R);
    const dily = (b.tovarny || 0) * TOVARNA * zavTovaren * (1 + autoBonus) * (1 + zk);
    const dilyNaKus = mech ? (vl.mech || JEDNOTKY.mechove.dily) : JEDNOTKY[jednotka].dily;
    const kusu = dily / dilyNaKus;

    // kasárny
    const zavKasaren = 1 + ((vl.kasarny || 0) + gen.zbrojar + ali.jednotky + zbroj + 2 * guer) / 100 + feudBonus(vl, b.kasarny, R);
    const vojaci = (b.kasarny || 0) * KASARNA * zavKasaren * (1 + zk);
    const vojaciSvata = ap.svata_valka ? R / 40 : 0;

    // ocenění
    const ceny = v.ceny || CENY.svet;
    const cena = k => (ceny[k] != null ? ceny[k] : CENY.svet[k] || 0) * (v.poZdaneni ? 1 - DAN_TRHU : 1);

    // daně po budovách podle počtu obyvatel; obchodní zóny navíc nesou svůj násobek
    const vahy = {};
    for (const x of D.BUILDINGS) vahy[x.key] = (b[x.key] || 0) * (x.key === 'vesnice' ? 2 : x.key === 'mesta' ? 3 : 1);
    const daneZa = k => daneBezZon * vahy[k] / mista;

    const radky = D.BUILDINGS.map(x => {
      const k = x.key, pocet = b[k] || 0;
      const r = { key: k, nazev: x.name, pocet, vyrobek: null, mnozstvi: 0, jednotka: '', hodnotaVyrobku: 0, dane: daneZa(k) };
      if (k === 'obchodni_zony') { r.dane += dane - daneBezZon; r.pozn = 'násobí daně celé země ×' + zony.toFixed(2).replace('.', ','); }
      if (k === 'vesnice') Object.assign(r, { vyrobek: 'jidlo', mnozstvi: jidloVesnice, jednotka: 't jídla' });
      if (k === 'farmy') Object.assign(r, { vyrobek: 'jidlo', mnozstvi: jidloFarmy, jednotka: 't jídla' });
      if (k === 'elektrarny') Object.assign(r, { vyrobek: 'energie', mnozstvi: energie, jednotka: 'MWh' });
      if (k === 'laboratore') Object.assign(r, { vyrobek: labTech, mnozstvi: technologie, jednotka: 'tech.' });
      if (k === 'tovarny') Object.assign(r, { vyrobek: jednotka, mnozstvi: kusu, jednotka: JEDNOTKY[jednotka].nazev.toLowerCase(), dily });
      if (k === 'kasarny') Object.assign(r, { vyrobek: 'vojaci', mnozstvi: vojaci, jednotka: 'vojáků' });
      if (r.vyrobek) r.hodnotaVyrobku = r.mnozstvi * cena(r.vyrobek);
      r.celkem = r.hodnotaVyrobku + r.dane;
      r.naBudovu = pocet ? r.celkem / pocet : 0;
      return r;
    });
    if (vojaciSvata) radky.push({ key: 'svata_valka', nazev: 'Svatá válka', pocet: 0, vyrobek: 'vojaci', mnozstvi: vojaciSvata,
      jednotka: 'vojáků', hodnotaVyrobku: vojaciSvata * cena('vojaci'), dane: 0, celkem: vojaciSvata * cena('vojaci'), naBudovu: 0 });

    const celkem = radky.reduce((s, r) => s + r.celkem, 0);
    return {
      radky, celkem,
      souhrn: { obyvatel: obyv, obyvMax, dane, jidlo: jidloFarmy + jidloVesnice, energie, technologie, dily, kusu, vojaci: vojaci + vojaciSvata },
      efekty: ef,
      bonusy: { zony, zavorkaPenez, spokPenez, zkusenosti: zk, hustotaHosp: bonusHustoty(sumHosp, R), hustotaVoj: bonusHustoty(sumVoj, R),
        tovarny: zavTovaren, kasarny: zavKasaren, technologie: zavTech, energie: zavEnergie, jidlo: zavJidla },
    };
  }

  /** Doplní vstup z Detailů o kalibraci: kolik obyvatel je z maxima a o kolik se výpočet liší od hry. */
  function kalibruj(v, hra) {
    const bez = spocitej(Object.assign({}, v, { naplneni: 1, kalibrace: {} }));
    const naplneni = hra.obyvatel && bez.souhrn.obyvMax ? hra.obyvatel / bez.souhrn.obyvMax : 1;
    const s = spocitej(Object.assign({}, v, { naplneni, kalibrace: {} }));
    const pomer = (hraH, model) => (hraH > 0 && model > 0 ? hraH / model : 1);
    return {
      naplneni,
      kalibrace: { dane: pomer(hra.dane, s.souhrn.dane), jidlo: pomer(hra.jidlo, s.souhrn.jidlo), energie: pomer(hra.energie, s.souhrn.energie) },
      vypocet: { dane: s.souhrn.dane, jidlo: s.souhrn.jidlo, energie: s.souhrn.energie },
    };
  }

  /* ---------- nejlepší rozložení budov ---------- */
  /* Prestiž (statistiky.htm 12.1): jednotky, technologie 1, 1000 $ = 2, 100 t jídla = 2, 100 MWh = 2. */
  const PRESTIZ = { vojaci: 1, tanky: 5, stihacky: 3.5, bunkry: 3.5, mechove: 2.7, tech: 1, dolar: 0.002, jidlo: 0.02, energie: 0.02 };
  /* Spotřeba energie budovami (zbozi.htm 3.4) a jídla obyvateli (3.3); elektrárny a území nespotřebují nic. */
  const SPOTREBA_ENERGIE = { mesta: 0.2, obchodni_zony: 0.2, laboratore: 0.2, tovarny: 0.2,
    vesnice: 0.1, farmy: 0.1, zabavni_strediska: 0.1, vojenske_zakladny: 0.1, kasarny: 0.1, stavebni_firmy: 0.1 };
  const JIDLO_NA_OBYV = 0.25 / 1000;
  const MENITELNE = ['vesnice', 'mesta', 'obchodni_zony', 'farmy', 'laboratore', 'tovarny', 'kasarny', 'elektrarny'];
  const CILE = {
    penize: 'Peníze za kolo',
    prestiz: 'Prestiž za kolo (vlastní výroba)',
    prestiz_trh: 'Prestiž za kolo (i nákupem na trhu)',
  };

  // nákup (chybějící energie a jídlo, jednotky za peníze) jde vždy přes světový trh: v.cenyNakup, jinak v.ceny
  const cenaNakup = (v, k) => { const c = (v.cenyNakup || v.ceny || CENY.svet)[k]; return c != null ? c : CENY.svet[k] || 0; };

  /** Jak dobrý je scénář pro daný cíl. Spotřebu energie budov a jídla obyvatel odečte (opt.spotreba). */
  function hodnotaScenare(v, s, cil, opt) {
    opt = opt || {};
    const b = v.budovy;
    const spotrE = opt.spotreba === false ? 0 : Object.keys(SPOTREBA_ENERGIE).reduce((a, k) => a + (b[k] || 0) * SPOTREBA_ENERGIE[k], 0);
    const spotrJ = opt.spotreba === false ? 0 : s.souhrn.obyvatel * JIDLO_NA_OBYV;
    const jidlo = s.souhrn.jidlo - spotrJ, energie = s.souhrn.energie - spotrE;
    const r = Object.fromEntries(s.radky.map(x => [x.key, x]));
    const jednotka = r.tovarny.vyrobek, labTech = r.laboratore.vyrobek;
    const prodej = k => cenaNakup(v, k) * (1 - DAN_TRHU);
    if (cil === 'penize') {
      const bezZbozi = s.celkem - r.vesnice.hodnotaVyrobku - r.farmy.hodnotaVyrobku - r.elektrarny.hodnotaVyrobku;
      const prodejniCena = k => { const c = (v.ceny || CENY.svet)[k]; return (c != null ? c : CENY.svet[k] || 0) * (v.poZdaneni ? 1 - DAN_TRHU : 1); };
      const zbozi = (x, k) => x * (x >= 0 ? prodejniCena(k) : cenaNakup(v, k));
      return bezZbozi + zbozi(jidlo, 'jidlo') + zbozi(energie, 'energie');
    }
    if (cil === 'prestiz') {
      return s.souhrn.kusu * PRESTIZ[jednotka] + s.souhrn.vojaci * PRESTIZ.vojaci + s.souhrn.technologie * PRESTIZ.tech
        + s.souhrn.dane * PRESTIZ.dolar + jidlo * PRESTIZ.jidlo + energie * PRESTIZ.energie;
    }
    // prestiž i nákupem: peníze a prodané zboží se promění v nejlevnější prestiž na světovém trhu
    const kurz = nejlepsiNakup(v).prestizNaDolar;
    const lepsi = (vlastni, dolary) => Math.max(vlastni, dolary * kurz);
    const zbozi = (x, k) => (x >= 0 ? x * lepsi(PRESTIZ[k], prodej(k)) : x * cenaNakup(v, k) * kurz);
    return s.souhrn.kusu * lepsi(PRESTIZ[jednotka], prodej(jednotka)) + s.souhrn.vojaci * lepsi(1, prodej('vojaci'))
      + s.souhrn.technologie * lepsi(1, prodej(labTech)) + s.souhrn.dane * kurz + zbozi(jidlo, 'jidlo') + zbozi(energie, 'energie');
  }

  /** Která jednotka dává na světovém trhu nejvíc prestiže za dolar. */
  function nejlepsiNakup(v) {
    let best = { jednotka: 'vojaci', prestizNaDolar: 0 };
    for (const k of ['vojaci', 'tanky', 'stihacky', 'bunkry', 'mechove']) {
      const c = cenaNakup(v, k);
      if (c > 0 && PRESTIZ[k] / c > best.prestizNaDolar) best = { jednotka: k, prestizNaDolar: PRESTIZ[k] / c, cena: c };
    }
    return best;
  }

  /**
   * Najde rozložení budov s nejlepší hodnotou cíle při stejné rozloze, technologiích a bonusech.
   * opt: { cil, vz, zs (% rozlohy, pevně), stavebni_firmy (počet, pevně), menit: [klíče budov],
   *        vybratVyrobu (zvolit i co vyrábí laboratoře a továrny), spotreba }
   * Vojenské základny a zábavní střediska výrobu nezvyšují (dávají sílu armády a spokojenost), proto se jim
   * nechává zadaný podíl rozlohy. Spokojenost zůstává, jak je zadaná.
   */
  function optimalizuj(v, opt) {
    opt = Object.assign({ cil: 'penize', menit: MENITELNE, vybratVyrobu: true, spotreba: true }, opt);
    const R = v.rozloha;
    const menit = MENITELNE.filter(k => opt.menit.includes(k));
    const pevne = Object.assign({}, v.budovy, {
      vojenske_zakladny: Math.round(R * (opt.vz != null ? opt.vz : 0) / 100),
      zabavni_strediska: Math.round(R * (opt.zs != null ? opt.zs : 0) / 100),
      stavebni_firmy: opt.stavebni_firmy != null ? opt.stavebni_firmy : v.budovy.stavebni_firmy || 0,
      nezastavene_uzemi: 0, ruiny: 0,
    });
    for (const k of menit) pevne[k] = 0;
    const volne = R - Object.values(pevne).reduce((a, x) => a + x, 0);
    if (volne < 0) return { chyba: `Pevně dané budovy zaberou víc než rozlohu (${-volne} km² navíc).` };
    if (!menit.length) return { chyba: 'Není vybraná žádná budova k rozdělení.' };

    // co vyrábět: na rozložení nezáleží (výroba je úměrná počtu budov), stačí vybrat jednou
    let labTech = v.labTech, jednotka = v.jednotka || (v.mechy ? 'mechove' : 'tanky');
    const zkus = (lt, j) => {
      const b = Object.assign({}, pevne);
      for (const k of menit) b[k] = Math.max(1, Math.floor(volne / menit.length));
      const vv = Object.assign({}, v, { budovy: b, labTech: lt, jednotka: j });
      return hodnotaScenare(vv, spocitej(vv), opt.cil, opt);
    };
    if (opt.vybratVyrobu) {
      const jednotky = Object.keys(JEDNOTKY).filter(j => j !== 'mechove' || v.mechy);
      jednotka = jednotky.reduce((a, j) => (zkus(labTech, j) > zkus(labTech, a) ? j : a), jednotky[0]);
      labTech = D.TECHS.map(t => t.key).reduce((a, t) => (zkus(t, jednotka) > zkus(a, jednotka) ? t : a), labTech || 'sila_zbrani');
    }
    const zaklad = Object.assign({}, v, { labTech, jednotka });
    const hodnota = b => { const vv = Object.assign({}, zaklad, { budovy: b }); return hodnotaScenare(vv, spocitej(vv), opt.cil, opt); };

    // lokální hledání: přesuny po krocích (od čtvrtiny volné plochy po 1 budovu), i do dvojice budov (města + zóny)
    function hledej(start) {
      const b = Object.assign({}, start);
      let nej = hodnota(b);
      let krok = 1;
      while (krok * 2 <= volne / 4) krok *= 2;
      for (; krok >= 1; krok = Math.floor(krok / 2)) {
        let zlepseno = true;
        while (zlepseno) {
          zlepseno = false;
          for (const i of menit) {
            for (let a = 0; a < menit.length; a++) {
              for (let c = a; c < menit.length; c++) {
                const j = menit[a], k = menit[c];
                if (j === i || k === i || b[i] < krok) continue;
                const pul = j === k ? krok : Math.floor(krok / 2);
                if (!pul) continue;
                b[i] -= j === k ? krok : 2 * pul; b[j] += pul; b[k] += j === k ? 0 : pul;
                const h = hodnota(b);
                if (h > nej + 1e-9) { nej = h; zlepseno = true; }
                else { b[i] += j === k ? krok : 2 * pul; b[j] -= pul; b[k] -= j === k ? 0 : pul; }
              }
            }
          }
        }
      }
      return { b, nej };
    }
    const starty = [];
    const soucasne = menit.reduce((a, k) => a + (v.budovy[k] || 0), 0);
    const rozdel = vahy => {
      const b = Object.assign({}, pevne);
      const sv = menit.reduce((a, k) => a + vahy(k), 0) || menit.length;
      let zbyva = volne;
      menit.forEach((k, i) => { const n = i === menit.length - 1 ? zbyva : Math.floor(volne * (vahy(k) || (sv === menit.length ? 1 : 0)) / sv); b[k] = n; zbyva -= n; });
      return b;
    };
    if (soucasne) starty.push(rozdel(k => v.budovy[k] || 0));
    starty.push(rozdel(() => 1));
    let vysledek = null;
    for (const st of starty) { const r = hledej(st); if (!vysledek || r.nej > vysledek.nej) vysledek = r; }

    const puvodni = hodnotaScenare(v, spocitej(v), opt.cil, opt);
    return { budovy: vysledek.b, labTech, jednotka, hodnota: vysledek.nej, puvodni, rozdil: vysledek.nej - puvodni, cil: opt.cil, volne };
  }

  /* ---------- ceny z vloženého trhu ---------- */
  const ZBOZI = [
    ['jidlo', ['Jídlo']], ['energie', ['Energie']], ['vojaci', ['Vojáci', 'Voják']], ['tanky', ['Tanky', 'Tank']],
    ['stihacky', ['Stíhačky', 'Stíhačka']], ['bunkry', ['Bunkry', 'Bunkr']], ['mechove', ['Mechové', 'Mech']],
    ...D.TECHS.map(t => [t.key, [t.name, ...(t.alias || [])]]),
  ];

  /** Světový trh (Nákup zboží / Nákup technologií): poslední číslo řádku = cena za kus.
   *  Domácí trh: čísla Máme, Na trhu, Máme na, Prod. cena, Nákupní, Tržní → bere se Prod. cena. */
  const JE_CENA = /^[-+−]?\d[\d\s]*(?:[.,]\d+)?\s*(?:\$|t|MWh|%)?\s*(?:\[\d+\s*%\])?$/;
  function nactiCeny(raw) {
    const text = String(raw || '').replace(/[  ]/g, ' ');
    const domaci = /Prod\.\s*cena/i.test(text);
    const tokeny = text.split(/\r?\n|\t/).map(t => t.trim()).filter(Boolean);
    const out = {};
    for (let i = 0; i < tokeny.length; i++) {
      const jmeno = tokeny[i].replace(/\s*\(\d+\/\d+\)\s*$/, '');
      const z = ZBOZI.find(([, n]) => n.some(x => P.norm(x) === P.norm(jmeno)));
      if (!z) continue;
      const cisla = [];
      for (let j = i + 1; j < tokeny.length && cisla.length < 8; j++) {
        if (!JE_CENA.test(tokeny[j]) && tokeny[j] !== '-') break;
        cisla.push(tokeny[j]);
      }
      if (!cisla.length) continue;
      const hodnota = domaci ? cisla[3] : cisla[cisla.length - 1];
      const c = hodnota && cislo(hodnota.replace(/\[.*?\]/, ''));
      if (c != null && c > 0) out[z[0]] = c;
    }
    return { domaci, ceny: out };
  }

  return { optimalizuj, hodnotaScenare, nejlepsiNakup, CILE, PRESTIZ, MENITELNE, spocitej, kalibruj, nactiDetaily, nactiCeny, nactiAlianci, ALI_BONUSY, efektyTech, bonusHustoty, hodnotaPopisku, vlada,
    HOSP, VOJ, JEDNOTKY, POKROKY, ALI_POKROKY, CENY, VLADY_PUB };
});
