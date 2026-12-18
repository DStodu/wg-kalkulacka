/* WG produkce — stránka: vložení Detailů, přehled po budovách, simulace a ceny. */
(function () {
  'use strict';
  const D = window.WGData, Pr = window.WGProdukce;
  const $ = s => document.querySelector(s);
  const KLIC = 'wg-produkce';
  const fmt = (x, d = 0) => (x == null || !isFinite(x) ? '–' : x.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const fmtR = (x, d = 0) => (Math.abs(x) < 0.5 * Math.pow(10, -d) ? '0' : (x > 0 ? '+' : '−') + fmt(Math.abs(x), d));
  const el = (tag, attrs, ...deti) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
    }
    for (const d of deti) if (d != null) e.append(d);
    return e;
  };

  const VYCHOZI = {
    varianta: 'pub', detaily: '', zaklad: null, hra: null, sim: null, vsechny: false,
    aliance: '',
    opt: { cil: 'penize', vz: null, zs: null, sf: null, menit: null, vybratVyrobu: true, spotreba: true },
    nast: { aliance: {}, aliZdroj: '', dotace: {}, labTech: 'sila_zbrani', jednotka: null, oceneni: 'svet', dorovnat: true,
      ceny: { svet: Object.assign({}, Pr.CENY.svet), dom: Object.assign({}, Pr.CENY.dom) } },
  };
  let S;
  try { S = Object.assign(structuredClone(VYCHOZI), JSON.parse(localStorage.getItem(KLIC) || '{}')); } catch (e) { S = structuredClone(VYCHOZI); }
  const uloz = () => { try { localStorage.setItem(KLIC, JSON.stringify(S)); } catch (e) { /* plné úložiště */ } };

  const PRAZDNA_ZEME = () => ({
    zrizeni: 'demokracie', rozloha: 0, spokojenost: 100, zkusenosti: 0, obyvatel: null,
    budovy: Object.fromEntries(D.BUILDINGS.map(b => [b.key, 0])), tech: Object.fromEntries(D.TECHS.map(t => [t.key, 0])),
    generalove: { farmar: 0, technolog: 0, zbrojar: 0 }, pokroky: {}, mechy: false,
  });
  if (!S.sim) S.sim = S.zaklad ? structuredClone(S.zaklad) : PRAZDNA_ZEME();

  /* ---------- formulář simulace ---------- */
  const NAZEV_TECH = Object.fromEntries(D.TECHS.map(t => [t.key, t.name]));
  function cisloPole(id, popis, min) {
    return el('div', { class: 'field' }, el('label', { for: id, text: popis }), el('input', { type: 'number', id, min: min == null ? '0' : min, step: '1' }));
  }
  function postavFormular() {
    const bud = $('#sim-budovy');
    for (const b of D.BUILDINGS) bud.append(cisloPole('b-' + b.key, b.name));
    for (const k of Object.keys(Pr.HOSP)) $('#sim-hosp').append(cisloPole('t-' + k, NAZEV_TECH[k]));
    for (const k of Pr.VOJ) $('#sim-voj').append(cisloPole('t-' + k, NAZEV_TECH[k]));
    const zr = $('#sim-zrizeni');
    for (const [k, z] of Object.entries(D.ZRIZENI)) zr.append(el('option', { value: k, text: z.name }));
    const lab = $('#sim-lab');
    for (const t of D.TECHS) lab.append(el('option', { value: t.key, text: t.name }));
    const jed = $('#sim-jednotka');
    for (const [k, j] of Object.entries(Pr.JEDNOTKY)) jed.append(el('option', { value: k, text: j.nazev }));
    const pk = $('#sim-pokroky');
    for (const p of Pr.POKROKY) {
      if (p.key === 'mechy') continue;
      const ucinek = [p.penize && `${p.penize > 0 ? '+' : ''}${p.penize} % peněz`, p.tech && `+${p.tech} % technologií`, p.vesmir && `+${p.vesmir} % Výzkum vesmíru`,
        p.maxVse && `+${p.maxVse} % max. efekt technologií`, p.maxZem && 'max. Zemědělství 200 %', p.maxAuto && 'max. Automatizace 180 %',
        p.maxEnerg && `max. Energetika ${100 + p.maxEnerg} %`, p.bodHosp && `${p.bodHosp > 0 ? '+' : ''}${p.bodHosp} % efekt bodu hosp. technologií`,
        p.vojaciNaKm2 && '+1 voják za 40 km²'].filter(Boolean).join(', ');
      pk.append(el('label', { class: 'check' }, el('input', { type: 'checkbox', id: 'p-' + p.key }), p.nazev + ' ', el('small', { text: ucinek })));
    }
    for (const b of Pr.ALI_BONUSY) {
      $('#sim-aliance').append(el('div', { class: 'field' }, el('label', { for: 'ali-' + b.key, text: b.nazev }), el('input', { type: 'number', id: 'ali-' + b.key, step: '1' })));
    }
    const ap = $('#sim-alipokroky');
    for (const p of Pr.ALI_POKROKY) ap.append(cisloPole('ap-' + p.key, p.nazev + ' (členů)'));
    for (const [k, n] of Object.entries(Pr.CILE)) $('#opt-cil').append(el('option', { value: k, text: n }));
    const NAZEV_BUD = Object.fromEntries(D.BUILDINGS.map(b => [b.key, b.name]));
    for (const k of Pr.MENITELNE) $('#opt-menit').append(el('label', { class: 'check' }, el('input', { type: 'checkbox', id: 'opt-m-' + k }), NAZEV_BUD[k]));
    const ceny = $('#ceny');
    const ZB = [['jidlo', 'Jídlo (t)'], ['energie', 'Energie (MWh)'], ['vojaci', 'Vojáci'], ['tanky', 'Tanky'], ['stihacky', 'Stíhačky'], ['bunkry', 'Bunkry'], ['mechove', 'Mechové']];
    for (const [k, n] of [...ZB, ...D.TECHS.map(t => [t.key, t.name])]) {
      ceny.append(el('div', { class: 'field' }, el('label', { for: 'c-' + k, text: n }), el('input', { type: 'number', id: 'c-' + k, min: '0', step: '1' })));
    }
  }

  const val = id => { const x = $('#' + id); return x ? x.value : null; };
  const num = (id, d = 0) => { const v = parseFloat(String(val(id)).replace(',', '.')); return isFinite(v) ? v : d; };
  const chk = id => !!($('#' + id) && $('#' + id).checked);

  function vyplnFormular() {
    const z = S.sim, n = S.nast;
    for (const b of D.BUILDINGS) $('#b-' + b.key).value = z.budovy[b.key] || 0;
    for (const t of D.TECHS) $('#t-' + t.key).value = z.tech[t.key] || 0;
    $('#sim-zrizeni').value = z.zrizeni;
    $('#sim-spokojenost').value = z.spokojenost;
    $('#sim-zkusenosti').value = z.zkusenosti;
    $('#sim-lab').value = n.labTech;
    $('#sim-jednotka').value = n.jednotka || (z.mechy ? 'mechove' : 'tanky');
    for (const g of ['farmar', 'technolog', 'zbrojar']) $('#gen-' + g).value = z.generalove[g] || 0;
    for (const b of Pr.ALI_BONUSY) $('#ali-' + b.key).value = n.aliance[b.key] || 0;
    $('#ali-zdroj').textContent = n.aliZdroj || 'Vlož Aliance → Přehled nahoře, nebo doplň ručně.';
    for (const p of Pr.POKROKY) if ($('#p-' + p.key)) $('#p-' + p.key).checked = !!z.pokroky[p.key];
    for (const p of Pr.ALI_POKROKY) $('#ap-' + p.key).value = z.pokroky[p.key] || 0;
    for (const d of ['penize', 'jidlo', 'energie']) $('#dot-' + d).checked = !!n.dotace[d];
    $('#dorovnat').checked = n.dorovnat !== false;
    $('#vse-budovy').checked = !!S.vsechny;
    vyplnOpt();
    vyplnCeny();
    oznacZmeny();
  }

  /* ---------- nejlepší rozložení ---------- */
  function vyplnOpt() {
    const o = S.opt, z = S.sim, R = z.rozloha || 1;
    $('#opt-cil').value = o.cil;
    // na 3 desetinná místa, ať z podílu vyjde přesně dnešní počet budov
    $('#opt-vz').value = o.vz != null ? o.vz : Math.round((z.budovy.vojenske_zakladny || 0) / R * 100000) / 1000;
    $('#opt-zs').value = o.zs != null ? o.zs : Math.round((z.budovy.zabavni_strediska || 0) / R * 100000) / 1000;
    ukazPocty();
    $('#opt-sf').value = o.sf != null ? o.sf : z.budovy.stavebni_firmy || 0;
    for (const k of Pr.MENITELNE) $('#opt-m-' + k).checked = !o.menit || o.menit.includes(k);
    $('#opt-vyroba').checked = o.vybratVyrobu !== false;
    $('#opt-spotreba').checked = o.spotreba !== false;
  }
  function ukazPocty() {
    const R = S.sim.rozloha || 0;
    $('#opt-pocty').textContent = `= ${fmt(Math.round(R * num('opt-vz') / 100))} základen a ${fmt(Math.round(R * num('opt-zs') / 100))} středisek z ${fmt(R)} km²`;
  }
  function nactiOpt() {
    S.opt = {
      cil: val('opt-cil'), vz: num('opt-vz'), zs: num('opt-zs'), sf: Math.max(0, Math.round(num('opt-sf'))),
      menit: Pr.MENITELNE.filter(k => chk('opt-m-' + k)), vybratVyrobu: chk('opt-vyroba'), spotreba: chk('opt-spotreba'),
    };
    ukazPocty();
  }
  function vstupSimulace() {
    let kal = { naplneni: 1, kalibrace: {} };
    if (S.hra && S.zaklad) kal = Pr.kalibruj(vstup(S.zaklad), S.hra);
    return vstup(S.sim, { naplneni: kal.naplneni, kalibrace: S.nast.dorovnat ? kal.kalibrace : {} });
  }
  let navrh = null;
  function najdiNejlepsi() {
    nactiFormular(); nactiOpt(); uloz();
    const out = $('#opt-vysledek');
    out.replaceChildren(el('p', { class: 'hint', text: 'Počítám…' }));
    setTimeout(() => {
      const v = vstupSimulace();
      const o = S.opt;
      const r = Pr.optimalizuj(v, { cil: o.cil, vz: o.vz, zs: o.zs, stavebni_firmy: o.sf, menit: o.menit, vybratVyrobu: o.vybratVyrobu, spotreba: o.spotreba });
      out.replaceChildren();
      if (r.chyba) { out.append(el('p', { class: 'status' }, el('span', { class: 'bad', text: r.chyba }))); navrh = null; return; }
      navrh = r;
      const prestiz = o.cil !== 'penize';
      const jedn = prestiz ? ' prestiže' : ' $';
      const NAZEV_BUD = Object.fromEntries(D.BUILDINGS.map(b => [b.key, b.name]));
      out.append(el('div', { class: 'souhrn' },
        el('div', { class: 'tile' }, el('small', { text: Pr.CILE[o.cil] + ' teď' }), el('div', { class: 'big', text: fmt(r.puvodni) }), el('small', { text: jedn.trim() })),
        el('div', { class: 'tile' }, el('small', { text: 'Nejlepší rozložení' }), el('div', { class: 'big', text: fmt(r.hodnota) }),
          el('span', { class: 'rozdil ' + (r.rozdil > 0 ? 'plus' : 'minus'), text: `${fmtR(r.rozdil)}${jedn} (${fmtR(r.puvodni ? r.rozdil / Math.abs(r.puvodni) * 100 : 0, 1)} %)` }))));
      const tb = el('tbody');
      for (const b of D.BUILDINGS) {
        const ted = S.sim.budovy[b.key] || 0, nove = r.budovy[b.key] || 0;
        if (!ted && !nove) continue;
        tb.append(el('tr', null, el('td', { text: NAZEV_BUD[b.key] }), el('td', { class: 'r', text: fmt(ted) }), el('td', { class: 'r', text: fmt(nove) }),
          el('td', { class: 'r' }, nove === ted ? el('span', { class: 'muted', text: '–' }) : el('span', { class: 'rozdil ' + (nove > ted ? 'plus' : 'minus'), text: fmtR(nove - ted) }))));
      }
      out.append(el('table', { class: 'br' }, el('thead', null, el('tr', null, el('th', { text: 'Budova' }), el('th', { class: 'r', text: 'Teď' }), el('th', { class: 'r', text: 'Návrh' }), el('th', { class: 'r', text: 'Rozdíl' }))), tb));
      const vyroba = [];
      if (r.budovy.tovarny) vyroba.push('továrny: ' + Pr.JEDNOTKY[r.jednotka].nazev.toLowerCase());
      if (r.budovy.laboratore) vyroba.push('laboratoře: ' + NAZEV_TECH[r.labTech]);
      if (vyroba.length) out.append(el('p', { class: 'hint', text: 'Výroba: ' + vyroba.join(', ') + '.' }));
      if (o.cil === 'prestiz_trh') {
        const nk = Pr.nejlepsiNakup(v);
        out.append(el('p', { class: 'hint', text: `Peníze se přepočítávají nákupem: ${Pr.JEDNOTKY[nk.jednotka] ? Pr.JEDNOTKY[nk.jednotka].nazev : 'Vojáci'} za ${fmt(nk.cena)} $ (${fmt(1000 * nk.prestizNaDolar, 1)} prestiže za 1 000 $). Prodej na světovém trhu je po zdanění 10 %.` }));
      }
      out.append(el('p', { class: 'hint', text: 'Počítá s tím, že trh vše vyrobené odebere a chybějící energii a jídlo prodá za zadané ceny. Přestavba stojí peníze a kola, ty tu započtené nejsou.' }));
      out.append(el('div', { class: 'row gap' }, el('button', { type: 'button', class: 'btn', id: 'btn-opt-pouzit', text: 'Použít v simulaci' })));
      $('#btn-opt-pouzit').addEventListener('click', () => {
        if (!navrh) return;
        S.sim.budovy = Object.assign({}, navrh.budovy);
        S.sim.rozloha = D.BUILDINGS.reduce((s, b) => s + S.sim.budovy[b.key], 0);
        S.nast.labTech = navrh.labTech; S.nast.jednotka = navrh.jednotka;
        uloz(); vyplnFormular(); prepocti();
        document.querySelector('[aria-label=Produkce]').scrollIntoView({ behavior: 'smooth' });
      });
    }, 20);
  }

  function cenovaTabulka() { return S.nast.oceneni === 'dom' ? Object.assign({}, S.nast.ceny.svet, S.nast.ceny.dom) : S.nast.ceny.svet; }
  function vyplnCeny() {
    const c = cenovaTabulka();
    for (const x of document.querySelectorAll('#ceny input')) {
      const k = x.id.slice(2);
      x.value = c[k] != null ? c[k] : '';
      // domácí trh technologie neprodává: ty se oceňují světovým trhem
      x.disabled = S.nast.oceneni === 'dom' && !(k in Pr.CENY.dom);
    }
    for (const b of document.querySelectorAll('#oceneni button')) b.setAttribute('aria-checked', String(b.dataset.o === S.nast.oceneni));
  }

  function nactiFormular() {
    const z = S.sim, n = S.nast;
    for (const b of D.BUILDINGS) z.budovy[b.key] = Math.max(0, Math.round(num('b-' + b.key)));
    for (const t of D.TECHS) z.tech[t.key] = Math.max(0, Math.round(num('t-' + t.key)));
    z.rozloha = D.BUILDINGS.reduce((s, b) => s + z.budovy[b.key], 0);
    z.zrizeni = val('sim-zrizeni');
    z.spokojenost = num('sim-spokojenost', 100);
    z.zkusenosti = num('sim-zkusenosti', 0);
    for (const g of ['farmar', 'technolog', 'zbrojar']) z.generalove[g] = Math.max(0, num('gen-' + g));
    for (const p of Pr.POKROKY) if ($('#p-' + p.key)) z.pokroky[p.key] = chk('p-' + p.key);
    for (const p of Pr.ALI_POKROKY) z.pokroky[p.key] = Math.max(0, Math.round(num('ap-' + p.key)));
    n.labTech = val('sim-lab');
    n.jednotka = val('sim-jednotka');
    n.aliance = {};
    for (const b of Pr.ALI_BONUSY) n.aliance[b.key] = num('ali-' + b.key);
    n.dotace = { penize: chk('dot-penize'), jidlo: chk('dot-jidlo'), energie: chk('dot-energie') };
    n.dorovnat = chk('dorovnat');
    S.vsechny = chk('vse-budovy');
    const tab = S.nast.oceneni === 'dom' ? S.nast.ceny.dom : S.nast.ceny.svet;
    for (const x of document.querySelectorAll('#ceny input')) {
      if (x.disabled) continue;
      const v = parseFloat(x.value);
      if (isFinite(v)) tab[x.id.slice(2)] = v;
    }
  }

  /* zvýrazní pole, která se liší od Detailů */
  function oznacZmeny() {
    const zak = S.zaklad;
    for (const x of document.querySelectorAll('#sim-budovy input, #sim-hosp input, #sim-voj input')) {
      const [typ, k] = [x.id[0], x.id.slice(2)];
      const puv = zak ? (typ === 'b' ? zak.budovy[k] : zak.tech[k]) : null;
      x.classList.toggle('zmeneno', zak != null && Number(x.value) !== puv);
    }
    const pole = [['sim-zrizeni', zak && zak.zrizeni], ['sim-spokojenost', zak && zak.spokojenost], ['sim-zkusenosti', zak && zak.zkusenosti],
      ['gen-farmar', zak && zak.generalove.farmar], ['gen-technolog', zak && zak.generalove.technolog], ['gen-zbrojar', zak && zak.generalove.zbrojar]];
    for (const [id, puv] of pole) $('#' + id).classList.toggle('zmeneno', zak != null && String($('#' + id).value) !== String(puv));
  }

  /* ---------- výpočet a vykreslení ---------- */
  function vstup(zeme, extra) {
    const n = S.nast;
    return Object.assign({
      varianta: S.varianta, aliance: n.aliance, dotace: n.dotace, labTech: n.labTech, jednotka: n.jednotka || (zeme.mechy ? 'mechove' : 'tanky'),
      ceny: cenovaTabulka(), cenyNakup: n.ceny.svet, poZdaneni: n.oceneni === 'svet-dan',
    }, zeme, extra);
  }

  function prepocti() {
    const zaklad = S.zaklad || S.sim;
    let kal = { naplneni: 1, kalibrace: {}, vypocet: null };
    if (S.hra && S.zaklad) kal = Pr.kalibruj(vstup(zaklad), S.hra);
    const extra = { naplneni: kal.naplneni, kalibrace: S.nast.dorovnat ? kal.kalibrace : {} };
    const a = Pr.spocitej(vstup(zaklad, extra));
    const b = Pr.spocitej(vstup(S.sim, extra));
    vykresli(a, b, kal);
  }

  function vykresli(a, b, kal) {
    const zak = Object.fromEntries(a.radky.map(r => [r.key, r]));
    const rozdilEl = (x, d = 0) => (Math.abs(x) < 0.5 * Math.pow(10, -d)
      ? el('span', { class: 'muted', text: '–' })
      : el('span', { class: 'rozdil ' + (x > 0 ? 'plus' : 'minus'), text: fmtR(x, d) }));
    const jeSim = Math.abs(b.celkem - a.celkem) >= 0.5;

    // souhrn
    const souhrn = $('#souhrn');
    souhrn.replaceChildren();
    const tile = (nadpis, hodnota, pod, rozdil) => souhrn.append(el('div', { class: 'tile' }, el('small', { text: nadpis }),
      el('div', { class: 'big', text: hodnota }), pod ? el('small', { text: pod }) : null, jeSim && rozdil != null ? rozdilEl(rozdil) : null));
    tile('Celkem $ za kolo', fmt(b.celkem), 'výroba v penězích + daně', b.celkem - a.celkem);
    tile('Daně $ za kolo', fmt(b.souhrn.dane), fmt(b.souhrn.obyvatel) + ' obyvatel', b.souhrn.dane - a.souhrn.dane);
    if (b.souhrn.jidlo || a.souhrn.jidlo) tile('Jídlo t za kolo', fmt(b.souhrn.jidlo), null, b.souhrn.jidlo - a.souhrn.jidlo);
    if (b.souhrn.energie || a.souhrn.energie) tile('Energie MWh za kolo', fmt(b.souhrn.energie), null, b.souhrn.energie - a.souhrn.energie);
    if (b.souhrn.technologie || a.souhrn.technologie) tile('Technologie za kolo', fmt(b.souhrn.technologie, 1), NAZEV_TECH[S.nast.labTech], b.souhrn.technologie - a.souhrn.technologie);
    if (b.souhrn.kusu || a.souhrn.kusu) tile(Pr.JEDNOTKY[$('#sim-jednotka').value].nazev + ' za kolo', fmt(b.souhrn.kusu, 1), fmt(b.souhrn.dily) + ' dílů', b.souhrn.kusu - a.souhrn.kusu);
    if (b.souhrn.vojaci || a.souhrn.vojaci) tile('Vojáci za kolo', fmt(b.souhrn.vojaci), null, b.souhrn.vojaci - a.souhrn.vojaci);

    // tabulka po budovách
    const tb = $('#tabulka tbody');
    tb.replaceChildren();
    for (const r of b.radky) {
      const p = zak[r.key] || { celkem: 0, pocet: 0 };
      if (!S.vsechny && !r.pocet && !p.pocet && !r.celkem) continue;
      const pocet = r.pocet !== p.pocet ? `${fmt(p.pocet)} → ${fmt(r.pocet)}` : fmt(r.pocet);
      const vyrabi = r.vyrobek
        ? el('span', null, `${fmt(r.mnozstvi, r.mnozstvi < 100 ? 1 : 0)} ${r.jednotka}`, r.dily != null ? el('small', { text: fmt(r.dily) + ' dílů' }) : null)
        : el('span', { class: 'muted', text: r.pozn || '–' });
      const castka = el('td', { class: 'r' }, fmt(r.celkem),
        r.vyrobek && r.dane ? el('small', { text: `${fmt(r.hodnotaVyrobku)} + daně ${fmt(r.dane)}` }) : r.dane ? el('small', { text: 'daně' }) : null);
      tb.append(el('tr', { class: r.celkem || r.pocet ? '' : 'nula' },
        el('td', null, r.nazev, el('small', { text: pocet })),
        el('td', null, vyrabi),
        castka,
        el('td', { class: 'r na-budovu', text: r.pocet ? fmt(r.naBudovu, 1) : '–' }),
        el('td', { class: 'r' }, rozdilEl(r.celkem - p.celkem))));
    }
    $('#tabulka tfoot').replaceChildren(el('tr', null, el('td', { text: 'Celkem' }), el('td'), el('td', { class: 'r', text: fmt(b.celkem) }),
      el('td', { class: 'r na-budovu', text: S.sim.rozloha ? fmt(b.celkem / S.sim.rozloha, 1) : '' }), el('td', { class: 'r' }, rozdilEl(b.celkem - a.celkem))));

    // rozloha
    const R = S.sim.rozloha, R0 = S.zaklad ? S.zaklad.rozloha : R;
    $('#rozloha-info').textContent = `Rozloha ${fmt(R)} km²` + (R !== R0 ? ` (Detaily ${fmt(R0)} km², ${fmtR(R - R0)})` : '');

    // kalibrace
    const k = $('#kalibrace');
    k.replaceChildren();
    if (kal.vypocet && S.hra) {
      const pol = [['daně', 'dane', '$'], ['jídlo', 'jidlo', 't'], ['energie', 'energie', 'MWh']];
      const casti = [];
      let velky = false;
      for (const [n, key, j] of pol) {
        const h = S.hra[key], v = kal.vypocet[key];
        if (!h && !v) continue;
        const odch = h && v ? (v / h - 1) * 100 : null;
        if (odch != null && Math.abs(odch) > 2) velky = true;
        casti.push(el('span', null, `${n}: výpočet `, el('b', { text: `${fmt(v)} ${j}` }), `, hra `, el('b', { text: `${fmt(h)} ${j}` }),
          odch != null ? ` (${fmtR(odch, 2)} %)` : ''));
      }
      k.append('Kontrola proti Detailům — ');
      casti.forEach((c, i) => { if (i) k.append(' · '); k.append(c); });
      k.append(el('br'), `Obyvatelé: ${fmt(S.hra.obyvatel)} z max. ${fmt(a.souhrn.obyvMax)} (${fmt(kal.naplneni * 100, 1)} %), v simulaci se počítá se stejným naplněním.`);
      if (velky) k.append(el('br'), el('span', { class: 'warn-t', text: 'Rozdíl přes 2 %: zkontroluj alianční bonusy a dotace.' }));
    }
    oznacZmeny();
  }

  /* ---------- akce ---------- */
  function nactiDetaily() {
    const text = $('#detaily').value;
    const aliText = $('#aliance-text').value;
    const st = $('#stav');
    st.replaceChildren();
    if (!text.trim()) { st.append(el('span', { class: 'bad', text: 'Vlož text stránky Detaily.' })); return; }
    const d = Pr.nactiDetaily(text);
    S.detaily = text;
    S.aliance = aliText;
    if (!d.ok) { st.append(el('span', { class: 'bad', text: 'Z textu nejde přečíst: ' + d.chybi.join(', ') + '.' })); return; }
    S.zaklad = d.vstup;
    S.hra = d.hra;
    S.sim = structuredClone(d.vstup);
    S.nast.jednotka = d.vstup.mechy ? 'mechove' : 'tanky';
    S.opt.vz = S.opt.zs = S.opt.sf = null;   // podíly základen a středisek znovu podle načtené země
    // alianční bonusy: z vloženého přehledu aliance, případně z Detailů, pokud byl přehled vložený spolu s nimi
    const ali = [Pr.nactiAlianci(aliText), Pr.nactiAlianci(text)].find(a => a.nalezeno);
    if (ali) {
      S.nast.aliance = Object.assign(Object.fromEntries(Pr.ALI_BONUSY.map(b => [b.key, 0])), ali.bonusy);
      S.nast.aliZdroj = 'Z přehledu aliance: ' + (ali.radky.map(r => `${r.nazev} ${r.hodnota > 0 ? '+' : ''}${fmt(r.hodnota, 1).replace(/,0$/, '')} %`).join(', ') || 'žádné bonusy') + '.';
    }
    uloz();
    vyplnFormular();
    prepocti();
    const z = D.ZRIZENI[d.vstup.zrizeni];
    st.append(el('span', { class: 'ok', text: 'Načteno: ' }), `${z ? z.name : d.vstup.zrizeni}, ${fmt(d.vstup.rozloha)} km², spokojenost ${fmt(d.vstup.spokojenost, 1)} %`
      + (d.kontrola.ok === false ? ` — pozor: budovy dávají ${fmt(d.kontrola.soucet)} km²` : '')
      + (ali ? '. Alianční bonusy načtené.' : '. Alianční bonusy chybí: vlož Aliance → Přehled.') + ' Dotace doplň v simulaci.');
  }

  function zmena() { nactiFormular(); uloz(); prepocti(); }

  /* Odkaz z menu hry (mobilní vzhled / aplikace): #wg=<base64url JSON {v, typ:'produkce', varianta, detaily, aliance,
     trh, techy, dom, cas}>. Data jsou za „#“, takže neodejdou na server; po načtení se z adresy smažou. */
  function zOdkazu() {
    const m = location.hash.match(/^#wg=([A-Za-z0-9_-]+)$/);
    if (!m) return;
    let d;
    try {
      const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    } catch (e) { d = null; }
    history.replaceState(null, '', location.pathname + location.search);
    if (!d || d.v !== 1 || d.typ !== 'produkce') return;
    if (d.varianta === 'pub' || d.varianta === 'gwg') {
      S.varianta = d.varianta;
      for (const x of document.querySelectorAll('#varianta button')) x.setAttribute('aria-checked', String(x.dataset.v === S.varianta));
    }
    const cas = k => (d.cas && d.cas[k] ? new Date(d.cas[k]).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
    // ceny ze světového trhu (zboží, technologie) a z domácího trhu
    const ceny = [];
    for (const [k, n] of [['trh', 'světový trh'], ['techy', 'technologie'], ['dom', 'domácí trh']]) {
      if (typeof d[k] !== 'string') continue;
      const r = Pr.nactiCeny(d[k]);
      if (!Object.keys(r.ceny).length) continue;
      Object.assign(r.domaci ? S.nast.ceny.dom : S.nast.ceny.svet, r.ceny);
      ceny.push(`${n} (${cas(k)})`);
    }
    if (ceny.length) vyplnCeny();
    if (typeof d.aliance === 'string') $('#aliance-text').value = d.aliance;
    if (typeof d.detaily === 'string') {
      $('#detaily').value = d.detaily;
      nactiDetaily();
      $('#stav').append(el('br'), el('span', { class: 'muted', text: `Ze hry: Detaily ${cas('detaily')}` + (d.aliance ? `, aliance ${cas('aliance')}` : '')
        + (ceny.length ? ', ceny ' + ceny.join(', ') : ', ceny výchozí (otevři ve hře trh, ať se načtou aktuální)') + '.' }));
    }
    if (ceny.length) $('#ceny-stav').textContent = 'Ceny ze hry: ' + ceny.join(', ') + '.';
    if (typeof d.detaily !== 'string') {
      uloz(); vyplnFormular(); prepocti();
      const st = $('#stav');
      st.replaceChildren(el('span', { class: 'bad', text: 'Ze hry zatím nemám Detaily: ' }), 'otevři ve hře Detaily (a Aliance → Přehled, světový a domácí trh), pak znovu Produkce v menu.');
    }
  }

  function init() {
    postavFormular();
    $('#detaily').value = S.detaily || '';
    $('#aliance-text').value = S.aliance || '';
    if (S.nast.aliance && 'clenu' in S.nast.aliance) S.nast.aliance = {};   // starší uložený tvar
    for (const b of document.querySelectorAll('#varianta button')) {
      b.setAttribute('aria-checked', String(b.dataset.v === S.varianta));
      b.addEventListener('click', () => {
        S.varianta = b.dataset.v;
        for (const x of document.querySelectorAll('#varianta button')) x.setAttribute('aria-checked', String(x === b));
        uloz(); prepocti();
      });
    }
    for (const b of document.querySelectorAll('#oceneni button')) {
      b.addEventListener('click', () => { nactiFormular(); S.nast.oceneni = b.dataset.o; vyplnCeny(); uloz(); prepocti(); });
    }
    $('#btn-nacist').addEventListener('click', nactiDetaily);
    $('#btn-opt').addEventListener('click', najdiNejlepsi);
    $('#btn-vratit').addEventListener('click', () => {
      if (!S.zaklad) return;
      S.sim = structuredClone(S.zaklad);
      uloz(); vyplnFormular(); prepocti();
    });
    $('#btn-ceny').addEventListener('click', () => {
      const r = Pr.nactiCeny($('#trh-text').value);
      const n = Object.keys(r.ceny).length;
      const st = $('#ceny-stav');
      if (!n) { st.textContent = 'Ceny jsem v textu nenašel.'; return; }
      Object.assign(r.domaci ? S.nast.ceny.dom : S.nast.ceny.svet, r.ceny);
      st.textContent = `Načteno ${n} cen (${r.domaci ? 'domácí trh' : 'světový trh'}).`;
      vyplnCeny(); uloz(); prepocti();
    });
    const jeOpt = e => e.target.closest('[aria-label="Nejlepší rozložení"]');
    document.querySelector('.pr-main').addEventListener('input', e => {
      if (jeOpt(e)) { nactiOpt(); uloz(); return; }
      if (e.target.matches('input, select') && !e.target.closest('#detaily, #aliance-text, #trh-text')) zmena();
    });
    document.querySelector('.pr-main').addEventListener('change', e => {
      if (jeOpt(e)) { nactiOpt(); uloz(); return; }
      if (e.target.matches('input[type=checkbox], select')) zmena();
    });
    vyplnFormular();
    prepocti();
    zOdkazu();
  }
  init();
})();
