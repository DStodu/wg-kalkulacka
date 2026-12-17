/* WG bojová kalkulačka — UI kalkulačky. */
(function () {
  'use strict';
  const D = window.WGData, M = window.WGModel, P = window.WGParser;
  const KEY = 'wg-kalk-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const vAplikaci = document.documentElement.classList.contains('v-aplikaci');
  const kompakt = () => window.matchMedia('(max-width: 700px)').matches;

  /* ---------- stav ---------- */
  function vychozi() {
    return {
      varianta: 'pub', tab: 'kalk', sub: 'zeme', rsub: 'takticke', rozpisOtevreny: false, text: '',
      zeme: {
        hlavicka: {}, zrizeni: 'demokracie', rozloha: '', spokojenost: '', spokZeZpravy: '', sila_zbrani: '', vojenske_zakladny: '',
        jednotky: { vojaci: '', tanky: '', stihacky: '', bunkry: '', mechove: '', agenti: '' }, budovy: {},
      },
      zdroj: {},
      pripravenost: 100,
      agentKoef: 1,
      zk: { od: '', do: '' },
      sz: { rucne: false, od: '', do: '' },
      pokroky: [],
      aliance: { clenu: '', diktatura: false, robokracie: false, bez: false },
      gold: true,
      gen_utok: { s1: '', s2: '', uroven: 1 },
      gen_obrana: { s1: '', s2: '', uroven: 1 },
    };
  }
  function merge(a, b) {
    for (const k of Object.keys(b || {})) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]);
      else a[k] = b[k];
    }
    return a;
  }
  let S;
  try { S = merge(vychozi(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = vychozi(); }
  S.rsub = 'takticke';   // stránka se vždy otevře na taktických útocích (záložka Armáda už není)
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* plné úložiště */ } };

  const getPath = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
  const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((x, k) => (x[k] = x[k] || {}), o)[last] = v; };

  /* ---------- formátování ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cs = (n, d = 0) => Number(n).toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = n => cs(Math.round(n));
  const fmtM = n => Math.abs(n) >= 1e6 ? cs(n / 1e6, 2) + ' M' : Math.abs(n) >= 1e4 ? cs(n / 1e3, 0) + ' k' : fmt(n);
  const pct = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + cs(Math.abs(n), d) + ' %';
  const num = v => { if (v === '' || v == null) return null; const n = typeof v === 'number' ? v : P.parseNumber(v); return n == null || isNaN(n) ? null : n; };
  const tag = src => src ? `<span class="tag ${src}">${{ infiltrace: 'z infiltrace', zadano: 'zadáno', odhad: 'odhad', chybi: 'chybí' }[src]}</span>` : '';

  /* ---------- vstup pro model ---------- */
  function rozsah(od, dd) {
    const a = num(od), b = num(dd);
    if (a == null && b == null) return null;
    if (a == null || b == null || a === b) return { min: a ?? b, mid: a ?? b, max: a ?? b, src: 'zadano' };
    return { min: Math.min(a, b), mid: (a + b) / 2, max: Math.max(a, b), src: 'odhad' };
  }
  const ZK_DEFAULT = { min: 10, mid: 25, max: 40, src: 'odhad' };

  function vstup() {
    const z = S.zeme;
    const j = {};
    for (const k of Object.keys(z.jednotky)) j[k] = num(z.jednotky[k]) || 0;
    const gen = g => ({ schopnosti: [g.s1, g.s2].filter(Boolean), uroven: num(g.uroven) || 0 });
    return {
      varianta: S.varianta, zrizeni: z.zrizeni,
      rozloha: num(z.rozloha) || 0, spokojenost: num(z.spokojenost), pripravenost: num(S.pripravenost) ?? 100,
      agentKoef: num(S.agentKoef) ?? 1,
      sila_zbrani: num(z.sila_zbrani) || 0, vojenske_zakladny: num(z.vojenske_zakladny) || 0, jednotky: j,
      zkusenosti: rozsah(S.zk.od, S.zk.do) || ZK_DEFAULT,
      sz_efekt: S.sz.rucne ? rozsah(S.sz.od, S.sz.do) : null,
      pokroky: S.pokroky,
      aliance: { clenu: num(S.aliance.clenu) || 0, diktatura: S.aliance.diktatura, robokracie: !!S.aliance.robokracie, bez: S.aliance.bez },
      gold: S.varianta === 'gwg' && S.gold,
      gen_utok: gen(S.gen_utok), gen_obrana: gen(S.gen_obrana),
    };
  }

  /* ---------- formulář země ---------- */
  function fieldNum(path, label, opts = {}) {
    const v = getPath(S, path);
    return `<div class="field"><label for="f-${path}">${esc(label)} <span data-tag="${path}">${tag(S.zdroj[path])}</span></label>
      <input type="text" inputmode="decimal" id="f-${path}" data-k="${path}" value="${esc(v ?? '')}" ${opts.cls ? `class="${opts.cls}"` : ''} autocomplete="off"></div>`;
  }

  function kontrolaZeme() {
    const z = S.zeme;
    return P.kontrolniSoucet(Object.assign({ rozloha: num(z.rozloha) }, Object.fromEntries(D.BUILDINGS.map(b => [b.key, num(z.budovy[b.key])]))));
  }
  function kontrolaText(k) {
    return k.ok === true ? '<span class="pos">sedí</span>' : k.ok === false ? `<span class="neg">nesedí (${fmt(k.soucet || 0)} ≠ ${fmt(k.rozloha || 0)})</span>` : '<span class="muted">—</span>';
  }
  function updateKontrola() {
    const k = kontrolaZeme();
    const el = $('#kontrola-sum'); if (el) el.innerHTML = kontrolaText(k);
    const bad = k.ok === false;
    document.querySelectorAll('[data-k^="zeme.budovy."], [data-k="zeme.rozloha"], [data-k="zeme.vojenske_zakladny"]').forEach(i => i.classList.toggle('bad', bad));
  }

  let zemeOtevrena = false;   // hráč formulář načtené země ručně rozbalil
  function renderZeme() {
    const z = S.zeme, h = z.hlavicka || {};
    const zrizeni = Object.entries(D.ZRIZENI).filter(([, v]) => v[S.varianta]);
    const kontrola = kontrolaZeme();
    const bad = kontrola.ok === false;
    // po načtení se sedícím součtem je formulář na telefonu sbalený, ať je výsledek hned vidět
    const nactenych = Object.keys(S.zdroj).filter(k => k.startsWith('zeme.') && S.zdroj[k] === 'infiltrace').length;
    const sbalit = kompakt() && !zemeOtevrena && !bad && kontrola.ok === true && nactenych > 0;
    $('#form-zeme').innerHTML = `
      <details class="nactene" id="nactene" ${sbalit ? '' : 'open'}><summary ${nactenych ? '' : 'hidden'}>Země a jednotky ✓ — zobrazit a upravit</summary>
      <div class="cols2">
      <fieldset><legend>Země</legend><div class="grid2">
        <div class="field"><label for="f-zr">Zřízení <span data-tag="zeme.zrizeni">${tag(S.zdroj['zeme.zrizeni'])}</span></label>
          <select id="f-zr" data-k="zeme.zrizeni" style="width:140px">${zrizeni.map(([k, v]) => `<option value="${k}" ${k === z.zrizeni ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
        ${fieldNum('zeme.rozloha', 'Rozloha km²', { cls: bad ? 'bad' : '' })}
        ${fieldNum('zeme.spokojenost', 'Spokojenost %')}
        ${fieldNum('zeme.sila_zbrani', 'Síla zbraní (tech.)')}
        ${fieldNum('zeme.vojenske_zakladny', 'Vojenské základny', { cls: bad ? 'bad' : '' })}
      </div></fieldset>
      <fieldset><legend>Jednotky</legend><div class="grid2">
        ${D.UNITS.map(u => fieldNum('zeme.jednotky.' + u.key, `${u.name} (${u.utok}/${u.obrana})`)).join('')}
        ${fieldNum('zeme.jednotky.agenti', 'Agenti (jen partyzáni)')}
        <div class="field"><label for="f-agent" title="Podle helpu mají agenti v první třetině věku skoro nulový efekt; koncem věku brání jeden agent v top 5 zemí skoro jako 10 vojáků, u ostatních zhruba jako 5.">1 agent = vojáků <span class="muted">(ⓘ)</span></label>
          <input id="f-agent" type="text" inputmode="decimal" data-k="agentKoef" value="${esc(S.agentKoef ?? 1)}" autocomplete="off"></div>
      </div></fieldset>
      </div>
      </details>
      <details ${bad ? 'open' : ''}><summary>Budovy — kontrolní součet <span id="kontrola-sum">${kontrolaText(kontrola)}</span></summary>
        <div class="grid2">${D.BUILDINGS.map(b => fieldNum('zeme.budovy.' + b.key, b.name, { cls: bad ? 'bad' : '' })).join('')}</div>
        <p class="hint">Součet všech budov včetně nezastavěného území musí dát rozlohu. Když nesedí, je někde špatně přečtené číslo.</p>
      </details>`;
  }

  /* ---------- formulář doplňků ---------- */
  function renderDoplnky() {
    const dost = M.dostupnePokroky(S.varianta, S.zeme.zrizeni);
    const koefTxt = S.varianta === 'gwg' ? 'počet členů (od 2 zemí)' : 'floor(členů / 2)';
    const genOpts = (sel) => `<option value="">—</option>` + Object.entries(D.GENERALOVE)
      .map(([k, g]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${g.name} (${{ U: 'útok', O: 'obrana', UO: 'útok i obrana' }[g.typ]})</option>`).join('');
    const genBox = (key, title) => {
      const g = S[key];
      return `<div class="gen"><h4>${title}</h4>
        <div class="gen-row gen-pop" aria-hidden="true"><span>Schopnost 1</span><span>Schopnost 2</span><span>Úroveň</span></div><div class="gen-row">
        <select data-k="${key}.s1" aria-label="${title} — schopnost 1">${genOpts(g.s1)}</select>
        <select data-k="${key}.s2" aria-label="${title} — schopnost 2">${genOpts(g.s2)}</select>
        <input type="number" min="0" max="${D.VARIANTY[S.varianta].maxUrovenGenerala}" class="narrow" data-k="${key}.uroven" value="${esc(g.uroven)}" aria-label="${title} — úroveň" title="úroveň">
      </div></div>`;
    };
    $('#form-doplnky').innerHTML = `
      <fieldset><legend>Zkušenosti armády (efekt %)</legend>
        <div class="range"><input type="text" inputmode="decimal" data-k="zk.od" value="${esc(S.zk.od)}" placeholder="od" aria-label="Zkušenosti od"> –
        <input type="text" inputmode="decimal" data-k="zk.do" value="${esc(S.zk.do)}" placeholder="do" aria-label="Zkušenosti do"> % <span id="zk-tag"></span></div>
        <p class="hint">Z infiltrace generálního štábu. Jedno číslo = přesně, dvě = rozsah, prázdné = odhad 10–40 %.</p>
      </fieldset>
      <fieldset><legend>Síla zbraní (efekt %)</legend>
        <div id="sz-odhad" class="small"></div>
        <label class="check"><input type="checkbox" data-k="sz.rucne" ${S.sz.rucne ? 'checked' : ''}> zadat ručně</label>
        <div class="range" ${S.sz.rucne ? '' : 'hidden'} id="sz-rucne"><input type="text" inputmode="decimal" data-k="sz.od" value="${esc(S.sz.od)}" placeholder="od" aria-label="SZ od"> –
          <input type="text" inputmode="decimal" data-k="sz.do" value="${esc(S.sz.do)}" placeholder="do" aria-label="SZ do"> %</div>
      </fieldset>
      <fieldset><legend>Pokroky</legend>
        ${dost.map(p => `<label class="check" title="${esc(p.pozn || '')}"><input type="checkbox" data-pokrok="${p.key}" ${S.pokroky.includes(p.key) ? 'checked' : ''}> ${esc(p.name)} <small>${popisPokroku(p)}</small></label>`).join('')}
      </fieldset>
      <fieldset><legend>Aliance</legend>
        <div class="grid2">
          <div class="field"><label for="f-cl">Počet členů</label><input id="f-cl" type="number" min="0" max="${D.VARIANTY[S.varianta].maxClenu}" class="narrow" data-k="aliance.clenu" value="${esc(S.aliance.clenu)}"></div>
        </div>
        <label class="check"><input type="checkbox" data-k="aliance.diktatura" ${S.aliance.diktatura ? 'checked' : ''}> V alianci je Diktatura <small>+1 % × ${koefTxt}</small></label>
        <label class="check"><input type="checkbox" data-k="aliance.robokracie" ${S.aliance.robokracie ? 'checked' : ''}> V alianci je Robokracie <small>max. efekt Síly zbraní +1 % × ${koefTxt}</small></label>
        <label class="check"><input type="checkbox" data-k="aliance.bez" ${S.aliance.bez ? 'checked' : ''}> Země bez aliance <small>−15 % nad ${fmt(D.VARIANTY[S.varianta].bezAlianceNad)} km² (odhad)</small></label>
      </fieldset>
      ${S.varianta === 'gwg' ? `<fieldset><legend>Ostatní</legend><label class="check"><input type="checkbox" data-k="gold" ${S.gold ? 'checked' : ''}> Gold <small>+5 % obrana</small></label></fieldset>` : ''}`;
    $('#form-gen').innerHTML = `
      <p class="hint" style="margin:0 0 10px">Infiltrace neukáže, kterého generála hráč nastavil. Může to být tentýž v obou rolích, nebo žádný.
        Do normální síly jde jen Nacionalista (útok) a Vlastenec (obrana), Stratég a Ochránce národa násobí taktickou sílu.</p>
      ${genBox('gen_utok', 'Útočný generál')}
      ${genBox('gen_obrana', 'Obranný generál')}`;
  }

  /* ---------- souhrny na záložkách a hlavička cíle ---------- */
  function souhrny(inp, r) {
    const z = S.zeme, h = z.hlavicka || {};
    const zn = D.ZRIZENI[z.zrizeni] ? D.ZRIZENI[z.zrizeni].name : z.zrizeni;
    const k = kontrolaZeme();
    const set = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
    set('#sum-zeme', inp.rozloha ? `${esc(zn)} · ${fmt(inp.rozloha)} km²${k.ok === false ? ' · <span class="neg">součet nesedí</span>' : ''}` : '<span class="neg">nic načteno</span>');
    const zk = inp.zkusenosti;
    const zkT = zk.src === 'zadano' ? `zk. ${cs(zk.mid, 1)} %` : zk === ZK_DEFAULT ? '<span class="warn-t">zk. odhad</span>' : `zk. ${cs(zk.min, 1)}–${cs(zk.max, 1)} %`;
    set('#sum-bonusy', `${zkT} · ${S.pokroky.length ? S.pokroky.length + ' pokroky' : 'bez pokroků'}`);
    const gt = g => { const s = [g.s1, g.s2].filter(Boolean).map(x => D.GENERALOVE[x].name); return s.length ? `${s.join('+')} L${esc(g.uroven)}` : '—'; };
    set('#sum-gen', `Ú: ${gt(S.gen_utok)} · O: ${gt(S.gen_obrana)}`);
    set('#cil', `<div class="cil"><div>${h.zeme ? `<b>${esc(h.zeme)}</b> <span class="muted">${h.cislo != null ? '#' + esc(h.cislo) : ''}${h.aliance ? ' [' + esc(h.aliance) + ']' : ''}${h.bezAliance ? ' · bez aliance' : ''}</span>` : '<b class="muted">Země bez jména</b>'}</div>
      <div class="muted small">${esc(D.VARIANTY[S.varianta].name)} · ${esc(zn)}${h.prestiz ? ' · prestiž ' + fmt(h.prestiz) : ''}${h.datum ? ' · ' + esc(h.datum) : ''}</div></div>`);
  }

  function renderSub() {
    document.querySelectorAll('[data-sub]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.sub === S.sub)));
    document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== S.sub; });
    document.querySelectorAll('[data-rsub]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.rsub === S.rsub)));
  }

  function popisPokroku(p) {
    const v = S.varianta;
    const parts = [];
    if (p.utok || p.obrana) parts.push(`${p.utok ? 'út ' + (p.utok > 0 ? '+' : '') + p.utok : ''}${p.utok && p.obrana ? ', ' : ''}${p.obrana ? 'obr ' + (p.obrana > 0 ? '+' : '') + p.obrana : ''} %`);
    if (p.taktObrana) parts.push(`takt. obrana ×${cs(1 + p.taktObrana, 1)}`);
    const sz = typeof p.szMax === 'object' ? p.szMax[v] : p.szMax;
    if (sz) parts.push(`max SZ +${cs(sz * 100, 1)} %`);
    const vz = typeof p.vz === 'object' ? p.vz[v] : p.vz;
    if (vz) parts.push(`základny +${cs(vz * 100, 1)} %`);
    if (p.vzZaClena) parts.push('základny +2 % × členů');
    if (p.situacni) parts.push('situační');
    if (p.takt) parts.push(`${p.pozn} (jen taktické útoky)`);
    return parts.join(' · ');
  }

  /* ---------- připravenost ---------- */
  function renderPripr() {
    $('#pripr-box').innerHTML = `<div class="pripr">
      <div class="row"><label for="pr-num">Připravenost</label>
        <input type="range" min="40" max="100" step="1" id="pr-range" value="${esc(S.pripravenost)}" aria-label="Připravenost posuvník">
        <input type="number" min="40" max="100" class="narrow" id="pr-num" value="${esc(S.pripravenost)}"> %</div>
      <div class="quick">${[100, 95, 91, 86, 77, 68].map(v => `<button type="button" class="btn small" data-pr="${v}">${v}</button>`).join('')}</div>
      <p class="hint">Po odpřipravení: partyzáni až na 77 %, útok na týl až na 68 %.</p>
    </div>`;
  }
  function setPripr(v) {
    const n = Math.max(40, Math.min(100, num(v) ?? 100));
    S.pripravenost = n;
    $('#pr-range').value = n; $('#pr-num').value = n;
    prepocitej();
  }

  /* ---------- spokojenost (totéž pole jako „Spokojenost %“ v záložce Země) ---------- */
  const SPOK_MAX = 250;
  function renderSpok() {
    const v = num(S.zeme.spokojenost);
    const zp = num(S.zeme.spokZeZpravy);
    const rychle = [150, 125, 100, 75, 50];
    $('#spok-box').innerHTML = `<div class="pripr">
      <div class="row"><label for="sp-num">Spokojenost</label>
        <input type="range" min="0" max="${SPOK_MAX}" step="1" id="sp-range" value="${esc(v ?? 100)}" aria-label="Spokojenost posuvník">
        <input type="text" inputmode="decimal" class="narrow" id="sp-num" value="${esc(S.zeme.spokojenost ?? '')}" placeholder="?" autocomplete="off"> %</div>
      <div class="quick">${zp != null ? `<button type="button" class="btn small" data-sp="${zp}" data-sp-zprava="1" title="hodnota z poslední vložené infiltrace">ze zprávy ${cs(zp, 2)}</button>` : ''}${rychle.map(n => `<button type="button" class="btn small" data-sp="${n}">${n}</button>`).join('')}</div>
      <p class="hint" id="sp-hint"></p>
    </div>`;
  }
  function setSpok(v, odkud) {
    let n = num(v);
    if (n != null) n = Math.max(0, Math.min(SPOK_MAX, n));
    S.zeme.spokojenost = n == null ? '' : n;
    S.zdroj['zeme.spokojenost'] = n == null ? undefined : odkud === 'zprava' ? 'infiltrace' : 'zadano';
    // psaní do číselného pole nepřepisovat (rozepsané „99,“ by zmizelo)
    if (odkud !== 'sp-num') $('#sp-num').value = n ?? '';
    if (n != null) $('#sp-range').value = n;
    const f = document.getElementById('f-zeme.spokojenost'); if (f) f.value = n ?? '';
    const t = document.querySelector('[data-tag="zeme.spokojenost"]'); if (t) t.innerHTML = tag(S.zdroj['zeme.spokojenost']);
    prepocitej();
  }

  /* ---------- výsledek ---------- */
  let posledni = null;
  function prepocitej() {
    save();
    const inp = vstup();
    const r = M.vypocet(inp);
    posledni = { inp, r };
    renderVysledek(inp, r);
    renderMbar(inp, r);
    souhrny(inp, r);
    const zt = $('#zk-tag'); if (zt) zt.innerHTML = tag(inp.zkusenosti.src);
    const so = $('#sz-odhad');
    const sh = $('#sp-hint');
    if (sh) sh.innerHTML = r.spok.neznama
      ? 'Nezadáno — počítá se bez vlivu spokojenosti.'
      : `Efekt <b>${pct(r.spok.efekt, 1)}</b> (${cs(r.spok.rate, 2)} % za každé 1 % nad/pod 100, strop −${Math.abs(D.OSTATNI.spokMin)} / +${D.OSTATNI.spokMax} %).`;
    if (so) so.innerHTML = `Odhad z hustoty ${cs(r.sz.hustota, 2)} tech./km²: <b>${cs(r.sz.odhad.min, 1)}–${cs(r.sz.odhad.max, 1)} %</b> (střed ${cs(r.sz.odhad.mid, 1)}, max. efekt +${cs(r.sz.maxBonus.max, 1)} %) ${tag('odhad')}`;
  }

  /* spodní lišta na telefonu: útok a obrana (normální / taktický) */
  let mbarSipka = '↓';   // ↓ výsledek je níž, ↑ je výš (hráč je pod ním)
  function renderMbar(inp, r) {
    const el = document.getElementById('mbar');
    if (!el) return;
    const v = r.vysledek;
    // bez načtené země by lišta ukazovala nuly, které vypadají jako výsledek
    el.classList.toggle('prazdny', !inp.rozloha && r.base.utok === 0);
    if (el.classList.contains('prazdny')) { el.innerHTML = '<span class="mb-r mb-vloz">Vlož infiltraci ↑</span>'; return; }
    // když je taktický výsledek stejný jako normální, ukáže se místo něj rozsah
    const druhy = (n, t) => Math.abs(t.mid - n.mid) < 0.5 && Math.abs(n.max - n.min) >= 0.5
      ? `<span class="num">${fmtM(n.min)}–${fmtM(n.max)}</span>` : `takt. <span class="num">${fmt(t.mid)}</span>`;
    const radek = (nazev, n, t) => `<span class="mb-r"><b>${nazev}</b><span class="num">${fmt(n.mid)}</span><span class="mb-t">${druhy(n, t)}</span></span>`;
    el.innerHTML = radek('Útok', v.utok_normalni, v.utok_takticky) + radek('Obrana', v.obrana_normalni, v.obrana_takticka) + `<span class="mb-go" aria-hidden="true">${mbarSipka}</span>`;
  }

  function tile(label, sc, bonus) {
    const same = Math.abs(sc.max - sc.min) < 0.5;
    return `<div class="tile" aria-label="${label}"><div class="big">${fmt(sc.mid)}</div>
      <div class="rng">${same ? 'přesně' : `${fmtM(sc.min)} – ${fmtM(sc.max)}`}</div>
      <div class="pct">${pct(bonus)}</div></div>`;
  }

  function renderVysledek(inp, r) {
    const v = r.vysledek;
    const zn = D.ZRIZENI[inp.zrizeni] ? D.ZRIZENI[inp.zrizeni].name : inp.zrizeni;
    const cbRow = (label, val, extra, src) => `<tr><td>${label} ${tag(src)}<br><span class="muted small">${extra}</span></td><td class="r">${val}</td></tr>`;
    const valR = (x) => typeof x === 'number' ? pct(x) : (Math.abs(x.max - x.min) < 0.05 ? pct(x.mid) : `${pct(x.min)} … ${pct(x.max)}`);
    const addTable = (a) => a.items.length ? a.items.map(i => `<tr><td>${esc(i.label)}${i.odhad ? ' ' + tag('odhad') : ''}</td><td class="r ${i.value < 0 ? 'neg' : ''}">${pct(i.value, 0)}</td></tr>`).join('') : '<tr><td class="muted">nic</td><td class="r">0 %</td></tr>';
    const taktTable = (t) => t.items.length ? t.items.map(i => `<tr><td>${esc(i.label)}</td><td class="r">×${cs(1 + i.value / 100, 2)}</td></tr>`).join('') : '<tr><td class="muted">nic</td><td class="r">×1</td></tr>';
    const cb = x => pct((x - 1) * 100);
    const spokTxt = r.spok.neznama ? 'spokojenost nezadána' : `${cs(inp.spokojenost, 2)} % → ${cs(r.spok.rate, 2)} % za 1 %`;

    $('#vysledek').innerHTML = `
      <div class="tiles">
        <div></div><div class="hdr">normální</div><div class="hdr">taktický</div>
        <div class="rowhdr">Útok</div>${tile('Útok normální', v.utok_normalni, r.bonusPct.utok_normalni)}${tile('Útok taktický', v.utok_takticky, r.bonusPct.utok_takticky)}
        <div class="rowhdr">Obrana</div>${tile('Obrana normální', v.obrana_normalni, r.bonusPct.obrana_normalni)}${tile('Obrana taktická', v.obrana_takticka, r.bonusPct.obrana_takticka)}
      </div>
      <div class="row gap"><button type="button" class="btn small" id="btn-kopie">Zkopírovat výsledek</button><span id="kopie-ok" class="small pos" aria-live="polite"></span></div>`;
    $('#upozorneni').innerHTML = `
      ${r.varovani.length ? `<ul class="warn">${r.varovani.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
      ${r.situacni.length ? `<ul class="warn sit">${r.situacni.map(s => `<li><b>${esc(s.zdroj)}:</b> ${esc(s.text)} <span class="muted">(${s.takt ? 'započteno v záložce Taktické útoky' : 'situační, není v číslech'})</span></li>`).join('')}</ul>` : ''}`;

    const cbCelkem = Math.abs(r.cb.max - r.cb.min) < 0.0005 ? cb(r.cb.mid) : `${cb(r.cb.min)} … ${cb(r.cb.max)}`;
    const rozpis = `
      <h3>Celkový bonus</h3>
      <table class="br">
        ${cbRow('Síla zbraní', valR(r.sz.efekt), `hustota ${cs(r.sz.hustota, 2)}/km², max. +${cs(r.sz.maxBonus.max, 1)} %${r.sz.maxBonus.slozky.length ? ' (' + r.sz.maxBonus.slozky.map(s => esc(s.label) + ' ' + pct(s.value * 100, 1)).join(', ') + ')' : ''}`, r.sz.efekt.src)}
        ${cbRow('Vojenské základny', pct(r.vz.efekt), `${cs(r.vz.podil, 2)} % plochy → ${cs(r.vz.zaklad, 2)} %${r.vz.bonus ? ' × ' + cs(1 + r.vz.bonus, 3) + ' (' + r.vz.slozky.map(s => esc(s.label)).join(', ') + ')' : ''}`, 'infiltrace')}
        ${cbRow('Zkušenosti', valR(r.zk), 'z generálního štábu', r.zk.src)}
        ${cbRow('Spokojenost', pct(r.spok.efekt), spokTxt, r.spok.neznama ? 'chybi' : 'infiltrace')}
        ${cbRow('Připravenost', pct(r.pr.efekt, 0), `${cs(r.pr.pripravenost, 0)} %`, 'zadano')}
        <tr class="sum"><td>Celkový bonus</td><td class="r">${cbCelkem}</td></tr>
      </table>
      <details class="podrobne" id="rozpis-detail" ${S.rozpisOtevreny ? 'open' : ''}><summary>Podrobný rozpis</summary>
      <p class="hint">(1 + SZ + VZ) × (1 + zkušenosti) × (1 + spokojenost) × (1 + připravenost). Základny a Síla zbraní se sčítají.</p>

      <h3>Aditivní bonusy <span class="muted small">(vláda, pokroky, generál, gold, aliance)</span></h3>
      <table class="br"><tr><th>Útok</th><th class="r"></th></tr>${addTable(r.add.utok)}<tr class="sum"><td>ADD útok</td><td class="r">${pct(r.add.utok.total, 0)}</td></tr></table>
      <table class="br" style="margin-top:8px"><tr><th>Obrana</th><th class="r"></th></tr>${addTable(r.add.obrana)}<tr class="sum"><td>ADD obrana</td><td class="r">${pct(r.add.obrana.total, 0)}</td></tr></table>

      <h3>Taktické násobiče</h3>
      <table class="br"><tr><th>Útok</th><th class="r"></th></tr>${taktTable(r.takt.utok)}</table>
      <table class="br" style="margin-top:8px"><tr><th>Obrana</th><th class="r"></th></tr>${taktTable(r.takt.obrana)}</table>

      <h3>Výsledek</h3>
      <div class="formula">útok normální   = ${fmt(r.base.utok)} × ${cs(r.cb.mid, 3)} × ${cs(1 + r.add.utok.total / 100, 2)} = ${fmt(v.utok_normalni.mid)}
útok taktický   = ${fmt(v.utok_normalni.mid)} × ${cs(r.takt.utok.mult, 3)} = ${fmt(v.utok_takticky.mid)}
obrana normální = ${fmt(r.base.obrana)} × ${cs(r.cb.mid, 3)} × ${cs(1 + r.add.obrana.total / 100, 2)} = ${fmt(v.obrana_normalni.mid)}
obrana taktická = ${fmt(v.obrana_normalni.mid)} × ${cs(r.takt.obrana.mult, 3)} = ${fmt(v.obrana_takticka.mid)}</div>
      </details>`;

    const takticke = `
      <p class="hint" style="margin:8px 0">Podle helpu (valky.htm 6.2), zatím neověřeno na hře. Každá jednotka 1/1, spojenci nepomáhají,
        síla = počet × celkový bonus × taktický generál. Hra má navíc minimální obranu (hodnotu help neuvádí).</p>
      <table class="br takt"><tr><th>Útok</th><th class="r">Síla útoku</th><th class="r">Síla obrany</th></tr>
        ${r.taktickeUtoky.map(t => `<tr><td><b>${t.name}</b><br><span class="muted small">${t.jednotky}${t.pripr ? ' · ' + t.pripr : ''}</span>${t.pozn ? `<br><span class="small warn-t">${esc(t.pozn)}</span>` : ''}</td><td class="r">${fmtM(t.utok)}</td><td class="r">${fmtM(t.obrana)}</td></tr>`).join('')}
      </table>
      <p class="hint">Hodnotu agenta (kolik vojáků nahradí) nastavíš v záložce 1 · Infiltrace u pole Agenti.</p>`;
    $('#rozpis').innerHTML = S.rsub === 'rozpis' ? rozpis : takticke;
    $('#btn-kopie').onclick = kopiruj;
  }

  function kopiruj() {
    if (!posledni) return;
    const { inp, r } = posledni;
    const h = S.zeme.hlavicka || {};
    const v = r.vysledek;
    const rr = sc => Math.abs(sc.max - sc.min) < 0.5 ? fmt(sc.mid) : `${fmt(sc.mid)} (${fmtM(sc.min)}–${fmtM(sc.max)})`;
    const lines = [
      `${h.zeme ? h.zeme + (h.cislo ? ` (#${h.cislo})` : '') + (h.aliance ? ` [${h.aliance}]` : '') + ' — ' : ''}${D.VARIANTY[inp.varianta].name}, ${D.ZRIZENI[inp.zrizeni].name}, připravenost ${inp.pripravenost} %`,
      `Útok:   ${rr(v.utok_normalni)} / takt. ${rr(v.utok_takticky)}`,
      `Obrana: ${rr(v.obrana_normalni)} / takt. ${rr(v.obrana_takticka)}`,
      `CB ${pct((r.cb.mid - 1) * 100)}, ADD út ${pct(r.add.utok.total, 0)} / obr ${pct(r.add.obrana.total, 0)}; SZ ${r.sz.efekt.src === 'odhad' ? 'odhad' : 'zadáno'}, zkušenosti ${r.zk.src === 'zadano' ? 'zadány' : 'odhad'}`,
    ];
    const txt = lines.join('\n');
    const done = () => { $('#kopie-ok').textContent = 'Zkopírováno'; setTimeout(() => { const e = $('#kopie-ok'); if (e) e.textContent = ''; }, 2000); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done));
    else fallbackCopy(txt, done);
  }
  function fallbackCopy(txt, done) {
    const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); done(); } finally { t.remove(); }
  }

  /* ---------- načtení infiltrace ---------- */
  function aplikuj(res) {
    const v = P.doVstupu(res);
    const z = S.zeme;
    const mark = p => { S.zdroj[p] = 'infiltrace'; };
    if (v.zrizeni) { z.zrizeni = v.zrizeni; mark('zeme.zrizeni'); }
    for (const k of ['rozloha', 'spokojenost', 'sila_zbrani', 'vojenske_zakladny']) if (v[k] != null) { z[k] = v[k]; mark('zeme.' + k); }
    if (v.spokojenost != null) z.spokZeZpravy = v.spokojenost;
    for (const [k, n] of Object.entries(v.jednotky || {})) { z.jednotky[k] = n; mark('zeme.jednotky.' + k); }
    for (const b of D.BUILDINGS) if (res.pole[b.key] != null) { z.budovy[b.key] = res.pole[b.key]; mark('zeme.budovy.' + b.key); }
    if (v.pripravenost != null) S.pripravenost = v.pripravenost;
    z.hlavicka = Object.assign({}, res.hlavicka || {});
    // Vložený text spolehlivě ukáže, jestli je země v alianci (bez aliance chybí [zkratka]).
    // U OCR se závorky můžou ztratit, tak tam se aliance nemění.
    if (res.ocr) delete z.hlavicka.bezAliance;
    else if (z.hlavicka.cislo != null) {
      S.aliance.bez = !!z.hlavicka.bezAliance;
      if (S.aliance.bez) { S.aliance.clenu = ''; S.aliance.diktatura = false; S.aliance.robokracie = false; }
    }
    if (res.bonusy && res.bonusy.efekt_zkusenosti != null) { S.zk.od = res.bonusy.efekt_zkusenosti; S.zk.do = ''; }
    renderVse();
  }

  function stav(el, html) { $(el).innerHTML = html; }
  function zpravaParse(res) {
    const k = res.kontrola;
    const ks = k.ok === true ? '<span class="ok">kontrolní součet sedí</span>' : k.ok === false ? '<span class="bad">kontrolní součet NESEDÍ — oprav červená pole</span>' : '<span class="muted">budovy nejsou ve vstupu, kontrolní součet nejde ověřit</span>';
    const zprava = res.nalezeno ? `Načteno ${res.nalezeno} polí${res.ocr ? ' z obrázku' : ''}, ${ks}.` : '<span class="bad">Nenašel jsem žádná známá pole.</span>';
    return zprava + (res.varovani.length ? `<ul>${res.varovani.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '') +
      (res.ocr && !res.selhalo ? '<div class="hint">OCR se může mýlit — zkontroluj čísla vlevo.</div>' : '');
  }

  function nactiText() {
    S.text = $('#paste').value;
    if (!S.text.trim()) { stav('#parse-status', ''); return; }
    const res = P.parseText(S.text);
    if (res.nalezeno) { zemeOtevrena = false; aplikuj(res); }
    stav('#parse-status', zpravaParse(res));
    // telefon: po načtení zprávy se sedícím součtem rovnou na výsledek (reakce na klepnutí, ne automatika)
    if (res.nalezeno && res.kontrola.ok === true && kompakt()) $('#cil').scrollIntoView({ block: 'start' });
  }

  /* Průběh OCR je vidět ve stavovém řádku i v plovoucím panelu vpravo dole (status může být
     ve skryté záložce a čtení trvá 10–60 s). */
  let ocrBezi = false;
  let toastTimer = null;
  function toast(druh, html, autoSkryt) {
    let el = document.getElementById('ocr-toast');
    if (!el) {
      el = document.createElement('div'); el.id = 'ocr-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
      el.addEventListener('click', e => { if (e.target.closest('.toast-x')) el.hidden = true; });
    }
    clearTimeout(toastTimer);
    el.className = 'toast ' + druh; el.hidden = false;
    el.innerHTML = html + (druh === 'run' ? '' : '<button type="button" class="toast-x" aria-label="Zavřít">×</button>');
    if (autoSkryt) toastTimer = setTimeout(() => { el.hidden = true; }, autoSkryt);
    return el;
  }
  function souhrnOcr(res) {
    if (!res.nalezeno) return { druh: 'bad', text: 'Na obrázku jsem nenašel žádná známá pole. Je to infiltrace vlády nebo obrazovka Detaily?' };
    const k = res.kontrola || {};
    const n = `${res.nalezeno} polí`;
    if (k.ok === false) return { druh: 'warn', text: `Načteno ${n}, ale kontrolní součet budov nesedí — oprav červená pole.` };
    if (res.varovani && res.varovani.length) return { druh: 'warn', text: `Načteno ${n} — zkontroluj upozornění pod vložením.` };
    return { druh: 'ok', text: `Načteno ${n}${k.ok === true ? ', kontrolní součet sedí' : ''}.` };
  }

  async function ocr(blob, statusEl, onDone) {
    if (location.protocol === 'file:') {
      const msg = 'OCR potřebuje stránku otevřenou přes http (viz README: <code>python -m http.server</code>). Text vložený přes Ctrl+V funguje i takhle.';
      stav(statusEl, `<span class="bad">${msg}</span>`); toast('bad', `<b>✗ Screenshot nejde přečíst</b><div>${msg}</div>`);
      return;
    }
    if (ocrBezi) {
      // průběh nepřepisovat — jen do běžícího panelu přidat poznámku
      const el = document.getElementById('ocr-toast');
      if (el) {
        el.hidden = false;
        let note = el.querySelector('.toast-note');
        if (!note) { note = document.createElement('div'); note.className = 'toast-note'; el.appendChild(note); }
        note.textContent = 'Ještě čtu předchozí screenshot — nový vlož, až tohle doběhne.';
        setTimeout(() => note.remove(), 5000);
      }
      return;
    }
    ocrBezi = true;
    // stavový řádek infiltrace je v záložce 1 — ukázat ji, ať je vidět průběh i načtená pole
    if (statusEl === '#parse-status' && S.sub !== 'zeme') { S.sub = 'zeme'; save(); renderSub(); }
    const url = URL.createObjectURL(blob);
    const t0 = performance.now();
    const prubeh = `<div class="ocr-run"><img class="ocr-thumb" src="${url}" alt="vložený screenshot">
      <div class="ocr-info"><div><span class="spin" aria-hidden="true"></span><b class="ocr-stage">Načítám OCR</b> · <span class="ocr-cas">0 s</span></div>
      <div class="progress"><div></div></div><div class="hint">Obvykle 10–60 s; poprvé se stahuje OCR (~6 MB).</div></div></div>`;
    stav(statusEl, prubeh);
    toast('run', prubeh);
    const boxy = () => [$(statusEl), document.getElementById('ocr-toast')].filter(Boolean);
    const tik = setInterval(() => {
      const sec = Math.round((performance.now() - t0) / 1000);
      boxy().forEach(b => { const c = b.querySelector('.ocr-cas'); if (c) c.textContent = `${sec} s`; });
    }, 500);
    try {
      const res = await window.WGOcr.prectiScreenshot(blob, p => {
        boxy().forEach(b => {
          const st = b.querySelector('.ocr-stage'); if (st && p.stage) st.textContent = p.stage;
          const bar = b.querySelector('.progress > div'); if (bar && p.progress != null) bar.style.width = Math.round(p.progress * 100) + '%';
        });
      });
      // nic nenalezeno → nechat dosavadní data (jinak by se smazala hlavička cílové země)
      if (res.nalezeno) onDone(res);
      stav(statusEl, zpravaParse(res));
      const sec = Math.round((performance.now() - t0) / 1000);
      const sh = souhrnOcr(res);
      const ikona = { ok: '✓', warn: '!', bad: '✗' }[sh.druh];
      toast(sh.druh, `<div class="ocr-run"><img class="ocr-thumb" src="${url}" alt=""><div class="ocr-info"><b>${ikona} Screenshot ${sh.druh === 'bad' ? 'se nepodařilo přečíst' : 'přečten'}</b> · ${sec} s<div>${sh.text}</div></div></div>`, sh.druh === 'ok' ? 6000 : 0);
    } catch (e) {
      const msg = `OCR selhalo: ${esc(e.message || e)}. Vlož infiltraci jako text.`;
      stav(statusEl, `<span class="bad">${msg}</span>`);
      toast('bad', `<b>✗ Screenshot se nepodařilo přečíst</b><div>${msg}</div>`);
    } finally {
      clearInterval(tik);
      ocrBezi = false;
      // náhled v toastu ještě chvíli žije, URL uvolnit později
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  }

  /* ---------- události ---------- */
  function onInput(e) {
    const el = e.target;
    if (el.id === 'pr-range' || el.id === 'pr-num') { setPripr(el.value); return; }
    if (el.id === 'sp-range' || el.id === 'sp-num') { setSpok(el.value, el.id); return; }
    if (el.dataset.pokrok) {
      const k = el.dataset.pokrok;
      S.pokroky = el.checked ? [...new Set([...S.pokroky, k])] : S.pokroky.filter(x => x !== k);
      prepocitej(); return;
    }
    const k = el.dataset.k;
    if (!k) return;
    const val = el.type === 'checkbox' ? el.checked : el.value;
    setPath(S, k, val);
    if (k.startsWith('zeme.')) {
      S.zdroj[k] = val === '' ? undefined : 'zadano';
      const t = document.querySelector(`[data-tag="${k}"]`); if (t) t.innerHTML = tag(S.zdroj[k]);
    }
    if (k === 'zeme.zrizeni') { S.zdroj[k] = 'zadano'; renderDoplnky(); renderZeme(); }
    else if (k === 'sz.rucne') { $('#sz-rucne').hidden = !val; }
    else if (k === 'zeme.spokojenost') { const n = num(val); $('#sp-num').value = val; if (n != null) $('#sp-range').value = n; }
    else if (k.startsWith('zeme.budovy.') || k === 'zeme.rozloha' || k === 'zeme.vojenske_zakladny') updateKontrola();
    prepocitej();
  }

  function renderVse() {
    document.querySelectorAll('#varianta button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === S.varianta)));
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === S.tab)));
    $('#kalk').hidden = S.tab !== 'kalk';
    $('#kalib').hidden = S.tab !== 'kalib';
    const mb = document.getElementById('mbar'); if (mb) mb.hidden = S.tab !== 'kalk';
    // zřízení, které ve variantě není (Utopie v GWG)
    if (!D.ZRIZENI[S.zeme.zrizeni] || !D.ZRIZENI[S.zeme.zrizeni][S.varianta]) S.zeme.zrizeni = 'demokracie';
    renderZeme();
    renderDoplnky();
    renderPripr();
    renderSpok();
    renderSub();
    prepocitej();
    if (window.WGKalibrace) window.WGKalibrace.render();
  }

  function initDrop(dropSel, onImage) {
    const drop = $(dropSel);
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => {
      e.preventDefault(); drop.classList.remove('over');
      const f = [...(e.dataTransfer.files || [])].find(f => f.type.startsWith('image/'));
      if (f) onImage(f);
      else if (e.dataTransfer.getData('text')) { drop.querySelector('textarea').value = e.dataTransfer.getData('text'); drop.querySelector('textarea').dispatchEvent(new Event('paste-done')); }
    });
  }

  /* Odkaz z rozšíření: #wg=<base64url JSON {v, varianta, text, nast}>. Data jsou za „#“, takže
     neodejdou na server; po načtení se z adresy smažou. */
  function zOdkazu() {
    const m = location.hash.match(/^#wg=([A-Za-z0-9_-]+)$/);
    if (!m) return false;
    let d;
    try {
      const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    } catch (e) { d = null; }
    history.replaceState(null, '', location.pathname + location.search);
    if (!d || d.v !== 1 || typeof d.text !== 'string') return false;
    S = Object.assign(vychozi(), { tab: 'kalk', sub: 'zeme', varianta: D.VARIANTY[d.varianta] ? d.varianta : S.varianta });
    const n = d.nast || {};
    if (num(n.pripravenost) != null) S.pripravenost = num(n.pripravenost);
    if (num(n.zk) != null) S.zk.od = String(n.zk);
    if (typeof n.gold === 'boolean') S.gold = n.gold;
    for (const k of ['gen_utok', 'gen_obrana']) {
      const g = n[k] || {};
      S[k] = { s1: D.GENERALOVE[g.s1] ? g.s1 : '', s2: D.GENERALOVE[g.s2] ? g.s2 : '', uroven: num(g.uroven) ?? 1 };
    }
    if (Array.isArray(n.pokroky)) S.pokroky = n.pokroky.filter(k => D.POKROKY.some(p => p.key === k));
    S.sub = 'zeme';
    $('#paste').value = d.text;
    nactiText();
    // nastavení z panelu má přednost před zprávou (připravenost infiltrace neukazuje, spokojenost šla přepsat)
    if (num(n.pripravenost) != null) S.pripravenost = num(n.pripravenost);
    if (num(n.spok) != null) { S.zeme.spokojenost = num(n.spok); S.zdroj['zeme.spokojenost'] = 'zadano'; }
    renderVse();
    return true;
  }

  function init() {
    $('#paste').value = S.text || '';
    document.addEventListener('input', onInput);
    // rozbalení podrobného rozpisu přežije přepočet (rozpis se překresluje při každé změně)
    document.addEventListener('toggle', e => {
      if (e.target.id === 'rozpis-detail') { S.rozpisOtevreny = e.target.open; save(); }
      if (e.target.id === 'nactene') zemeOtevrena = e.target.open;
    }, true);
    if (vAplikaci) $('#paste').placeholder = 'Ve hře otevři zprávu tajné služby, podrž prst na textu → Vybrat vše → Kopírovat.\nSem pak podrž prst → Vložit.';
    document.addEventListener('change', e => { if (e.target.dataset.k || e.target.dataset.pokrok) onInput(e); });
    document.addEventListener('click', e => {
      const v = e.target.closest('#varianta button');
      if (v) { S.varianta = v.dataset.v; renderVse(); return; }
      const t = e.target.closest('.tabs button');
      if (t) { S.tab = t.dataset.tab; save(); renderVse(); return; }
      const sb = e.target.closest('[data-sub]');
      if (sb) { S.sub = sb.dataset.sub; save(); renderSub(); return; }
      const rs = e.target.closest('[data-rsub]');
      if (rs) { S.rsub = rs.dataset.rsub; renderSub(); prepocitej(); return; }
      const pr = e.target.closest('[data-pr]');
      if (pr) setPripr(pr.dataset.pr);
      const sp = e.target.closest('[data-sp]');
      if (sp) setSpok(sp.dataset.sp, sp.dataset.spZprava ? 'zprava' : 'tlacitko');
    });
    $('#btn-nacist').onclick = nactiText;
    $('#btn-vymazat').onclick = () => {
      const keep = { varianta: S.varianta, tab: S.tab, rsub: S.rsub };
      S = Object.assign(vychozi(), keep);
      $('#paste').value = ''; stav('#parse-status', '');
      renderVse();
    };
    const imgKalk = f => ocr(f, '#parse-status', aplikuj);
    $('#file').onchange = e => { if (e.target.files[0]) imgKalk(e.target.files[0]); e.target.value = ''; };
    initDrop('#drop', imgKalk);
    $('#paste').addEventListener('paste-done', nactiText);
    // obrázek vložený do textového pole čte OCR (handler níž) — text tady nesmí přepsat jeho stav
    $('#paste').addEventListener('paste', e => {
      const items = e.clipboardData ? [...e.clipboardData.items] : [];
      if (items.some(i => i.type.startsWith('image/'))) return;
      setTimeout(nactiText, 0);
    });
    // Ctrl+V obrázku kamkoli na stránce
    document.addEventListener('paste', e => {
      const item = [...(e.clipboardData ? e.clipboardData.items : [])].find(i => i.type.startsWith('image/'));
      if (!item) return;
      e.preventDefault();
      const f = item.getAsFile();
      if (S.tab === 'kalib' && window.WGKalibrace) window.WGKalibrace.obrazek(f);
      else imgKalk(f);
    });
    if (!zOdkazu()) renderVse();
    window.addEventListener('hashchange', zOdkazu);
    // spodní lišta zmizí, když je na obrazovce samotný výsledek
    const mbar = document.getElementById('mbar');
    // klepnutí: plynulý posun na výsledek bez „#cil“ v adrese
    if (mbar) mbar.addEventListener('click', e => {
      e.preventDefault();
      const cil = mbar.classList.contains('prazdny') ? $('#paste') : $('#cil'), y0 = scrollY;
      cil.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // některé prohlížeče plynulý posun neudělají — pak skočit rovnou
      setTimeout(() => { if (scrollY === y0) cil.scrollIntoView({ block: 'start' }); }, 500);
    });
    if (mbar && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        mbar.classList.toggle('skryt', e.isIntersecting);
        mbarSipka = e.boundingClientRect.top < 0 ? '↑' : '↓';
        const s = mbar.querySelector('.mb-go'); if (s) s.textContent = mbarSipka;
      }).observe($('#vysledek'));
    }
    if (S.text) { const res = P.parseText(S.text); if (res.nalezeno) stav('#parse-status', zpravaParse(res)); }
  }

  window.WGApp = { esc, cs, fmt, fmtM, pct, num, tag, ocr, initDrop, stav, state: () => S, save };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
