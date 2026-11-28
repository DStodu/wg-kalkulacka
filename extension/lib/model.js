/* WG bojová kalkulačka — bojový model.
 *
 *   zakladni      = Σ počet × síla jednotky   (postih zřízení jen na vojáky)
 *   CB            = (1 + SZ + VZ) × (1 + zkušenosti) × (1 + spokojenost) × (1 + připravenost)
 *   ADD           = zřízení + pokroky + Nacionalista/Vlastenec + gold + alianční bonus   (sčítá se)
 *   normální      = základ × CB × (1 + ADD)
 *   taktický útok = normální útok × (1 + Stratég útočníka)
 *   taktická obr. = normální obrana × (1 + Ochránce) × (1 + Stratég obránce) × (1,1 Pohraniční stráž)
 *
 * Všechna procenta uvnitř modelu jsou v procentních bodech (31 = +31 %).
 * Nejisté veličiny jsou trojice {min, mid, max}; výsledek se počítá pro každý scénář zvlášť. */
(function (root, factory) {
  const data = (typeof require === 'function' && typeof module === 'object') ? require('./data.js') : root.WGData;
  const m = factory(data);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.WGModel = m;
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  const SCEN = ['min', 'mid', 'max'];

  /** Číslo nebo {min,mid,max} → {min,mid,max}. */
  function rng(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return { min: v, mid: v, max: v };
    const mid = v.mid != null ? v.mid : (v.min + v.max) / 2;
    return { min: v.min != null ? v.min : mid, mid, max: v.max != null ? v.max : mid, src: v.src };
  }

  function zrizeniFx(zrizeni, varianta) {
    const z = D.ZRIZENI[zrizeni];
    return (z && z[varianta]) || {};
  }

  function pokrokValue(p, field, varianta) {
    const v = p[field];
    if (v == null) return 0;
    return typeof v === 'object' ? (v[varianta] || 0) : v;
  }

  /** Pokroky, které daná země může mít (podle varianty a zřízení). */
  function dostupnePokroky(varianta, zrizeni) {
    return D.POKROKY.filter(p => (!p.varianta || p.varianta === varianta) && (!p.jen || p.jen.includes(zrizeni)));
  }

  function aktivniPokroky(input) {
    const ok = new Set(dostupnePokroky(input.varianta, input.zrizeni).map(p => p.key));
    return D.POKROKY.filter(p => (input.pokroky || []).includes(p.key) && ok.has(p.key));
  }

  /* ---------- 1. Základní síla ---------- */
  function zakladniSila(input) {
    const fx = zrizeniFx(input.zrizeni, input.varianta);
    const j = input.jednotky || {};
    const rows = D.UNITS.map(u => {
      const n = +j[u.key] || 0;
      const mult = (u.key === 'vojaci' && fx.vojaci) ? 1 + fx.vojaci : 1;
      return { key: u.key, name: u.name, pocet: n, utok: n * u.utok * mult, obrana: n * u.obrana * mult, postih: mult !== 1 ? fx.vojaci : 0 };
    });
    return {
      rows,
      utok: rows.reduce((s, r) => s + r.utok, 0),
      obrana: rows.reduce((s, r) => s + r.obrana, 0),
    };
  }

  /* ---------- 2. Složky celkového bonusu ---------- */
  function interp(table, x) {
    if (x <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) {
      const [x0, y0] = table[i - 1], [x1, y1] = table[i];
      if (x <= x1) return y0 + (x - x0) / (x1 - x0) * (y1 - y0);
    }
    return table[table.length - 1][1];
  }

  /** Efekt vojenských základen v %. */
  function vzEfekt(input) {
    const rozloha = +input.rozloha || 0;
    const zakl = +input.vojenske_zakladny || 0;
    const podil = rozloha > 0 ? zakl / rozloha * 100 : 0;
    const zaklad = interp(D.VZ_TABLE, podil);
    const fx = zrizeniFx(input.zrizeni, input.varianta);
    let bonus = fx.vz || 0;
    const slozky = [];
    if (fx.vz) slozky.push({ label: D.ZRIZENI[input.zrizeni].name, value: fx.vz });
    for (const p of aktivniPokroky(input)) {
      let v = pokrokValue(p, 'vz', input.varianta);
      if (p.vzZaClena) v += p.vzZaClena * (+((input.aliance || {}).clenu) || 0);
      if (v) { bonus += v; slozky.push({ label: p.name, value: v }); }
    }
    return { podil, zaklad, bonus, slozky, efekt: zaklad * (1 + bonus), mimoTabulku: podil > 25 };
  }

  /** Podíl max. efektu Síly zbraní při hustotě d (Síla zbraní / km²). */
  function hustotaKrivka(d) {
    return 1 - Math.exp(-D.SZ.c * Math.max(0, d));
  }

  /** Max. bonus Síly zbraní v % (např. 40 = max. efekt 140 %). */
  function szMaxBonus(input) {
    const fx = zrizeniFx(input.zrizeni, input.varianta);
    let sum = fx.szMax || 0;
    const slozky = [];
    if (fx.szMax) slozky.push({ label: D.ZRIZENI[input.zrizeni].name, value: fx.szMax, odhad: !!fx.szMaxOdhad });
    for (const p of aktivniPokroky(input)) {
      const v = pokrokValue(p, 'szMax', input.varianta);
      if (v) { sum += v; slozky.push({ label: p.name, value: v }); }
    }
    // bonusy max. efektu se sčítají (techno.htm 7.1.6)
    const a = input.aliance || {};
    if (a.robokracie && !a.bez) {
      const v = D.OSTATNI.aliancniRobokracieSzMax * aliancniKoeficient(input);
      if (v) { sum += v; slozky.push({ label: 'Robokracie v alianci', value: v, odhad: true }); }
    }
    const base = D.SZ.baseMax[input.varianta];
    return { base, sum, slozky, max: base * (1 + sum) };
  }

  /** Efekt Síly zbraní v % jako rozsah (odhad z křivky), nebo zadaný. */
  function szEfekt(input) {
    const rozloha = +input.rozloha || 0;
    const hustota = rozloha > 0 ? (+input.sila_zbrani || 0) / rozloha : 0;
    const mx = szMaxBonus(input);
    const g = hustotaKrivka(hustota);
    const mid = mx.max * g;
    const mimoRozsah = hustota > 0 && (hustota < D.SZ.overeno.od || hustota > D.SZ.overeno.do);
    const u = mimoRozsah ? D.SZ.nejistota.mimo : D.SZ.nejistota.uvnitr;
    const odhad = { min: Math.max(0, mid - u), mid, max: Math.min(mx.max, mid + u), src: 'odhad' };
    const zadano = rng(input.sz_efekt);
    return {
      hustota, maxBonus: mx, podil: g, odhad,
      efekt: zadano ? Object.assign(zadano, { src: 'zadano' }) : odhad,
      malaZeme: rozloha > 0 && rozloha < D.SZ.malaZeme, mimoRozsah,
    };
  }

  function spokEfekt(input) {
    if (input.spokojenost == null || input.spokojenost === '') return { efekt: 0, rate: 0, neznama: true };
    const fx = zrizeniFx(input.zrizeni, input.varianta);
    const rate = fx.spok || D.OSTATNI.spokRateDefault;
    const e = (+input.spokojenost - 100) * rate;
    return { efekt: Math.max(D.OSTATNI.spokMin, Math.min(D.OSTATNI.spokMax, e)), rate };
  }

  function priprEfekt(input) {
    const p = input.pripravenost == null || input.pripravenost === '' ? 100 : +input.pripravenost;
    return { pripravenost: p, efekt: Math.max(D.OSTATNI.priprMin, Math.min(0, p - 100)) };
  }

  /** CB z efektů v % (čísla). Vrací násobitel (2.0 = +100 %). */
  function cbZEfektu(sz, vz, zk, spok, pripr) {
    return (1 + sz / 100 + vz / 100) * (1 + zk / 100) * (1 + (spok || 0) / 100) * (1 + (pripr || 0) / 100);
  }

  /* ---------- 3. ADD ---------- */
  function aliancniKoeficient(input) {
    const a = input.aliance || {};
    const n = Math.max(0, Math.floor(+a.clenu || 0));
    const maxN = D.VARIANTY[input.varianta].maxClenu;
    const nn = Math.min(n, maxN);
    // PUB: floor(členů / 2) (ověřeno na 4 obrazovkách Detaily, 10 členů → 5 %).
    // GWG: počet členů, ale až od 2 zemí (uživatel + screenshot aliance: 7 členů → +7 %).
    if (input.varianta === 'gwg') return nn >= 2 ? nn : 0;
    return Math.floor(nn / 2);
  }

  function addBonusy(input) {
    const fx = zrizeniFx(input.zrizeni, input.varianta);
    const ut = [], ob = [];
    const push = (arr, label, value, extra) => { if (value) arr.push(Object.assign({ label, value }, extra || {})); };
    const zn = (D.ZRIZENI[input.zrizeni] || {}).name || input.zrizeni;
    push(ut, zn, fx.addUtok);
    push(ob, zn, fx.addObrana);
    for (const p of aktivniPokroky(input)) {
      push(ut, p.name, p.utok);
      push(ob, p.name, p.obrana);
    }
    const gu = input.gen_utok || {}, go = input.gen_obrana || {};
    for (const s of (gu.schopnosti || [])) {
      const g = D.GENERALOVE[s];
      if (g && g.kam === 'add' && g.typ.includes('U')) push(ut, `${g.name} L${gu.uroven}`, g.zaUroven[input.varianta] * (+gu.uroven || 0));
    }
    for (const s of (go.schopnosti || [])) {
      const g = D.GENERALOVE[s];
      if (g && g.kam === 'add' && g.typ.includes('O')) push(ob, `${g.name} L${go.uroven}`, g.zaUroven[input.varianta] * (+go.uroven || 0));
    }
    if (input.gold) push(ob, 'Gold', D.OSTATNI.gold.obrana);
    const a = input.aliance || {};
    if (a.diktatura) {
      const k = aliancniKoeficient(input);
      push(ut, `Aliance: Diktatura ×${k}`, D.OSTATNI.aliancniDiktatura * k);
      push(ob, `Aliance: Diktatura ×${k}`, D.OSTATNI.aliancniDiktatura * k);
    }
    if (a.bez) {
      const nad = D.VARIANTY[input.varianta].bezAlianceNad;
      if ((+input.rozloha || 0) > nad) {
        push(ut, 'Bez aliance', D.OSTATNI.bezAliance, { odhad: true });
        push(ob, 'Bez aliance', D.OSTATNI.bezAliance, { odhad: true });
      }
    }
    const sum = arr => arr.reduce((s, x) => s + x.value, 0);
    return { utok: { items: ut, total: sum(ut) }, obrana: { items: ob, total: sum(ob) } };
  }

  /* ---------- 4. Taktické násobiče ---------- */
  function taktika(input) {
    const ut = [], ob = [];
    const gu = input.gen_utok || {}, go = input.gen_obrana || {};
    for (const s of (gu.schopnosti || [])) {
      const g = D.GENERALOVE[s];
      if (s === 'strateg') ut.push({ label: `Stratég L${gu.uroven}`, value: g.zaUroven[input.varianta] * (+gu.uroven || 0) });
    }
    for (const s of (go.schopnosti || [])) {
      const g = D.GENERALOVE[s];
      if (s === 'ochrance_naroda' || s === 'strateg') ob.push({ label: `${g.name} L${go.uroven}`, value: g.zaUroven[input.varianta] * (+go.uroven || 0) });
    }
    for (const p of aktivniPokroky(input)) {
      if (p.taktObrana) ob.push({ label: p.name, value: p.taktObrana * 100 });
    }
    const mult = arr => arr.reduce((m, x) => m * (1 + x.value / 100), 1);
    return { utok: { items: ut, mult: mult(ut) }, obrana: { items: ob, mult: mult(ob) } };
  }

  /* ---------- Situační bonusy a varování ---------- */
  function situacni(input) {
    const out = [];
    const z = D.ZRIZENI[input.zrizeni];
    for (const s of ((z && z.situacni) || [])) if (!s.jen || s.jen === input.varianta) out.push({ zdroj: z.name, text: s.text, takt: !!s.takt });
    const gu = input.gen_utok || {};
    for (const s of (gu.schopnosti || [])) {
      const g = D.GENERALOVE[s];
      if (g && g.kam === 'situacni') {
        const v = g.zaUroven[input.varianta] * (+gu.uroven || 0);
        out.push({ zdroj: `${g.name} L${gu.uroven}`, text: `×${(1 + v / 100).toFixed(2).replace('.', ',')} ${g.text}` });
      }
    }
    for (const p of aktivniPokroky(input)) if (p.situacni) out.push({ zdroj: p.name, text: p.situacni });
    return out;
  }

  function varovani(input, base, gen) {
    const w = [];
    const j = input.jednotky || {};
    const stih = (+j.stihacky || 0) * 6;
    if (base.utok > 0 && stih / base.utok > 0.25) w.push(`Stíhačky nesou ${Math.round(stih / base.utok * 100)} % útoku, ale do obrany nedávají nic.`);
    const go = input.gen_obrana || {}, gu = input.gen_utok || {};
    if (!(go.schopnosti || []).includes('vlastenec')) w.push('Obranný generál nemá Vlastence — normální obrana je bez generálského bonusu.');
    for (const s of (go.schopnosti || [])) {
      const g = D.GENERALOVE[s];
      if (g && g.typ === 'U') w.push(`${g.name} na obranném generálovi nic nedělá (je jen útočný).`);
    }
    for (const s of (gu.schopnosti || [])) {
      const g = D.GENERALOVE[s];
      if (g && g.typ === 'O') w.push(`${g.name} na útočném generálovi nic nedělá (je jen obranný).`);
    }
    if (input.zrizeni === 'robokracie') {
      for (const s of [...(gu.schopnosti || []), ...(go.schopnosti || [])]) {
        if (['ochrance_naroda', 'nacionalista', 'osvoboditel'].includes(s)) w.push(`Robokracie nemůže mít generála ${D.GENERALOVE[s].name}.`);
      }
    }
    const maxL = D.VARIANTY[input.varianta].maxUrovenGenerala;
    for (const g of [gu, go]) if ((+g.uroven || 0) > maxL) w.push(`Úroveň generála ${g.uroven} je nad maximem ${maxL} v ${D.VARIANTY[input.varianta].name}.`);
    if (input.zrizeni === 'anarchie') w.push(D.ZRIZENI.anarchie.pozn);
    if (gen.vz.mimoTabulku) w.push(`Základny zabírají ${gen.vz.podil.toFixed(1).replace('.', ',')} % plochy — nad 25 % help tabulku nemá, efekt je odhad.`);
    if (gen.sz.mimoRozsah && gen.sz.efekt.src === 'odhad') w.push(`Hustota Síly zbraní ${gen.sz.hustota.toFixed(1).replace('.', ',')}/km² je mimo ověřený rozsah 1,8–4,3 — odhad SZ je méně přesný (±${D.SZ.nejistota.mimo} p. b.).`);
    if (gen.sz.malaZeme) w.push('Země pod 1000 km² má podle helpu slabší efekt technologií — odhad Síly zbraní bude nadsazený.');
    const zr = D.ZRIZENI[input.zrizeni];
    if (zr && !zr[input.varianta]) w.push(`${zr.name} v ${D.VARIANTY[input.varianta].name} neexistuje.`);
    return w;
  }

  /* ---------- Celý výpočet ---------- */
  function vypocet(input) {
    const base = zakladniSila(input);
    const sz = szEfekt(input);
    const vz = vzEfekt(input);
    const zk = rng(input.zkusenosti) || { min: 0, mid: 0, max: 0, src: 'chybi' };
    const spok = spokEfekt(input);
    const pr = priprEfekt(input);
    const add = addBonusy(input);
    const takt = taktika(input);

    const cb = {}, vysledek = { utok_normalni: {}, utok_takticky: {}, obrana_normalni: {}, obrana_takticka: {} };
    for (const s of SCEN) {
      const c = cbZEfektu(sz.efekt[s], vz.efekt, zk[s], spok.efekt, pr.efekt);
      cb[s] = c;
      const un = base.utok * c * (1 + add.utok.total / 100);
      const on = base.obrana * c * (1 + add.obrana.total / 100);
      vysledek.utok_normalni[s] = un;
      vysledek.utok_takticky[s] = un * takt.utok.mult;
      vysledek.obrana_normalni[s] = on;
      vysledek.obrana_takticka[s] = on * takt.obrana.mult;
    }
    const bonusPct = {
      utok_normalni: (cb.mid * (1 + add.utok.total / 100) - 1) * 100,
      utok_takticky: (cb.mid * (1 + add.utok.total / 100) * takt.utok.mult - 1) * 100,
      obrana_normalni: (cb.mid * (1 + add.obrana.total / 100) - 1) * 100,
      obrana_takticka: (cb.mid * (1 + add.obrana.total / 100) * takt.obrana.mult - 1) * 100,
    };
    const gen = { sz, vz };
    return {
      base, sz, vz, zk, spok, pr, cb, add, takt, vysledek, bonusPct,
      situacni: situacni(input),
      varovani: varovani(input, base, gen),
      taktickeUtoky: taktickeUtoky(input, cb, add, takt),
    };
  }

  /* Taktické útoky podle helpu (valky.htm 6.2.1–6.2.4, PUB i GWG stejně):
   *  - každý útok jeden typ jednotky proti jednomu, všechny jednotky 1/1, spojenci nepomáhají;
   *  - výjimky: bunkry brání proti bombardování a náletu ½, vojáci proti partyzánům ⅔;
   *  - síla = počet × celkový bonus × takt. generál (bu/bo), k tomu zřízení a pokroky níž.
   * Neověřeno na datech, jen orientačně. Hra má i „minimální obranu“ (hodnotu help neuvádí). */
  function taktickeUtoky(input, cb, add, takt) {
    const j = input.jednotky || {};
    const n = k => +j[k] || 0;
    const bu = cb.mid * (1 + add.utok.total / 100) * takt.utok.mult;
    const bo = cb.mid * (1 + add.obrana.total / 100) * takt.obrana.mult;
    const fx = zrizeniFx(input.zrizeni, input.varianta);
    const zt = fx.takt || {};
    const zname = (D.ZRIZENI[input.zrizeni] || {}).name || '';
    // součet „takt“ efektů pokroků
    const pt = {};
    const ptZdroj = {};
    for (const p of aktivniPokroky(input)) for (const [k, v] of Object.entries(p.takt || {})) {
      pt[k] = k === 'bunkryLet' ? (pt[k] || 1) * v : (pt[k] || 0) + v;
      (ptZdroj[k] = ptZdroj[k] || []).push(p.name);
    }
    const m = (klic) => {
      let x = 1; const txt = [];
      if (zt[klic]) { x *= 1 + zt[klic]; txt.push(`${zname} ${zt[klic] > 0 ? '+' : '−'}${Math.round(Math.abs(zt[klic]) * 100)} %`); }
      if (pt[klic]) { x *= 1 + pt[klic]; txt.push(`${ptZdroj[klic].join(', ')} +${Math.round(pt[klic] * 100)} %`); }
      return { x, txt };
    };
    // postih vojáků zřízení platí i v taktických útocích, v útoku i obraně (potvrdil uživatel:
    // Technokracie GWG brání proti partyzánům ⅔ × 0,9, se Senzory ⅔ × 0,9 × 1,5; PUB totéž s 0,8)
    const voj = 1 + (fx.vojaci || 0);
    const vojTxt = fx.vojaci ? `${zname}: vojáci ${Math.round(fx.vojaci * 100)} %` : '';
    const agentKoef = input.agentKoef == null || input.agentKoef === '' ? 1 : +input.agentKoef;
    const bunkrKoef = 0.5 * (pt.bunkryLet || 1);

    const partyzO = m('partyzObrana');
    const tyl = m('tyl');
    const bomb = m('bomb');
    const nalet = m('nalet');
    const noc = m('noc');
    const pozn = (...a) => a.filter(Boolean).join(' · ');
    return [
      { key: 'partyzani', name: 'Partyzánský útok', jednotky: `vojáci vs ⅔ vojáků + agenti (1 agent = ${agentKoef} voj.)`,
        utok: n('vojaci') * voj * bu,
        obrana: (n('vojaci') * voj * 2 / 3 + n('agenti') * agentKoef) * bo * partyzO.x,
        pozn: pozn(vojTxt, ...partyzO.txt.map(t => t + ' obrana'), n('agenti') ? '' : 'agenti nezadáni'),
        pripr: 'připravenost obránce −5 % (min. 77 %)' },
      { key: 'tyl', name: 'Útok na týl', jednotky: 'tanky vs tanky',
        utok: n('tanky') * bu * tyl.x, obrana: n('tanky') * bo * tyl.x,
        pozn: pozn(...tyl.txt), pripr: 'připravenost obránce −9 % (min. 68 %)' },
      { key: 'bunkry', name: 'Vniknutí do bunkrů', jednotky: 'vojáci vs vojáci',
        utok: n('vojaci') * voj * bu, obrana: n('vojaci') * voj * bo, pozn: vojTxt },
      { key: 'bomb', name: 'Bombardování měst', jednotky: `stíhačky vs stíhačky + ${bunkrKoef === 1 ? '' : '½ '}bunkry`,
        utok: n('stihacky') * bu * bomb.x, obrana: (n('stihacky') + n('bunkry') * bunkrKoef) * bo * bomb.x,
        pozn: pozn(...bomb.txt, pt.bunkryLet ? 'Protiletecká obrana: bunkry ×2' : '') },
      { key: 'nalet', name: 'Taktický nálet', jednotky: `stíhačky vs stíhačky + ${bunkrKoef === 1 ? '' : '½ '}bunkry`,
        utok: n('stihacky') * bu * nalet.x, obrana: (n('stihacky') + n('bunkry') * bunkrKoef) * bo * nalet.x,
        pozn: pozn(...nalet.txt, pt.bunkryLet ? 'Protiletecká obrana: bunkry ×2' : '') },
      { key: 'noc', name: 'Noční tažení', jednotky: 'mechové vs mechové',
        utok: n('mechove') * bu * noc.x, obrana: n('mechove') * bo * noc.x, pozn: pozn(...noc.txt) },
    ];
  }

  return {
    SCEN, rng, interp, dostupnePokroky, aktivniPokroky,
    zakladniSila, vzEfekt, szEfekt, szMaxBonus, hustotaKrivka, spokEfekt, priprEfekt, cbZEfektu,
    aliancniKoeficient, addBonusy, taktika, situacni, vypocet,
  };
});
